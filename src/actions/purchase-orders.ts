'use server'

import { randomBytes } from 'node:crypto'
import { del } from '@vercel/blob'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { prisma } from '@/lib/db'
import { currentTermsSnapshot } from '@/lib/company-details'
import { nextDocumentNumber } from '@/lib/doc-numbers'
import { recordEvent, staffActor, type Actor } from '@/lib/doc-events'
import { invoiceDueDays } from '@/lib/payment-terms'
import { syncQuoteStatus } from '@/lib/quote-status-sync'
import { detailToken } from '@/lib/quote-acceptance'
import {
  ATTACHMENT_KINDS, PO_BLOB_PREFIX, PO_FILE_MAX, STAGE_PROGRESS, poFileType,
  type AttachmentKind, type UploadedFile,
} from '@/lib/purchase-orders'

/**
 * Purchase orders on quotations (admin). A PO is recorded only with its
 * document attached; the first PO on an open quote is the client's
 * acceptance (T&C clause 2). Each PO carries delivery stages that staff move
 * along and confirm complete with the client's confirmation (text and/or
 * files). The PO completes when every stage is complete.
 *
 * Results carry an error code (translated in the UI) instead of throwing —
 * production hides thrown messages.
 */
export type PoResult<T = object> = ({ ok: true } & T) | { ok: false; error: string }

class PoError extends Error {}
const fail = (code: string): never => {
  throw new PoError(code)
}

async function run<T extends object>(fn: (actor: Actor) => Promise<T>): Promise<PoResult<T>> {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !isAdmin(session.user.role)) fail('FORBIDDEN')
    return { ok: true, ...(await fn(staffActor(session))) }
  } catch (e) {
    if (e instanceof PoError) return { ok: false, error: e.message }
    console.error('[actions/purchase-orders]', e)
    return { ok: false, error: 'FAILED' }
  }
}

/* ─── Input helpers ─────────────────────────────────────────────────────── */

const text = (v: string | null | undefined, max: number) => v?.trim().slice(0, max) || null

/** YYYY-MM-DD as a Hong Kong date (noon, so it never shifts a day). */
function day(v: string | null | undefined, opts: { notFuture?: boolean } = {}): Date | null {
  if (!v) return null
  const d = new Date(`${v}T12:00:00+08:00`)
  if (Number.isNaN(d.getTime())) fail('INVALID_DATE')
  if (opts.notFuture && d.getTime() > Date.now() + 864e5) fail('FUTURE_DATE')
  return d
}

function amount(v: number | null | undefined): number | null {
  if (v == null) return null
  if (!Number.isInteger(v) || v < 0 || v > 1e12) fail('INVALID_AMOUNT')
  return v
}

/** Files must be our own PO uploads (see api/admin/purchase-orders/upload). */
function files(list: UploadedFile[] | undefined): UploadedFile[] {
  return (list ?? []).slice(0, 20).map((f) => {
    let url: URL
    try {
      url = new URL(f.url)
    } catch {
      return fail('INVALID_FILE')
    }
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.blob.vercel-storage.com') || !url.pathname.startsWith(`/${PO_BLOB_PREFIX}`)) fail('INVALID_FILE')
    if (!poFileType({ name: f.name, type: f.contentType })) fail('FILE_TYPE')
    if (f.size > PO_FILE_MAX) fail('FILE_TOO_LARGE')
    return { url: f.url, name: f.name.slice(0, 200) || 'file', contentType: f.contentType.slice(0, 120), size: Math.max(0, Math.round(f.size)) }
  })
}

const attachmentRows = (poId: string, stageId: string | null, kind: AttachmentKind, list: UploadedFile[], actor: Actor) =>
  list.map((f) => ({ purchaseOrderId: poId, stageId, kind, url: f.url, name: f.name, contentType: f.contentType, size: f.size, uploadedBy: actor.name ?? null }))

type StageInput = { title: string; description?: string; amount?: number | null; dueDate?: string | null }

