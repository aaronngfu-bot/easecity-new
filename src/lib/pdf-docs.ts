import fs from 'node:fs'
import path from 'node:path'
import { LineCapStyle, PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { getCompanyPayDetails, type CompanyPayDetails, DEFAULT_TERMS_EN, DEFAULT_TERMS_ZH } from '@/lib/company-details'
import { descriptionTitle, splitDescription } from '@/lib/quote-description'

/**
 * Server-side PDF generation for quotes and receipts.
 *
 * Design: formal business document. White background, near-black ink, hairline
 * rules — no colored banner blocks, so a mono (black & white) print looks
 * exactly like the screen version. Brand shows only as the logo mark and a
 * single thin rule; all accents are structural (weight + position), the way
 * traditional invoices and bank letters are laid out.
 *
 * Trilingual copy: every label is EN + TC + SC on the same line ("Prepared for
 * 客戶 客戶"), so one document serves EN / 繁中 / 简体 readers without
 * generating three variants. CJK text uses the embedded Noto Sans TC font
 * (subset on embed, output stays small).
 */

// TrueType (glyf) outlines, converted from Noto's CFF .otf with fontTools.
// pdf-lib always declares embedded fonts as CIDFontType2 (TrueType); a CFF
// file under that type renders as wrong glyphs in MuPDF-based viewers.
const FONT_PATH = path.join(process.cwd(), 'src/assets/fonts/NotoSansTC-Regular.ttf')
let fontCache: Uint8Array | null = null
function cjkFontBytes(): Uint8Array {
  if (!fontCache) fontCache = new Uint8Array(fs.readFileSync(FONT_PATH))
  return fontCache
}

const LOGO_PATH = path.join(process.cwd(), 'public/images/easecity-logo-light-256.png')
let logoCache: Buffer | null = null
function logoBytes(): Buffer {
  if (!logoCache) logoCache = fs.readFileSync(LOGO_PATH)
  return logoCache
}

export interface PdfLineItem {
  description: string
  qty: number
  unitPrice: number // smallest currency unit
}

interface BaseDoc {
  number: string
  clientName: string
  clientEmail?: string | null
  currency: string
  items: PdfLineItem[]
  notes?: string | null
  issuedAt: Date
  validUntil?: Date | null
}

// Mono-print palette: everything near-black/grey on white. No color fills.
const INK = rgb(0.06, 0.07, 0.07)
const MUTED = rgb(0.42, 0.44, 0.44)
const HAIR = rgb(0.72, 0.74, 0.74)
const VOID_RED = rgb(0.75, 0.12, 0.12)
const TEAL_ACCENT = rgb(0.0, 0.49, 0.44)
const HAIR_DARK = rgb(0.15, 0.16, 0.16)

// Line-weight system (three tiers, used consistently across both documents):
//   HEAVY 1.4  — section closes that must anchor the eye (table end, total)
//   STRUCT 0.9 — structural rules (table header/close, signature baselines)
//   HAIRLINE 0.5 — separators (letterhead second line, section top rules,
//                   footer) — anything that should recede
//   FILL 0.6   — hand-fill lines (Name/Title/Date/Company) — slightly
//                   heavier than hairlines so they read as writable
const LINE_HEAVY = 1.4
const LINE_STRUCT = 0.9
const LINE_HAIR = 0.5
const LINE_FILL = 0.6

function money(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const fmtDateByLang = (d: Date, lang: PdfLanguage) =>
  d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'zh-HK', { day: 'numeric', month: 'short', year: 'numeric' })

/** Document language for the mono-language PDFs: 'en' (English only) or
 *  'zh' (繁體中文 only; zh-CN maps here — the site has one Chinese voice). */
export type PdfLanguage = 'en' | 'zh'

/** Every printed string, per document language. Data values (client name,
 *  item descriptions, bank name…) are stored as entered by ops and drawn in
 *  whichever font fits their script — only LABELS/copy are localised here. */
const COPY: Record<PdfLanguage, Record<string, string>> = {
  en: {
    quotation: 'QUOTATION', quotationCjk: '',
    invoice: 'INVOICE', invoiceNo: 'Invoice No.', dueDate: 'Due Date', billTo: 'Bill to',
    amountDue: 'Amount Due', quotationRef: 'Quotation Ref.', poNumber: 'Your PO No.', inRespectOfInvoice: 'In respect of Invoice',
    footerInvoice: 'System-issued electronic record, valid without physical seal (Cap. 553).',
    receipt: 'OFFICIAL RECEIPT', receiptCjk: '',
    quotationNo: 'Quotation No.', dateOfIssue: 'Date of Issue', validUntil: 'Valid Until',
    voidMark: 'VOID', voidNote: 'This receipt has been cancelled and is no longer valid.',
    receiptNo: 'Receipt No.', inRespectOf: 'In respect of Quotation',
    preparedFor: 'Prepared for', receivedFrom: 'Received with thanks from',
    description: 'Description', qty: 'Qty', unitPrice: 'Unit Price', amount: 'Amount',
    total: 'Total',
    notes: 'Notes', paymentTerms: 'Payment Terms', bank: 'Bank',
    accountName: 'Account Name', accountNumber: 'Account Number',
    paymentBankDetails: 'Payment & Bank Details', terms: 'Terms & Conditions',
    fpsId: 'FPS ID',
    onlinePayment: 'Online Payment', onlinePaymentValue: 'Card, via your quote link',
    accepted: 'Accepted & Approved', onBehalf: 'For and on behalf of',
    signature: 'Signature', authorisedSignature: 'Authorised Signature',
    nameLine: 'Name:', authorisedRep: 'Authorised Representative',
    titleLine: 'Title:', dateLine: 'Date:', companyLine: 'Company:',
    dateSlash: 'Date /',
    beingPaymentOf: 'Being payment of', amountReceived: 'Amount Received',
    issuedBy: 'Issued by',
    // Footer note lines. Only the receipt carries the 7-year retention line —
    // IRD PAM 60(C) / IRO s.51C is the payer's bookkeeping duty; a quote is
    // not a business record for the client. Cap. 553: valid without a seal.
    footerQuoteSigned: 'System-issued electronic record, valid without physical seal (Cap. 553).',
    footerQuoteBlank: 'Please sign and return a scanned copy, or confirm online via your quote link.',
    footerReceipt: 'System-issued electronic record, valid without physical seal (Cap. 553). Retain for 7 years.',
    pageOf: 'Page {n} of {t}',
    methodStripe: 'Online payment (Stripe)', methodBank: 'Bank transfer / offline payment',
    methodFps: 'FPS', methodAlipay: 'AlipayHK', methodWechat: 'WeChat Pay', methodCash: 'Cash', methodCheque: 'Cheque',
  },
  zh: {
    quotation: '報價單', quotationCjk: '',
    invoice: '發票', invoiceNo: '發票編號', dueDate: '付款到期日', billTo: '致',
    amountDue: '應付金額', quotationRef: '相關報價單', poNumber: '客戶採購單編號', inRespectOfInvoice: '相關發票',
    footerInvoice: '本發票為系統電子發出，根據《電子交易條例》無需蓋章。',
    receipt: '正式收據', receiptCjk: '',
    quotationNo: '報價單編號', dateOfIssue: '發出日期', validUntil: '有效期至',
    voidMark: '已作廢', voidNote: '此收據已作廢，不再有效。',
    receiptNo: '收據編號', inRespectOf: '相關報價單',
    preparedFor: '客戶', receivedFrom: '茲收到',
    description: '項目說明', qty: '數量', unitPrice: '單價', amount: '金額',
    total: '總額',
    notes: '備註', paymentTerms: '付款條款', bank: '銀行',
    accountName: '帳戶名稱', accountNumber: '帳戶號碼',
    paymentBankDetails: '付款及銀行資料', terms: '條款及細則',
    fpsId: '轉數快識別碼',
    onlinePayment: '網上付款', onlinePaymentValue: '經報價連結以信用卡付款',
    accepted: '客戶確認及批准', onBehalf: '公司授權代表',
    signature: '簽署', authorisedSignature: '授權簽署',
    nameLine: '姓名:', authorisedRep: '授權代表',
    titleLine: '職銜:', dateLine: '日期:', companyLine: '公司名稱:',
    dateSlash: '日期:',
    beingPaymentOf: '款項性質', amountReceived: '已收金額',
    issuedBy: '發出人',
    footerQuoteSigned: '本文件為系統電子發出，根據《電子交易條例》無需蓋章。',
    footerQuoteBlank: '請簽署後回傳掃描本，或經網上連結確認。',
    pageOf: '第 {n} 頁，共 {t} 頁',
    footerReceipt: '本正式收據由系統電子發出，根據《電子交易條例》無需蓋章，請保留7年。',
    methodStripe: '網上付款（Stripe）', methodBank: '銀行轉帳或線下付款',
    methodFps: '轉數快（FPS）', methodAlipay: '支付寶香港', methodWechat: '微信支付',
    methodCash: '現金', methodCheque: '支票',
  },
}

/** EN-keyed labels missing from the zh map above (kept separate so the two
 *  blocks stay readable) — resolved through keyMap() with EN fallbacks. */
function L(lang: PdfLanguage, enKey: string): string {
  const table = COPY[lang]
  return table[enKey] ?? COPY.en[enKey] ?? enKey
}

/** Document-context fonts shared by quote and receipt builders. */
interface Ctx {
  doc: PDFDocument
  cjk: import('pdf-lib').PDFFont
  helv: import('pdf-lib').PDFFont
  helvBold: import('pdf-lib').PDFFont
  /** Trilingual label row: "EN 繁中/简体" — EN in Helvetica, CJK in Noto. */
  label: (page: import('pdf-lib').PDFPage, en: string, cjkText: string, x: number, y: number, size?: number, color?: ReturnType<typeof rgb>) => void
  /** Right-aligned variant: whole run ends at xRight. */
  labelRight: (page: import('pdf-lib').PDFPage, en: string, cjkText: string, xRight: number, y: number, size?: number, color?: ReturnType<typeof rgb>) => void
  /** Mixed-script text: Latin runs in Helvetica, everything else in Noto. */
  draw: (page: import('pdf-lib').PDFPage, text: string, x: number, y: number, size: number, opts?: { bold?: boolean; color?: ReturnType<typeof rgb>; alignRight?: number }) => void
  /** Width of `text` as draw() would set it. */
  textWidth: (text: string, size: number, bold?: boolean) => number
  wrap: (page: import('pdf-lib').PDFPage, text: string, x: number, y: number, maxWidth: number, size: number, opts?: { color?: ReturnType<typeof rgb>; lineHeight?: number; bold?: boolean }) => number
  /** Lines a wrap() call will produce, for layout budgeting. */
  splitLines: (text: string, maxWidth: number, size: number, bold?: boolean) => string[]
  measureLines: (text: string, maxWidth: number, size: number) => number
  hasCJK: (text: string) => boolean
}

/** Characters Helvetica's WinAnsi encoding covers beyond ASCII / Latin-1. */
const WINANSI_EXTRA = new Set(Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'))
function isLatinChar(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return c < 0x80 || (c >= 0xa0 && c <= 0xff) || WINANSI_EXTRA.has(ch)
}

/** Splits text into same-font runs so Latin keeps Helvetica inside CJK lines. */
function scriptRuns(text: string): { text: string; latin: boolean }[] {
  const runs: { text: string; latin: boolean }[] = []
  for (const ch of Array.from(text)) {
    const latin = isLatinChar(ch)
    const last = runs[runs.length - 1]
    if (last && last.latin === latin) last.text += ch
    else runs.push({ text: ch, latin })
  }
  return runs
}

const CJK_RE = /[\u3000-\u9fff\uff00-\uffef]/
/** Closing punctuation that must not start a line (kinsoku) — it overhangs
 *  the previous line instead. */
const NO_LINE_START = new Set(Array.from('，。、；：？！）」』》〉】,.;:?!)'))
/** Wrap units inside CJK text: a printable-ASCII run, a surrogate pair, or one char. */
const WRAP_UNIT_RE = /[\x21-\x7e]+|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g

/** Greedy wrap. Latin words are never split mid-word; text containing CJK
 *  breaks between any two characters (Latin runs inside it stay whole), so a
 *  CJK run fills the current line instead of dropping to the next one. A
 *  token wider than the column (URL) hard-breaks per character. */
function splitTextLines(text: string, maxWidth: number, widthOf: (s: string) => number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      if (!word) continue
      const candidate = line ? line + ' ' + word : word
      if (widthOf(candidate) <= maxWidth) { line = candidate; continue }
      if (!CJK_RE.test(word) && widthOf(word) <= maxWidth) {
        if (line) lines.push(line)
        line = word
        continue
      }
      let chunk = line ? line + ' ' : ''
      for (const unit of word.match(WRAP_UNIT_RE) ?? []) {
        for (const piece of widthOf(unit) > maxWidth ? Array.from(unit) : [unit]) {
          if (!chunk.trim() || widthOf(chunk + piece) <= maxWidth || NO_LINE_START.has(piece)) {
            chunk += piece
          } else {
            lines.push(chunk.trimEnd())
            chunk = piece
          }
        }
      }
      line = chunk
    }
    if (line) lines.push(line)
  }
  return lines
}

