/**
 * Purchase orders: statuses, file rules and amount parsing. Safe in client
 * components (the upload route and the server actions share these rules).
 */
export const PO_STATUSES = ['open', 'completed', 'cancelled'] as const
export const STAGE_STATUSES = ['pending', 'in_progress', 'delivered', 'completed'] as const
/** Stage statuses staff set directly; "completed" goes through the confirmation form. */
export const STAGE_PROGRESS = ['pending', 'in_progress', 'delivered'] as const
export const ATTACHMENT_KINDS = ['po', 'delivery', 'confirmation', 'other'] as const

export type StageStatus = (typeof STAGE_STATUSES)[number]
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number]

export const PO_FILE_MAX = 20 * 1024 * 1024
/** PO documents, scans, screenshots, saved emails and office files. */
export const PO_FILE_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'message/rfc822',
  'application/vnd.ms-outlook',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const
export const PO_FILE_ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.eml,.msg,.docx,.xlsx'

/** Browsers often send .eml / .msg with an empty or generic type. */
export function poFileType(file: { name: string; type: string }): string | null {
  if ((PO_FILE_TYPES as readonly string[]).includes(file.type)) return file.type
  const ext = file.name.toLowerCase().split('.').pop()
  return ext === 'eml' ? 'message/rfc822' : ext === 'msg' ? 'application/vnd.ms-outlook' : null
}

export const PO_BLOB_PREFIX = 'purchase-orders/'

/** "12,000.50" → 1200050; blank → null; anything else → NaN. */
export function parseAmount(input: string): number | null {
  const s = input.replace(/[,\s]/g, '')
  if (!s) return null
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return Number.NaN
  return Math.round(Number(s) * 100)
}

/** 1200050 → "12000.50", for editing. */
export function amountInput(cents: number | null | undefined): string {
  return cents == null ? '' : (cents / 100).toFixed(2)
}

export type UploadedFile = { url: string; name: string; contentType: string; size: number }