function stageData(s: StageInput) {
  const title = text(s.title, 200) ?? fail('STAGE_TITLE')
  return { title, description: text(s.description, 2000), amount: amount(s.amount), dueDate: day(s.dueDate) }
}

/** Open ↔ completed from the stages; cancelled POs are left alone. */
async function derivePoStatus(poId: string, actor: Actor) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { stages: { select: { status: true } } } })
  if (!po || po.status === 'cancelled') return
  const done = po.stages.length > 0 && po.stages.every((s) => s.status === 'completed')
  if (done && po.status !== 'completed') {
    await prisma.purchaseOrder.update({ where: { id: poId }, data: { status: 'completed', completedAt: new Date() } })
    await recordEvent('po', poId, 'po_completed', actor, null)
  } else if (!done && po.status === 'completed') {
    await prisma.purchaseOrder.update({ where: { id: poId }, data: { status: 'open', completedAt: null } })
    await recordEvent('po', poId, 'reopened', actor, null)
  }
}

async function loadPo(id: string) {
  return (await prisma.purchaseOrder.findUnique({ where: { id }, include: { quote: { select: { id: true, number: true, status: true } } } })) ?? fail('NOT_FOUND')
}

async function loadStage(id: string) {
  return (await prisma.poStage.findUnique({ where: { id }, include: { purchaseOrder: true } })) ?? fail('NOT_FOUND')
}

function assertOpen(po: { status: string }) {
  if (po.status === 'cancelled') fail('PO_CANCELLED')
}

/* ─── Purchase orders ───────────────────────────────────────────────────── */

export async function addPurchaseOrder(quoteId: string, input: {
  number: string
  issuedOn?: string | null
  amount?: number | null
  note?: string
  checks: { number: boolean; scope: boolean; terms: boolean }
  stages: StageInput[]
  files: UploadedFile[]
}) {
  return run(async (actor) => {
    const quote = (await prisma.quote.findUnique({ where: { id: quoteId } })) ?? fail('NOT_FOUND')
    if (quote.status === 'cancelled') fail('QUOTE_CANCELLED')
    const number = text(input.number, 80) ?? fail('PO_NUMBER')
    if (!input.checks.number || !input.checks.scope || !input.checks.terms) fail('CHECKS')
    const docs = files(input.files)
    if (!docs.length) fail('PO_FILE_REQUIRED')
    const stages = input.stages.filter((s) => s.title?.trim()).slice(0, 50).map(stageData)
    if (!stages.length) fail('STAGE_REQUIRED')
    if (await prisma.purchaseOrder.findUnique({ where: { quoteId_number: { quoteId, number } }, select: { id: true } })) fail('PO_DUPLICATE')

    const po = await prisma.purchaseOrder.create({
      data: {
        quoteId,
        number,
        issuedOn: day(input.issuedOn, { notFuture: true }),
        amount: amount(input.amount),
        currency: quote.currency,
        note: text(input.note, 2000),
        stages: { create: stages.map((s, i) => ({ ...s, position: i })) },
      },
    })
    await prisma.poAttachment.createMany({ data: attachmentRows(po.id, null, 'po', docs, actor) })

    const accepts = ['draft', 'sent'].includes(quote.status)
    if (!quote.termsSnapshot && accepts) {
      await prisma.quote.update({ where: { id: quoteId }, data: { termsSnapshot: await currentTermsSnapshot() } })
    }
    await prisma.quote.update({
      where: { id: quoteId },
      data: {
        ...(!quote.poNumber && { poNumber: number }),
        ...(accepts && { status: 'confirmed', confirmedAt: new Date(), acceptedVia: 'po' }),
      },
    })
    if (!quote.poNumber) await prisma.invoice.updateMany({ where: { quoteId, poNumber: null }, data: { poNumber: number } })

    await recordEvent('po', po.id, 'created', actor, detailToken('po.quote', quote.number))
    await recordEvent('quote', quoteId, 'po_recorded', actor, detailToken(accepts ? 'po.checked' : 'po.additional', `PO ${number}`))
    return { id: po.id }
  })
}