async function makeCtx(doc: PDFDocument): Promise<Ctx> {
  doc.registerFontkit(fontkit)
  const cjk = await doc.embedFont(cjkFontBytes(), { subset: true })
  const helv = await doc.embedFont(StandardFonts.Helvetica)
  const helvBold = await doc.embedFont(StandardFonts.HelveticaBold)

  const hasCJK = (text: string) => !Array.from(text).every(isLatinChar)

  const textWidth: Ctx['textWidth'] = (text, size, bold = false) =>
    scriptRuns(text).reduce((w, r) => w + (r.latin ? (bold ? helvBold : helv) : cjk).widthOfTextAtSize(r.text, size), 0)

  /** Noto TC ships one weight, so bold CJK runs are double-struck. */
  const drawRuns = (page: import('pdf-lib').PDFPage, text: string, x: number, y: number, size: number, color: ReturnType<typeof rgb>, bold = false) => {
    let cx = x
    for (const r of scriptRuns(text)) {
      const font = r.latin ? (bold ? helvBold : helv) : cjk
      page.drawText(r.text, { x: cx, y, size, font, color })
      if (bold && !r.latin) page.drawText(r.text, { x: cx + 0.3, y, size, font, color })
      cx += font.widthOfTextAtSize(r.text, size)
    }
  }

  const draw: Ctx['draw'] = (page, text, x, y, size, opts = {}) => {
    const xx = opts.alignRight ? x - textWidth(text, size, opts.bold) : x
    drawRuns(page, text, xx, y, size, opts.color ?? INK, opts.bold)
  }

  const label: Ctx['label'] = (page, en, cjkText, x, y, size = 8.5, color = MUTED) => {
    // Mixed script: EN part Helvetica, CJK part Noto — draw in two runs.
    // If cjkText is empty, draw en in the font its script needs (a zh
    // single-language label carries CJK in the en slot; Helvetica would
    // throw WinAnsi encode errors on it).
    if (!cjkText) {
      drawRuns(page, en, x, y, size, color)
      return
    }
    page.drawText(en + '  ', { x, y, size, font: helv, color })
    const enW = helv.widthOfTextAtSize(en + '  ', size)
    page.drawText(cjkText, { x: x + enW, y, size, font: cjk, color })
  }

  /** Right-aligned trilingual label: the whole EN+CJK run ends at x. */
  const labelRight: Ctx['labelRight'] = (page, en, cjkText, xRight, y, size = 8.5, color = MUTED) => {
    if (!cjkText) {
      drawRuns(page, en, xRight - textWidth(en, size), y, size, color)
      return
    }
    const enW = helv.widthOfTextAtSize(en + '  ', size)
    const cjkW = cjk.widthOfTextAtSize(cjkText, size)
    const x = xRight - enW - cjkW
    page.drawText(en + '  ', { x, y, size, font: helv, color })
    if (cjkText) page.drawText(cjkText, { x: x + enW, y, size, font: cjk, color })
  }

  const splitLines: Ctx['splitLines'] = (text, maxWidth, size, bold = false) =>
    splitTextLines(text, maxWidth, (s) => textWidth(s, size, bold))

  const wrap: Ctx['wrap'] = (page, text, x, y, maxWidth, size, opts = {}) => {
    let cursorY = y
    for (const line of splitLines(text, maxWidth, size, opts.bold)) {
      drawRuns(page, line, x, cursorY, size, opts.color ?? INK, opts.bold)
      cursorY -= opts.lineHeight ?? size * 1.55
    }
    return cursorY
  }

  /** Line count a wrap() call will produce — lets callers budget layout
   *  before drawing (placement must never depend on render side effects). */
  const measureLines = (text: string, maxWidth: number, size: number) => splitLines(text, maxWidth, size).length

  return { doc, cjk, helv, helvBold, label, labelRight, draw, textWidth, wrap, splitLines, measureLines, hasCJK }
}

