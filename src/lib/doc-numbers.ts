import { randomInt } from 'node:crypto'
import { prisma } from '@/lib/db'

/**
 * Document numbers: EC-<KIND>-<YYMM>-<4 random chars>, e.g. EC-INV-2612-K7Q3.
 *
 * Deliberately not a running count — a client holding two documents can't
 * tell how many were issued in between. YYMM keeps them sortable for filing;
 * the suffix uses Crockford base32 (no I, L, O, U) so a number read over the
 * phone or retyped from paper can't be confused. 32^4 ≈ 1M combinations per
 * month; a clash is checked against the table and simply redrawn.
 * Numbers issued under the old EC-QUO-2026-0007 scheme stay as they are.
 */
export type DocKind = 'QUO' | 'INV' | 'REC'

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

function candidate(kind: DocKind, now = new Date()): string {
  const yymm = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}`
  let suffix = ''
  for (let i = 0; i < 4; i++) suffix += ALPHABET[randomInt(ALPHABET.length)]
  return `EC-${kind}-${yymm}-${suffix}`
}

async function taken(kind: DocKind, number: string): Promise<boolean> {
  const where = { where: { number }, select: { id: true } }
  if (kind === 'QUO') return !!(await prisma.quote.findUnique(where))
  if (kind === 'INV') return !!(await prisma.invoice.findUnique(where))
  return !!(await prisma.receipt.findUnique(where))
}

export async function nextDocumentNumber(kind: DocKind): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const number = candidate(kind)
    if (!(await taken(kind, number))) return number
  }
  throw new Error(`Could not allocate a ${kind} number`)
}