export async function updatePurchaseOrder(id: string, input: { number: string; issuedOn?: string | null; amount?: number | null; note?: string }) {
  return run(async (actor) => {
    const po = await loadPo(id)
    const number = text(input.number, 80) ?? fail('PO_NUMBER')
    if (number !== po.number) {
      const clash = await prisma.purchaseOrder.findUnique({ where: { quoteId_number: { quoteId: po.quoteId, number } }, select: { id: true } })
      if (clash) fail('PO_DUPLICATE')
    }
    await prisma.purchaseOrder.update({
      where: { id },
      data: { number, issuedOn: day(input.issuedOn, { notFuture: true }), amount: amount(input.amount), note: text(input.note, 2000) },
    })
    if (number !== po.number) {
      // Keep the quote's and its invoices' printed PO number in step.
      await prisma.quote.updateMany({ where: { id: po.quoteId, poNumber: po.number }, data: { poNumber: number } })
      await prisma.invoice.updateMany({ where: { quoteId: po.quoteId, poNumber: po.number }, data: { poNumber: number } })
    }
    await recordEvent('po', id, 'updated', actor, number !== po.number ? `PO ${po.number} → ${number}` : null)
    return {}
  })
}

export async function cancelPurchaseOrder(id: string, reason: string) {
  return run(async (actor) => {
    const po = await loadPo(id)
    if (po.status === 'cancelled') fail('PO_CANCELLED')
    const why = text(reason, 300) ?? fail('REASON_REQUIRED')
    await prisma.purchaseOrder.update({ where: { id }, data: { status: 'cancelled' } })
    await recordEvent('po', id, 'cancelled', actor, why)
    await recordEvent('quote', po.quoteId, 'po_cancelled', actor, `PO ${po.number} · ${why}`)
    return {}
  })
}

export async function reopenPurchaseOrder(id: string) {
  return run(async (actor) => {
    const po = await loadPo(id)
    if (po.status !== 'cancelled') fail('NOT_CANCELLED')
    if (po.quote.status === 'cancelled') fail('QUOTE_CANCELLED')
    await prisma.purchaseOrder.update({ where: { id }, data: { status: 'open', completedAt: null } })
    await recordEvent('po', id, 'reopened', actor, null)
    await derivePoStatus(id, actor)
    return {}
  })
}

/* ─── Files ─────────────────────────────────────────────────────────────── */

export async function addPoAttachments(poId: string, input: { stageId?: string | null; kind: string; files: UploadedFile[] }) {
  return run(async (actor) => {
    const po = await loadPo(poId)
    const kind = (ATTACHMENT_KINDS as readonly string[]).includes(input.kind) ? (input.kind as AttachmentKind) : fail('INVALID')
    if (input.stageId) {
      const stage = await prisma.poStage.findUnique({ where: { id: input.stageId }, select: { purchaseOrderId: true } })
      if (stage?.purchaseOrderId !== po.id) fail('NOT_FOUND')
    }
    const docs = files(input.files)
    if (!docs.length) fail('FILE_REQUIRED')
    await prisma.poAttachment.createMany({ data: attachmentRows(po.id, input.stageId ?? null, kind, docs, actor) })
    await recordEvent('po', po.id, 'file_added', actor, detailToken(`kind.${kind}`, docs.map((d) => d.name).join(', ')))
    return {}
  })
}

export async function deletePoAttachment(id: string) {
  return run(async (actor) => {
    const file = (await prisma.poAttachment.findUnique({ where: { id } })) ?? fail('NOT_FOUND')
    if (file.kind === 'po') {
      const others = await prisma.poAttachment.count({ where: { purchaseOrderId: file.purchaseOrderId, kind: 'po', id: { not: id } } })
      if (!others) fail('LAST_PO_FILE')
    }
    await prisma.poAttachment.delete({ where: { id } })
    await del(file.url, { token: process.env.BLOB_READ_WRITE_TOKEN }).catch((e) => console.error('[po] blob delete failed', e))
    await recordEvent('po', file.purchaseOrderId, 'file_removed', actor, detailToken(`kind.${file.kind}`, file.name))
    return {}
  })
}