/** Contact icons (globe / phone / envelope) as vector paths — Noto CJK
 *  renders ☎✉ as tofu boxes, so glyph characters are never used. Paths are
 *  the lucide-react icons used by the web quote page (24×24 grid, stroke 2),
 *  so the PDF and the screen show the same marks at the same optical size. */
type ContactIconKind = 'globe' | 'phone' | 'mail'

const CONTACT_ICON_PATHS: Record<ContactIconKind, string[]> = {
  globe: [
    'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0z',
    'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20',
    'M2 12h20',
  ],
  phone: [
    'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
  ],
  mail: [
    'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7',
  ],
}

/** Draws the icon in an s×s box whose left edge is x and vertical centre cy. */
function drawContactIcon(
  page: import('pdf-lib').PDFPage,
  kind: ContactIconKind,
  x: number,
  cy: number,
  s: number,
  color: ReturnType<typeof rgb>,
) {
  for (const d of CONTACT_ICON_PATHS[kind]) {
    // Line width is set after the path scale, so 2 = lucide's stroke on the 24 grid.
    page.drawSvgPath(d, { x, y: cy + s / 2, scale: s / 24, borderColor: color, borderWidth: 2, borderLineCap: LineCapStyle.Round })
  }
}

const CONTACT_ITEMS: [ContactIconKind, string][] = [
  ['globe', 'https://easecity.hk'],
  ['phone', '3997 1396'],
  ['mail', 'info@easecity.hk'],
]

/** Helvetica cap height (718/1000 em) — icons centre on the cap line's midpoint
 *  so they sit level with digits and capitals, not with the x-height. */
const HELV_CAP = 0.718

/** Contact row: icon + text per item on one shared baseline, left-aligned from x. */
function drawContactRow(
  page: import('pdf-lib').PDFPage,
  ctx: Ctx,
  opts: { x: number; baselineY: number; size?: number },
) {
  const size = opts.size ?? 8.5
  const iconSize = size
  const gapIcon = 3.5
  const gapUnit = 14
  const cy = opts.baselineY + (size * HELV_CAP) / 2
  let x = opts.x
  for (const [kind, t] of CONTACT_ITEMS) {
    drawContactIcon(page, kind, x, cy, iconSize, TEAL_ACCENT)
    page.drawText(t, { x: x + iconSize + gapIcon, y: opts.baselineY, size, font: ctx.helv, color: MUTED })
    x += iconSize + gapIcon + ctx.helv.widthOfTextAtSize(t, size) + gapUnit
  }
}

/** Image sources the PDF builder may load: data URIs, or our own Vercel Blob
 *  store. Anything else is refused so an admin-entered URL can never make
 *  the server fetch an arbitrary host. */
function isAllowedImageSource(src: string): boolean {
  if (src.startsWith('data:image/')) return true
  try {
    const u = new URL(src)
    return u.protocol === 'https:' && u.hostname.endsWith('.public.blob.vercel-storage.com')
  } catch {
    return false
  }
}

/** Loads a PNG or JPEG (signature / chop) and embeds it. Images are cosmetic
 *  on an already-valid record: any failure logs and returns null. Magic
 *  bytes are checked first — embedPng hangs forever on corrupt data. */
async function embedImage(doc: PDFDocument, src: string) {
  if (!isAllowedImageSource(src)) {
    console.error('[pdf-docs] image source refused:', src.slice(0, 80))
    return null
  }
  try {
    let buf: Buffer
    if (src.startsWith('data:')) {
      buf = Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')
    } else {
      const res = await fetch(src)
      if (!res.ok) return null
      buf = Buffer.from(await res.arrayBuffer())
    }
    const isPng = buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
    const isJpg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
    if (isPng) return await doc.embedPng(buf)
    if (isJpg) return await doc.embedJpg(buf)
    return null
  } catch (e) {
    console.error('[pdf-docs] image embed failed:', e)
    return null
  }
}

/** Company chop (scanned real seal), centred at (cx, cy) and scaled to maxD. */
async function drawCompanyChop(
  doc: PDFDocument,
  page: import('pdf-lib').PDFPage,
  chopUrl: string,
  cx: number,
  cy: number,
  maxD = 74,
) {
  const chop = await embedImage(doc, chopUrl)
  if (!chop) return
  const scale = Math.min(maxD / chop.width, maxD / chop.height)
  const w = chop.width * scale
  const h = chop.height * scale
  page.drawImage(chop, { x: cx - w / 2, y: cy - h / 2, width: w, height: h, opacity: 0.9 })
}

/** Formal letterhead: logo mark top-left, company block (registered name +
 *  address + contact row), doc title top-right, double rule. The rule sits
 *  13pt under the contact row, so a hidden or one-line address closes the
 *  block up. Returns how far above the two-line-address position (696) the
 *  rule ended up — callers lift the rest of page 1 by that much. */