/* ─── Stages ────────────────────────────────────────────────────────────── */

export async function addPoStage(poId: string, input: StageInput) {
  return run(async (actor) => {
    const po = await loadPo(poId)
    assertOpen(po)
    const last = await prisma.poStage.findFirst({ where: { purchaseOrderId: poId }, orderBy: { position: 'desc' }, select: { position: true } })
    const stage = await prisma.poStage.create({ data: { ...stageData(input), purchaseOrderId: poId, position: (last?.position ?? -1) + 1 } })
    await recordEvent('po', poId, 'stage_added', actor, stage.title)
    await derivePoStatus(poId, actor)
    return { id: stage.id }
  })
}

export async function updatePoStage(id: string, input: StageInput) {
  return run(async (actor) => {
    const stage = await loadStage(id)
    assertOpen(stage.purchaseOrder)
    const data = stageData(input)
    if (stage.invoiceId && data.amount !== stage.amount) fail('STAGE_INVOICED')
    await prisma.poStage.update({ where: { id }, data })
    await recordEvent('po', stage.purchaseOrderId, 'stage_updated', actor, data.title)
    return {}
  })
}

export async function deletePoStage(id: string) {
  return run(async (actor) => {
    const stage = await loadStage(id)
    assertOpen(stage.purchaseOrder)
    if (stage.invoiceId) fail('STAGE_INVOICED')
    if (stage.status === 'completed') fail('STAGE_COMPLETED')
    const count = await prisma.poStage.count({ where: { purchaseOrderId: stage.purchaseOrderId } })
    if (count <= 1) fail('LAST_STAGE')
    await prisma.poStage.delete({ where: { id } })
    await recordEvent('po', stage.purchaseOrderId, 'stage_removed', actor, stage.title)
    await derivePoStatus(stage.purchaseOrderId, actor)
    return {}
  })
}

/** Not started / in progress / delivered (awaiting the client's confirmation). */
export async function setPoStageProgress(id: string, status: string) {
  return run(async (actor) => {
    const stage = await loadStage(id)
    assertOpen(stage.purchaseOrder)
    if (!(STAGE_PROGRESS as readonly string[]).includes(status)) fail('INVALID')
    if (stage.status === status) return {}
    const wasCompleted = stage.status === 'completed'
    await prisma.poStage.update({
      where: { id },
      data: {
        status,
        deliveredAt: status === 'delivered' ? stage.deliveredAt ?? new Date() : status === 'pending' ? null : stage.deliveredAt,
        ...(wasCompleted && { completedAt: null }),
      },
    })
    await recordEvent('po', stage.purchaseOrderId, wasCompleted ? 'stage_reopened' : 'stage_status', actor, detailToken(`stage.${status}`, stage.title))
    await derivePoStatus(stage.purchaseOrderId, actor)
    return {}
  })
}

/** Records what was delivered for a stage — date, handover notes and files
 *  (kind "delivery"). From Not started / In progress it marks the stage
 *  Delivered; on a stage already delivered or completed it updates the
 *  record and adds the files without changing the status. */
export async function recordPoStageDelivery(id: string, input: { deliveredOn?: string | null; note?: string; files?: UploadedFile[] }) {
  return run(async (actor) => {
    const stage = await loadStage(id)
    assertOpen(stage.purchaseOrder)
    const docs = files(input.files)
    const deliveryNote = text(input.note, 20000)
    const deliveredAt = day(input.deliveredOn, { notFuture: true }) ?? stage.deliveredAt ?? new Date()
    const marks = ['pending', 'in_progress'].includes(stage.status)

    await prisma.poStage.update({ where: { id }, data: { deliveredAt, deliveryNote, ...(marks && { status: 'delivered' }) } })
    if (docs.length) await prisma.poAttachment.createMany({ data: attachmentRows(stage.purchaseOrderId, id, 'delivery', docs, actor) })
    await recordEvent('po', stage.purchaseOrderId, marks ? 'stage_delivered' : 'delivery_updated', actor,
      [stage.title, docs.length ? docs.map((d) => d.name).join(', ') : null].filter(Boolean).join(' · '))
    return {}
  })
}