async function drawLetterhead(doc: PDFDocument, page: import('pdf-lib').PDFPage, ctx: Ctx, title: string, company: CompanyPayDetails): Promise<number> {
  const M = 54
  // Vertical rhythm: content top 792 (title baseline), footer note baseline 42.
  // Title baseline sits 16pt below the logo top so the big type doesn't hug
  // the page edge — the logo and title cap-tops align optically.
  try {
    const img = await doc.embedPng(logoBytes())
    const h = 32
    const w = (img.width / img.height) * h
    // Align logo top with the doc title top (title cap-top ≈ 792)
    page.drawImage(img, { x: M, y: 792 - h, width: w, height: h })
  } catch {
    ctx.draw(page, 'EaseCity', M, 770, 16, { bold: true })
  }
  // Company block under logo: registered name + address + contact row
  // (web / phone / email, each prefixed with a small glyph).
  // Note: business registration number is NOT printed — quotes don't require it.
  ctx.draw(page, company.companyName, M, 744, 8.5, { color: MUTED })
  let ly = 733
  if (company.companyAddress && company.showAddress) {
    // Full content width: the title only occupies the band above y≈780, so
    // the address can run wide; more than two lines would push the rule down.
    ly = ctx.wrap(page, company.companyAddress, M, ly, 595 - M * 2, 8.5, { color: MUTED, lineHeight: 11 })
  }
  const contactBaseline = ly - 2
  drawContactRow(page, ctx, { x: M, baselineY: contactBaseline })
  const ruleY = contactBaseline - 13

  // Doc title top-right (single big title; mono-language documents) —
  // baseline 792: cap-top ≈ 792+14 ≈ 806, comfortably below the page edge
  ctx.draw(page, title, 595 - M, 784, 20, { bold: true, alignRight: 595 - M })

  // Double rule: 1.6pt dark + hairline — formal document staple, prints crisply in mono
  page.drawLine({ start: { x: M, y: ruleY }, end: { x: 595 - M, y: ruleY }, thickness: LINE_HEAVY, color: HAIR_DARK })
  page.drawLine({ start: { x: M, y: ruleY - 4 }, end: { x: 595 - M, y: ruleY - 4 }, thickness: LINE_HAIR, color: HAIR })
  return ruleY - 696
}

/** Footer on every page, drawn once all pages exist: hairline, then one row —
 *  document number left, page count right (multi-page only), and the legal
 *  note centred on page 1. Contact details live in the letterhead only. */
function drawFooters(doc: PDFDocument, ctx: Ctx, lang: PdfLanguage, number: string, firstPageNote: string) {
  const M = 54
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: 82 }, end: { x: 595 - M, y: 82 }, thickness: LINE_HAIR, color: HAIR })
    ctx.draw(p, number, M, 66, 7.5, { color: MUTED })
    if (i === 0) {
      const w = ctx.textWidth(firstPageNote, 7.5)
      ctx.draw(p, firstPageNote, 595 / 2 - w / 2, 66, 7.5, { color: MUTED })
    }
    if (pages.length > 1) {
      const label = L(lang, 'pageOf').replace('{n}', String(i + 1)).replace('{t}', String(pages.length))
      ctx.draw(p, label, 595 - M, 66, 7.5, { color: MUTED, alignRight: 595 - M })
    }
  })
}

/** T&C typography: two-column fine print, heading per clause. Sizes are
 *  tried in order; the first that keeps the T&C on the current page wins,
 *  otherwise the largest size flows onto further pages. */
const TC_SIZES = [7.2, 7.0, 6.8, 6.6]
const TC_LEAD_RATIO = 1.3
const TC_CLAUSE_GAP = 3
const TC_GUTTER = 18
const TC_FLOOR = 94 // lowest baseline; footer rule sits at 82

/** Clauses are blank-line separated; in a multi-line clause the first line
 *  is its heading. Admin-entered T&C in the older one-paragraph-per-clause
 *  style simply renders without headings. */
function parseClauses(text: string): { heading: string | null; body: string }[] {
  // Pasted text (Word, Windows) arrives with \r\n; Helvetica cannot encode \r.
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const [first, ...rest] = b.split('\n')
      return rest.length && first.length <= 60
        ? { heading: first.trim(), body: rest.join('\n') }
        : { heading: null, body: b }
    })
}

/** Lays the clauses out in two columns from colTop; returns how many extra
 *  pages the flow needed. With `target` unset it only measures (dry run). */
function flowTerms(
  ctx: Ctx,
  clauses: { heading: string | null; body: string }[],
  colTop: number,
  size: number,
  target: { doc: PDFDocument; page: import('pdf-lib').PDFPage } | null,
): number {
  const M = 54
  const colW = (595 - M * 2 - TC_GUTTER) / 2
  const lead = size * TC_LEAD_RATIO
  let page = target?.page
  let extraPages = 0
  let col = 0
  let y = colTop
  const nextColumn = () => {
    if (col === 0) {
      col = 1
      y = colTop
    } else {
      extraPages++
      if (target) page = target.doc.addPage([595, 842])
      col = 0
      y = colTop = 790
    }
  }
  const colX = () => M + col * (colW + TC_GUTTER)
  for (const { heading, body } of clauses) {
    const headLines = heading ? ctx.splitLines(heading, colW, size, true) : []
    const bodyLines = ctx.splitLines(body, colW, size)
    // Keep a heading with at least two lines of its body.
    const keep = (headLines.length + Math.min(2, bodyLines.length) - 1) * lead
    if (y - keep < TC_FLOOR) nextColumn()
    for (const line of headLines) {
      if (page) ctx.draw(page, line, colX(), y, size, { bold: true })
      y -= lead
    }
    for (const line of bodyLines) {
      if (y < TC_FLOOR) nextColumn()
      if (page) ctx.draw(page, line, colX(), y, size, { color: HAIR_DARK })
      y -= lead
    }
    y -= TC_CLAUSE_GAP
  }
  return extraPages
}

/** T&C section from topY on `page`: heading + rule, then the clause flow. */
function drawTerms(doc: PDFDocument, ctx: Ctx, lang: PdfLanguage, page: import('pdf-lib').PDFPage, topY: number, text: string, fixedSize?: number) {
  const M = 54
  ctx.label(page, L(lang, 'terms'), '', M, topY, 10)
  page.drawLine({ start: { x: M, y: topY - 10 }, end: { x: 595 - M, y: topY - 10 }, thickness: LINE_HAIR, color: HAIR })
  const clauses = parseClauses(text)
  const colTop = topY - 26
  const size = fixedSize ?? TC_SIZES.find((s) => flowTerms(ctx, clauses, colTop, s, null) === 0) ?? TC_SIZES[0]
  flowTerms(ctx, clauses, colTop, size, { doc, page })
}

function partyBlock(ctx: Ctx, page: import('pdf-lib').PDFPage, y: number, label: string, name: string, email: string | null) {
  const M = 54
  ctx.label(page, label, '', M, y)
  ctx.draw(page, name, M, y - 16, 12.5, { bold: true })
  if (email) ctx.draw(page, email, M, y - 30, 9.5, { color: MUTED })
}

/** Our signatory on a quote (per-quote, edited in admin). Blank fields fall
 *  back to the sales contact in admin settings. */
export interface QuoteIssuer {
  name?: string | null
  title?: string | null
  signatureUrl?: string | null // PNG/JPEG on our Blob store, or a data URI
  signedAt?: Date | null
}

// Items table columns (x). Description wraps inside DESC_X..DESC_X+DESC_W.
// Figures carry no currency prefix (it is in the column headers), which
// leaves ~50pt between the unit-price and amount figures.
const DESC_X = 56
const DESC_W = 252
const QTY_R = 340
const UNIT_R = 445
const AMOUNT_R = 541
const ITEM_TITLE_SIZE = 10
const ITEM_TITLE_LEAD = 14
const ITEM_DETAIL_SIZE = 8.5
const ITEM_DETAIL_LEAD = 11.5
const BULLET_INDENT = 9
const ITEMS_FLOOR = 110 // lowest row bottom before the table continues on a new page

interface SalesDocOpts extends BaseDoc {
  language?: PdfLanguage
  paymentMode?: string // 'stripe' adds the online-payment row
  issuer?: QuoteIssuer | null
  withChop?: boolean // stamp the company chop on our signature line
  chopUrlOverride?: string | null // test/preview: draw chop from this data URI instead of the SiteSetting URL
  signature?: { pngDataUri: string; signerName: string; signedAt: Date } | null
  paymentTerms?: string // this document's Payment Terms (falls back to the settings text)
  acceptedByPo?: boolean // approved corporate client: accepts by PO, so no "sign and return" prompt
  poNumber?: string | null // the client's purchase order number
  // A T&C text to print instead of the current default — a quote's frozen
  // snapshot, or a draft in review previews. termsSize fixes the size
  // (flowing onto extra pages) instead of shrinking it to fit one page.
  termsOverride?: string
  termsSize?: number
}

export function buildQuotePdf(opts: SalesDocOpts): Promise<Uint8Array> {
  return buildSalesDocPdf('quote', opts)
}

/** Invoice: same layout as the quote, billed after delivery. No client
 *  acceptance block and no T&C page — the terms were agreed on the quote. */
export function buildInvoicePdf(
  opts: Omit<SalesDocOpts, 'validUntil' | 'signature'> & {
    dueDate?: Date | null
    clientAddress?: string | null
    quoteNumber?: string | null
  },
): Promise<Uint8Array> {
  return buildSalesDocPdf('invoice', { ...opts, validUntil: opts.dueDate ?? null, signature: null }, opts)
}