/** Records the client's confirmation that a stage is complete: who, when,
 *  what they wrote (email or letter text) and/or the files. One of the
 *  text or files is required, so every completion has its evidence. */
export async function completePoStage(id: string, input: {
  completedOn?: string | null
  confirmedBy?: string
  confirmationText?: string
  files?: UploadedFile[]
}) {
  return run(async (actor) => {
    const stage = await loadStage(id)
    assertOpen(stage.purchaseOrder)
    if (stage.status === 'completed') fail('STAGE_COMPLETED')
    const confirmationText = text(input.confirmationText, 20000)
    const docs = files(input.files)
    if (!confirmationText && !docs.length) fail('CONFIRMATION_REQUIRED')
    const completedAt = day(input.completedOn, { notFuture: true }) ?? new Date()
    const confirmedBy = text(input.confirmedBy, 160)

    await prisma.poStage.update({
      where: { id },
      data: { status: 'completed', completedAt, confirmedBy, confirmationText, deliveredAt: stage.deliveredAt ?? completedAt },
    })
    if (docs.length) await prisma.poAttachment.createMany({ data: attachmentRows(stage.purchaseOrderId, id, 'confirmation', docs, actor) })
    await recordEvent('po', stage.purchaseOrderId, 'stage_completed', actor, [stage.title, confirmedBy].filter(Boolean).join(' · '))
    await derivePoStatus(stage.purchaseOrderId, actor)
    return {}
  })
}

/** Draft invoice for one stage: the stage as its single line, the PO number
 *  printed, due per the quote's payment terms. */
export async function invoicePoStage(id: string) {
  return run(async (actor) => {
    const stage = await loadStage(id)
    assertOpen(stage.purchaseOrder)
    if (stage.amount == null || stage.amount <= 0) fail('STAGE_AMOUNT')
    if (stage.invoiceId) {
      const existing = await prisma.invoice.findUnique({ where: { id: stage.invoiceId }, select: { status: true } })
      if (existing && existing.status !== 'void') fail('STAGE_INVOICED')
    }
    const po = stage.purchaseOrder
    const quote = (await prisma.quote.findUnique({ where: { id: po.quoteId } })) ?? fail('NOT_FOUND')
    const description = [stage.title, stage.description, `PO ${po.number} · ${quote.number}`].filter(Boolean).join('\n')
    const invoice = await prisma.invoice.create({
      data: {
        number: await nextDocumentNumber('INV'),
        accessToken: randomBytes(24).toString('base64url'),
        dueDate: new Date(Date.now() + invoiceDueDays(quote.paymentTermsKind) * 864e5),
        poNumber: po.number,
        quoteId: quote.id,
        clientName: quote.clientName,
        clientEmail: quote.clientEmail,
        language: quote.language,
        currency: po.currency,
        items: JSON.stringify([{ description, qty: 1, unitPrice: stage.amount }]),
        paymentMode: quote.paymentMode,
        issuerName: quote.issuerName,
        issuerEmail: quote.issuerEmail,
        issuerTitle: quote.issuerTitle,
        issuerSignatureUrl: quote.issuerSignatureUrl,
        issuerSignedAt: quote.issuerSignatureUrl ? new Date() : null,
        issuerChop: quote.issuerChop,
      },
    })
    await prisma.poStage.update({ where: { id }, data: { invoiceId: invoice.id } })
    await recordEvent('invoice', invoice.id, 'created', actor, `PO ${po.number} · ${stage.title}`)
    await recordEvent('po', po.id, 'invoiced', actor, `${invoice.number} · ${stage.title}`)
    await recordEvent('quote', quote.id, 'invoiced', actor, `${invoice.number} · PO ${po.number} · ${stage.title}`)
    await syncQuoteStatus(quote.id)
    return { invoiceId: invoice.id }
  })
}