async function buildSalesDocPdf(
  kind: 'quote' | 'invoice',
  opts: SalesDocOpts,
  extra: { clientAddress?: string | null; quoteNumber?: string | null } = {},
): Promise<Uint8Array> {
  const invoice = kind === 'invoice'
  const { number, clientName, clientEmail, currency, items, notes, issuedAt, validUntil, signature } = opts
  const lang: PdfLanguage = opts.language === 'zh' ? 'zh' : 'en'
  const company = await getCompanyPayDetails()
  const issuer = {
    name: opts.issuer?.name?.trim() || company.contactName,
    title: opts.issuer?.title?.trim() || company.contactTitle,
    signatureUrl: opts.issuer?.signatureUrl || null,
    signedAt: opts.issuer?.signedAt ?? null,
  }

  const doc = await PDFDocument.create()
  const ctx = await makeCtx(doc)
  let page = doc.addPage([595, 842]) // A4
  const M = 54

  // Everything above the items table moves with the letterhead rule.
  const lift = await drawLetterhead(doc, page, ctx, L(lang, invoice ? 'invoice' : 'quotation'), company)

  // Number + issue date (left column, formal doc references) — values in a
  // second column at x 190 so the labels never collide with them. Our
  // signatory is shown once, in the signature block. An invoice's due date
  // takes the quote's "valid until" slot, and its source quote sits
  // opposite the number (clients' accounts teams match on it).
  ctx.label(page, L(lang, invoice ? 'invoiceNo' : 'quotationNo'), '', M, 662 + lift, 8.5)
  ctx.draw(page, number, 190, 662 + lift, 10, { bold: true })
  ctx.label(page, L(lang, 'dateOfIssue'), '', M, 642 + lift, 8.5)
  ctx.draw(page, fmtDateByLang(issuedAt, lang), 190, 642 + lift, 9.5)
  if (validUntil) {
    ctx.label(page, L(lang, invoice ? 'dueDate' : 'validUntil'), '', M, 622 + lift, 8.5)
    ctx.draw(page, fmtDateByLang(validUntil, lang), 190, 622 + lift, 9.5, { bold: invoice })
  }
  // Right column: the references the client's accounts team pays against.
  const refs: [string, string][] = [
    ...(invoice && extra.quoteNumber ? [[L(lang, 'quotationRef'), extra.quoteNumber] as [string, string]] : []),
    ...(opts.poNumber ? [[L(lang, 'poNumber'), opts.poNumber] as [string, string]] : []),
  ]
  refs.forEach(([label, value], i) => {
    ctx.label(page, label, '', 340, 662 - i * 20 + lift, 8.5)
    ctx.draw(page, value, 430, 662 - i * 20 + lift, 9.5, { bold: label === L(lang, 'poNumber') })
  })
  partyBlock(ctx, page, 594 + lift, L(lang, invoice ? 'billTo' : 'preparedFor'), clientName, clientEmail ?? null)
  // An invoice may carry the client's billing address (their AP needs it);
  // it extends the party block, so the table below moves down with it.
  let partyExtra = 0
  if (invoice && extra.clientAddress) {
    const addrTop = 594 + lift - (clientEmail ? 44 : 30)
    const end = ctx.wrap(page, extra.clientAddress, M, addrTop, 400, 9, { color: MUTED, lineHeight: 12 })
    partyExtra = Math.max(0, 524 + lift - (end - 16))
  }

  // ── Items table ─────────────────────────────────────────────────────────
  // Each row: title (ink) with qty / unit / amount on its first baseline,
  // then optional detail lines (smaller, muted, bulleted when marked).
  // Rows that would run past ITEMS_FLOOR continue on a new page under a
  // repeated header.
  const curCode = currency.toUpperCase()
  const tableHeader = (p: import('pdf-lib').PDFPage, top: number) => {
    ctx.label(p, L(lang, 'description'), '', DESC_X, top, 8.5)
    ctx.labelRight(p, L(lang, 'qty'), '', QTY_R, top, 8.5)
    ctx.labelRight(p, `${L(lang, 'unitPrice')} (${curCode})`, '', UNIT_R, top, 8.5)
    ctx.labelRight(p, `${L(lang, 'amount')} (${curCode})`, '', AMOUNT_R, top, 8.5)
    p.drawLine({ start: { x: M, y: top - 15 }, end: { x: 595 - M, y: top - 15 }, thickness: LINE_STRUCT, color: HAIR_DARK })
    return top - 15
  }
  const rows = items.map((it) => {
    const { title, details } = splitDescription(it.description)
    const titleLines = ctx.splitLines(title, DESC_W, ITEM_TITLE_SIZE)
    const detailLines = details.flatMap((d) =>
      ctx.splitLines(d.text, DESC_W - (d.bullet ? BULLET_INDENT : 0), ITEM_DETAIL_SIZE).map((text, i) => ({
        text,
        bullet: d.bullet,
        first: i === 0,
      })),
    )
    const height =
      17 + (titleLines.length - 1) * ITEM_TITLE_LEAD + (detailLines.length ? 4 + detailLines.length * ITEM_DETAIL_LEAD : 0) + 9
    return { it, titleLines, detailLines, height }
  })

  let y = tableHeader(page, 524 + lift - partyExtra)
  rows.forEach((row, i) => {
    if (y - row.height < ITEMS_FLOOR) {
      page = doc.addPage([595, 842])
      y = tableHeader(page, 790)
    }
    let by = y - 17
    const firstBaseline = by
    for (const line of row.titleLines) {
      ctx.draw(page, line, DESC_X, by, ITEM_TITLE_SIZE)
      by -= ITEM_TITLE_LEAD
    }
    if (row.detailLines.length) {
      by += ITEM_TITLE_LEAD - 4 // back to the last title baseline, then a 4pt gap
      for (const d of row.detailLines) {
        by -= ITEM_DETAIL_LEAD
        if (d.bullet && d.first) ctx.draw(page, '•', DESC_X + 1, by, ITEM_DETAIL_SIZE, { color: MUTED })
        ctx.draw(page, d.text, DESC_X + (d.bullet ? BULLET_INDENT : 0), by, ITEM_DETAIL_SIZE, { color: MUTED })
      }
    }
    ctx.draw(page, String(row.it.qty), QTY_R, firstBaseline, 10, { alignRight: QTY_R, color: MUTED })
    ctx.draw(page, money(row.it.unitPrice), UNIT_R, firstBaseline, 10, { alignRight: UNIT_R, color: MUTED })
    ctx.draw(page, money(row.it.qty * row.it.unitPrice), AMOUNT_R, firstBaseline, 10, { alignRight: AMOUNT_R })
    y -= row.height
    const last = i === rows.length - 1
    page.drawLine({ start: { x: M, y }, end: { x: 595 - M, y }, thickness: last ? LINE_STRUCT : LINE_HAIR, color: last ? HAIR_DARK : HAIR })
  })

  // Signature block is pinned: the quote's two-column acceptance block tops
  // out at 264; the invoice's single issuer block is shorter (236).
  const sigTop = invoice ? 236 : 264
  const sigClear = sigTop + 12

  // The total band plus the pinned signature block need room above sigTop.
  if (y - 34 < sigClear + 4) {
    page = doc.addPage([595, 842])
    y = 800
  }

  // ── Total: a full-width row closing the table ───────────────────────────
  // Label on the description column, amount on the amount column, so the
  // pair reads as one line. No subtotal row: with no discount or tax line
  // it would repeat the total.
  const totalCents = items.reduce((s, it) => s + it.qty * it.unitPrice, 0)
  const totalBaseline = y - 22
  ctx.draw(page, L(lang, invoice ? 'amountDue' : 'total'), DESC_X, totalBaseline, 10, { bold: true })
  {
    const s = `${curCode} ${money(totalCents)}`
    const w = ctx.helvBold.widthOfTextAtSize(s, 13)
    page.drawText(s, { x: AMOUNT_R - w, y: totalBaseline, size: 13, font: ctx.helvBold, color: INK })
  }
  page.drawLine({ start: { x: M, y: totalBaseline - 11 }, end: { x: 595 - M, y: totalBaseline - 11 }, thickness: LINE_HAIR, color: HAIR })
  const afterTotal = totalBaseline - 36

  // Payment block: bottom-aligned just above the signature block, so the
  // notes (if any) follow the total and the bank details sit where the
  // client looks when paying. Payment terms span the full width (quotes
  // only — an invoice states its due date at the top), then a two-column
  // grid: bank transfer details left, other ways to pay right.
  const PAY_LINE_H = 11.5
  const PAY_ROW_GAP = 3
  const LEFT_VX = 130
  const LEFT_VW = 170
  const RIGHT_LX = 318
  const RIGHT_VX = 400
  const RIGHT_VW = AMOUNT_R - RIGHT_VX
  type Row = [string, string]
  const payLeft: Row[] = [
    ...(company.bankName ? [[L(lang, 'bank'), company.bankName] as Row] : []),
    ...(company.accountName ? [[L(lang, 'accountName'), company.accountName] as Row] : []),
    ...(company.accountNumber ? [[L(lang, 'accountNumber'), company.accountNumber] as Row] : []),
  ]
  const payRight: Row[] = [
    ...(company.fpsId ? [[L(lang, 'fpsId'), company.fpsId] as Row] : []),
    ...(opts.paymentMode === 'stripe' ? [[L(lang, 'onlinePayment'), L(lang, 'onlinePaymentValue')] as Row] : []),
  ]
  const paymentTerms = opts.paymentTerms?.trim() || company.paymentTerms
  const lines = (v: string, w: number) => ctx.measureLines(v, w, 9)
  /** Draws (or, with p = null, only measures) the block; returns the baseline after it. */
  const paymentBlock = (p: import('pdf-lib').PDFPage | null, labelY: number) => {
    if (p) ctx.label(p, L(lang, 'paymentBankDetails'), '', M, labelY, 9, INK)
    let by = labelY - 18
    if (!invoice) {
      if (p) {
        ctx.label(p, L(lang, 'paymentTerms'), '', M, by, 8.5)
        ctx.wrap(p, paymentTerms, LEFT_VX, by, AMOUNT_R - LEFT_VX, 9, { lineHeight: PAY_LINE_H })
      }
      by -= lines(paymentTerms, AMOUNT_R - LEFT_VX) * PAY_LINE_H + PAY_ROW_GAP
    }
    for (let r = 0; r < Math.max(payLeft.length, payRight.length); r++) {
      const left = payLeft[r]
      const right = payRight[r]
      if (p && left) {
        ctx.label(p, left[0], '', M, by, 8.5)
        ctx.wrap(p, left[1], LEFT_VX, by, LEFT_VW, 9, { lineHeight: PAY_LINE_H })
      }
      if (p && right) {
        ctx.label(p, right[0], '', RIGHT_LX, by, 8.5)
        ctx.wrap(p, right[1], RIGHT_VX, by, RIGHT_VW, 9, { lineHeight: PAY_LINE_H })
      }
      const n = Math.max(left ? lines(left[1], LEFT_VW) : 1, right ? lines(right[1], RIGHT_VW) : 1)
      by -= n * PAY_LINE_H + PAY_ROW_GAP
    }
    return by
  }
  // Height from the heading baseline down to the last row's baseline.
  const payHeight = 0 - (paymentBlock(null, 0) + PAY_LINE_H + PAY_ROW_GAP)
  const payLabelY = sigClear + 4 + payHeight
  const paymentFits = payLabelY <= afterTotal
  const paymentOnPage2 = !paymentFits
  if (paymentFits) paymentBlock(page, payLabelY)

  // Notes — between the total and the payment block when they fit,
  // otherwise on the next page. Budgeted with measureLines BEFORE drawing.
  const noteFloor = paymentFits ? payLabelY + 18 : sigClear
  const noteH = notes ? 16 + ctx.measureLines(notes, 595 - M * 2, 9.5) * 14.7 : 0
  const notesFit = !notes || afterTotal - noteH >= noteFloor
  if (notes && notesFit) {
    ctx.label(page, L(lang, 'notes'), '', M, afterTotal, 8.5)
    ctx.wrap(page, notes, M, afterTotal - 16, 595 - M * 2, 9.5, { lineHeight: 14.7 })
  }

  // ── Approval & signature block ──────────────────────────────────────────
  // Formal two-column acceptance, PINNED: top rule at y=264, bottom
  // (Company row fill-line) ends ~y=100 — clear of the footer rule (82).
  // Left column (client) x = M..270, right column (company) x = 340..541.
  // BOTH columns share the same four rows under the line — the person who
  // requests the quote is often NOT the person who signs, so identity is
  // recorded explicitly: Name / Title / Date / Company.
  const chopUrl = opts.chopUrlOverride ?? company.companyChopUrl
  const issuerSignature = issuer.signatureUrl ? await embedImage(doc, issuer.signatureUrl) : null
  const fieldLine = (label: string, value: string | null, x: number, lineEndX: number, fy: number, bold = false) => {
    // "Label: value" with a hairline filler when the value is blank. All
    // fill-in lines in a column end at the same x; the line sits just below
    // the baseline like a form field on paper.
    ctx.draw(page, label, x, fy, 8, { color: MUTED })
    const startX = x + ctx.textWidth(label, 8) + 4
    if (value) {
      ctx.draw(page, value, startX, fy, 9, { bold })
    } else {
      page.drawLine({ start: { x: startX, y: fy - 3 }, end: { x: lineEndX, y: fy - 3 }, thickness: LINE_FILL, color: HAIR })
    }
  }

  if (invoice) {
    // Invoice: our authorisation only, right column. The company is named in
    // the heading, and the issue date is at the top — no Date/Company rows.
    let sy = sigTop
    page.drawLine({ start: { x: 340, y: sy }, end: { x: 541, y: sy }, thickness: LINE_HAIR, color: HAIR })
    sy -= 22
    ctx.label(page, L(lang, 'onBehalf'), '', 340, sy, 9)
    ctx.draw(page, company.companyName, 340, sy - 14, 9)
    const ruleY = sy - 24 - 46
    if (issuerSignature) {
      const scale = Math.min(150 / issuerSignature.width, 40 / issuerSignature.height)
      page.drawImage(issuerSignature, { x: 340, y: ruleY + 2, width: issuerSignature.width * scale, height: issuerSignature.height * scale })
    }
    page.drawLine({ start: { x: 340, y: ruleY }, end: { x: 541, y: ruleY }, thickness: LINE_STRUCT, color: HAIR_DARK })
    ctx.label(page, L(lang, 'authorisedSignature'), '', 340, ruleY - 13, 7.5)
    fieldLine(L(lang, 'nameLine'), issuer.name, 340, 541, ruleY - 30, true)
    fieldLine(L(lang, 'titleLine'), issuer.title, 340, 541, ruleY - 45)
    if (opts.withChop && chopUrl) await drawCompanyChop(doc, page, chopUrl, 541 - 42, ruleY + 10)
  } else {
    let sy = sigTop
    page.drawLine({ start: { x: M, y: sy }, end: { x: 595 - M, y: sy }, thickness: LINE_HAIR, color: HAIR })
    sy -= 22
    ctx.label(page, L(lang, 'accepted'), '', M, sy, 9)
    ctx.label(page, L(lang, 'onBehalf'), '', 340, sy, 9)

    // Signing space: fixed height so blank and signed copies align identically
    const spaceTop = sy - 16
    const ruleY = spaceTop - 52
    if (signature) {
      const png = await embedImage(doc, signature.pngDataUri)
      if (png) {
        const scale = Math.min(190 / png.width, 46 / png.height)
        page.drawImage(png, { x: M, y: ruleY + 2, width: png.width * scale, height: png.height * scale })
      } else {
        ctx.draw(page, '[signature]', M, ruleY - 24, 11, { color: MUTED })
      }
    }
    if (issuerSignature) {
      const scale = Math.min(150 / issuerSignature.width, 46 / issuerSignature.height)
      page.drawImage(issuerSignature, { x: 340, y: ruleY + 2, width: issuerSignature.width * scale, height: issuerSignature.height * scale })
    }

    page.drawLine({ start: { x: M, y: ruleY }, end: { x: M + 216, y: ruleY }, thickness: LINE_STRUCT, color: HAIR_DARK })
    page.drawLine({ start: { x: 340, y: ruleY }, end: { x: 541, y: ruleY }, thickness: LINE_STRUCT, color: HAIR_DARK })
    ctx.label(page, L(lang, 'signature'), '', M, ruleY - 13, 7.5)
    ctx.label(page, L(lang, 'authorisedSignature'), '', 340, ruleY - 13, 7.5)

    const nameY = ruleY - 30
    const titleY = nameY - 15
    const dateY = titleY - 15
    const companyY = dateY - 15

    if (signature) {
      fieldLine(L(lang, 'nameLine'), signature.signerName, M, M + 216, nameY, true)
      fieldLine(L(lang, 'titleLine'), null, M, M + 216, titleY)
      fieldLine(L(lang, 'dateLine'), fmtDateByLang(signature.signedAt, lang), M, M + 216, dateY)
      fieldLine(L(lang, 'companyLine'), clientName, M, M + 216, companyY)
    } else {
      fieldLine(L(lang, 'nameLine'), null, M, M + 216, nameY)
      fieldLine(L(lang, 'titleLine'), null, M, M + 216, titleY)
      fieldLine(L(lang, 'dateLine'), null, M, M + 216, dateY)
      fieldLine(L(lang, 'companyLine'), null, M, M + 216, companyY)
    }

    // OUR side — pre-printed from the quote's issuer (falling back to admin
    // settings). The date is filled only when our signature image is on it;
    // otherwise it stays a hand-fill line for the paper copy.
    fieldLine(L(lang, 'nameLine'), issuer.name, 340, 541, nameY, true)
    fieldLine(L(lang, 'titleLine'), issuer.title, 340, 541, titleY)
    fieldLine(
      L(lang, 'dateLine'),
      issuer.signatureUrl && issuer.signedAt ? fmtDateByLang(issuer.signedAt, lang) : null,
      340, 541, dateY,
    )
    fieldLine(L(lang, 'companyLine'), company.companyName, 340, 541, companyY)

    // Company chop over the right end of our signature line, overlapping it
    // the way a paper copy is stamped — clear of most of the signature image.
    if (opts.withChop && chopUrl) {
      await drawCompanyChop(doc, page, chopUrl, 541 - 42, ruleY + 10)
    }
  }

  // ── T&C page: overflow (payment block / notes) then Terms & Conditions ──
  // One continuous flow — the T&C start directly under whatever overflowed,
  // and only spill onto another page if they genuinely run out of room.
  // Admin-configured T&C wins; otherwise the default for the doc language.
  // An explicit empty override means "issued with no T&C" (quotes from before
  // default terms existed) — print none rather than today's defaults.
  const terms = invoice
    ? null
    : opts.termsOverride !== undefined
      ? opts.termsOverride || null
      : company.termsAndConditions || (lang === 'zh' ? DEFAULT_TERMS_ZH : DEFAULT_TERMS_EN)
  if (paymentOnPage2 || !notesFit || terms) {
    const p2 = doc.addPage([595, 842])
    let ty = 790
    if (paymentOnPage2) ty = paymentBlock(p2, ty) - 16
    if (notes && !notesFit) {
      ctx.label(p2, L(lang, 'notes'), '', M, ty, 10)
      ty -= 18
      ty = ctx.wrap(p2, notes, M, ty, 595 - M * 2, 9.5, { lineHeight: 14.7 }) - 16
    }
    if (terms) drawTerms(doc, ctx, lang, p2, ty, terms, opts.termsSize)
  }

  drawFooters(
    doc, ctx, lang, number,
    invoice ? L(lang, 'footerInvoice')
      : signature ? L(lang, 'footerQuoteSigned')
        : opts.acceptedByPo ? ''
          : L(lang, 'footerQuoteBlank'),
  )

  // Browser-tab/file title = document number only
  doc.setTitle(number)
  doc.setProducer('EaseCity')
  doc.setCreator('EaseCity Technologies Limited')

  return doc.save()
}

export type ReceiptPaymentMethod = 'stripe' | 'bank' | 'fps' | 'alipayhk' | 'wechatpay' | 'cash' | 'cheque'

/** Payment-method label in the document language (COPY keys per method). */
function methodLabel(lang: PdfLanguage, method: ReceiptPaymentMethod | null | undefined, source: string): string {
  const key: ReceiptPaymentMethod =
    method ?? (source === 'stripe' ? 'stripe' : 'bank')
  const copyKey: Record<ReceiptPaymentMethod, string> = {
    stripe: 'methodStripe', bank: 'methodBank', fps: 'methodFps',
    alipayhk: 'methodAlipay', wechatpay: 'methodWechat',
    cash: 'methodCash', cheque: 'methodCheque',
  }
  return L(lang, copyKey[key])
}

export async function buildReceiptPdf(opts: BaseDoc & {
  source: string
  paymentMethod?: ReceiptPaymentMethod | null
  quoteNumber?: string | null
  invoiceNumber?: string | null // shown instead of the quote: the invoice is what was paid
  language?: 'en' | 'zh' | 'zh-CN'
  withChop?: boolean // draw the scanned company chop beside the issued-by block
  chopUrlOverride?: string | null // test/preview: draw chop from this data URI instead of the SiteSetting URL
  voided?: boolean
}): Promise<Uint8Array> {
  const { number, clientName, clientEmail, currency, items, issuedAt, source, quoteNumber, invoiceNumber, paymentMethod } = opts
  const lang: PdfLanguage = opts.language === 'zh' || opts.language === 'zh-CN' ? 'zh' : 'en'
  const totalCents = items.reduce((s, it) => s + it.qty * it.unitPrice, 0)

  const doc = await PDFDocument.create()
  const ctx = await makeCtx(doc)
  const page = doc.addPage([595, 842])
  const M = 54
  const company = await getCompanyPayDetails()

  const lift = await drawLetterhead(doc, page, ctx, L(lang, 'receipt'), company)

  ctx.label(page, L(lang, 'receiptNo'), '', M, 662 + lift, 8.5)
  ctx.draw(page, number, 190, 662 + lift, 10, { bold: true })
  ctx.label(page, L(lang, 'dateOfIssue'), '', M, 642 + lift, 8.5)
  ctx.draw(page, fmtDateByLang(issuedAt, lang), 190, 642 + lift, 9.5)
  if (invoiceNumber || quoteNumber) {
    ctx.label(page, L(lang, invoiceNumber ? 'inRespectOfInvoice' : 'inRespectOf'), '', M, 622 + lift, 8.5)
    ctx.draw(page, (invoiceNumber || quoteNumber)!, 190, 622 + lift, 9.5)
  }

  partyBlock(ctx, page, 594 + lift, L(lang, 'receivedFrom'), clientName, clientEmail ?? null)
  page.drawLine({ start: { x: M, y: 546 + lift }, end: { x: 595 - M, y: 546 + lift }, thickness: LINE_HAIR, color: HAIR })

  // Amount block first — plain bordered box (prints clean in mono)
  let y = 520 + lift
  page.drawRectangle({ x: M, y: y - 74, width: 595 - M * 2, height: 80, borderColor: HAIR_DARK, borderWidth: 1 })
  ctx.label(page, L(lang, 'amountReceived'), '', M + 16, y - 14, 9)
  {
    // Method label top-right of the box, inside padding. Single-language
    // label from COPY — pure Latin when lang=en, CJK when lang=zh; drawn in
    // whichever font the script needs (Helvetica cannot encode CJK).
    const method = methodLabel(lang, paymentMethod, source)
    ctx.draw(page, method, 541 - 16, y - 14, 8.5, { color: MUTED, alignRight: 541 - 16 })
  }
  {
    const s = `${currency.toUpperCase()} ${money(totalCents)}`
    page.drawText(s, { x: M + 16, y: y - 48, size: 19, font: ctx.helvBold, color: INK })
  }
  y -= 100

  // "Being payment of" — the formal receipt wording heads the one itemised
  // list; the currency is stated once, in the amount column header.
  const cur = currency.toUpperCase()
  ctx.label(page, L(lang, 'beingPaymentOf'), '', M, y, 8.5)
  ctx.labelRight(page, `${L(lang, 'amount')} (${cur})`, '', 541, y, 8.5)
  y -= 6
  page.drawLine({ start: { x: M, y }, end: { x: 595 - M, y }, thickness: LINE_STRUCT, color: HAIR_DARK })
  y -= 18
  for (const it of items) {
    const title = descriptionTitle(it.description)
    ctx.wrap(page, title, M + 2, y, 330, 9.5)
    ctx.draw(page, `${it.qty} × ${money(it.unitPrice)}`, 440, y, 9.5, { alignRight: 440, color: MUTED })
    ctx.draw(page, money(it.qty * it.unitPrice), 541, y, 9.5, { alignRight: 541 })
    // Pitch grows with wrapped line count so rows never overlap
    const n = ctx.measureLines(title, 330, 9.5)
    y -= (n - 1) * 14.7 + 17
  }

  // Receipt does not need a signature block, but a formal issued-by line adds authority
  const issued = Math.min(y - 30, 300)
  ctx.label(page, L(lang, 'issuedBy'), '', M, issued, 8.5)
  ctx.draw(page, company.companyName, M, issued - 16, 10, { bold: true })
  ctx.draw(page, L(lang, 'authorisedRep'), M, issued - 30, 8.5, { color: MUTED })

  // Chop version (gov/edu procurement): scanned real chop over the issued-by
  // block's right side. Cosmetic on an already-valid record — never fail.
  const chopUrl = opts.chopUrlOverride ?? company.companyChopUrl
  if (opts.withChop && chopUrl) {
    await drawCompanyChop(doc, page, chopUrl, 300, issued - 15)
  }

  if (opts.voided) {
    const mark = L(lang, 'voidMark')
    const size = 30
    const w = ctx.textWidth(mark, size, true)
    const bx = 541 - w - 28
    const by = 662 + lift - 24
    page.drawRectangle({ x: bx, y: by, width: w + 28, height: size + 14, borderColor: VOID_RED, borderWidth: 2 })
    ctx.draw(page, mark, bx + 14, by + 11, size, { bold: true, color: VOID_RED })
    ctx.draw(page, L(lang, 'voidNote'), 541, by - 14, 8.5, { color: VOID_RED, alignRight: 541 })
  }

  drawFooters(doc, ctx, lang, number, L(lang, 'footerReceipt'))

  // Browser-tab/file title = document number only
  doc.setTitle(number)
  doc.setProducer('EaseCity')
  doc.setCreator('EaseCity Technologies Limited')

  return doc.save()
}
