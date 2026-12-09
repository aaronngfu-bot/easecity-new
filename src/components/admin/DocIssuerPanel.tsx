'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { Download, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react'
import { updateQuoteIssuer } from '@/actions/quotes'
import { updateInvoiceIssuer } from '@/actions/invoices'
import { paperToTransparentPng, uploadDocImage } from '@/lib/client-image-upload'

/**
 * Online PDF editor for OUR side of a quote or invoice: signatory name /
 * email / title, a signature image, and whether the issued PDF carries the
 * company chop. Saving re-renders the live preview; the client link and the
 * emailed PDF use whatever is saved here.
 */
export function DocIssuerPanel({
  kind,
  docId,
  initial,
  defaults,
  chopUrl,
  defaultLang,
}: {
  kind: 'quote' | 'invoice'
  docId: string
  initial: { name: string | null; email: string | null; title: string | null; signatureUrl: string | null; chop: boolean }
  defaults: { name: string | null; email: string | null; title: string | null }
  chopUrl: string | null
  defaultLang: 'en' | 'zh'
}) {
  const [name, setName] = useState(initial.name ?? defaults.name ?? '')
  const [email, setEmail] = useState(initial.email ?? defaults.email ?? '')
  const [title, setTitle] = useState(initial.title ?? defaults.title ?? '')
  const [signatureUrl, setSignatureUrl] = useState(initial.signatureUrl)
  const [chop, setChop] = useState(initial.chop && !!chopUrl)
  const [lang, setLang] = useState(defaultLang)
  const [version, setVersion] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)

  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setDirty(true)
  }

  const onSignatureFile = async (file: File) => {
    setUploading(true)
    setMessage(null)
    try {
      const png = await paperToTransparentPng(file)
      setSignatureUrl(await uploadDocImage(png, `signature-${kind}-${docId}.png`))
      setDirty(true)
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Upload failed' })
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const save = () =>
    startTransition(async () => {
      setMessage(null)
      try {
        const save = kind === 'quote' ? updateQuoteIssuer : updateInvoiceIssuer
        await save(docId, { name, email, title, signatureUrl, chop })
        setDirty(false)
        setVersion((v) => v + 1)
        setMessage({ ok: true, text: 'Saved — preview, client link and emailed PDF now use this. 已儲存' })
      } catch (e) {
        setMessage({ ok: false, text: e instanceof Error ? e.message : 'Save failed' })
      }
    })

  const pdfUrl = (extra = '') => `/api/${kind}/${docId}/pdf?lang=${lang}${extra}`
  const inputCls =
    'w-full rounded-lg border border-border bg-bg-void px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-signal/50 focus:outline-none'
  const labelCls = 'font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted'

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <div>
          <p className="text-sm font-medium text-text-primary">Our signatory 我方簽發</p>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            Printed under “For and on behalf of”. Blank fields use the sales contact in settings.
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className={labelCls}>Name 姓名</span>
          <input value={name} onChange={(e) => edit(setName)(e.target.value)} className={inputCls} placeholder="Frankie Lam" />
        </label>
        <label className="block space-y-1.5">
          <span className={labelCls}>Email 電郵 · client replies to the {kind} email go here</span>
          <input value={email} onChange={(e) => edit(setEmail)(e.target.value)} type="email" className={inputCls} placeholder="name@easecity.hk" />
        </label>
        <label className="block space-y-1.5">
          <span className={labelCls}>Title 職稱</span>
          <input value={title} onChange={(e) => edit(setTitle)(e.target.value)} className={inputCls} placeholder="Director 董事" />
        </label>

        <div className="space-y-2">
          <span className={labelCls}>Signature image 簽名圖片</span>
          <div className="flex items-center gap-3">
            <div className="flex h-16 w-40 shrink-0 items-center justify-center rounded-md border border-dashed border-border bg-white">
              {signatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signatureUrl} alt="Signature" className="max-h-14 max-w-[9.5rem] object-contain" />
              ) : (
                <span className="text-xs text-neutral-400">none</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onSignatureFile(f)
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-primary transition-colors hover:border-signal disabled:opacity-60"
              >
                {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                {uploading ? 'Uploading…' : signatureUrl ? 'Replace' : 'Upload'}
              </button>
              {signatureUrl && (
                <button
                  type="button"
                  onClick={() => edit(setSignatureUrl)(null)}
                  className="inline-flex items-center gap-1.5 text-xs text-text-muted transition-colors hover:text-status-danger"
                >
                  <Trash2 size={12} /> Remove
                </button>
              )}
            </div>
          </div>
          <p className="text-xs leading-relaxed text-text-muted">
            Sign on white paper and take a photo or scan — the paper background is removed automatically. With a signature, our date is filled in.
          </p>
        </div>

        <label className={`flex items-start gap-3 rounded-lg border border-border p-3 ${chopUrl ? 'cursor-pointer' : 'opacity-60'}`}>
          <input
            type="checkbox"
            checked={chop}
            disabled={!chopUrl}
            onChange={(e) => edit(setChop)(e.target.checked)}
            className="mt-0.5 accent-[var(--signal)]"
          />
          <span className="flex-1">
            <span className="block text-sm text-text-primary">Stamp company chop 加蓋公司印章</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-text-muted">
              {chopUrl ? (
                'Applies to the client link and the emailed PDF.'
              ) : (
                <>
                  No chop uploaded yet — add it in <Link href="/admin/settings" className="text-signal hover:underline">Settings</Link>.
                </>
              )}
            </span>
          </span>
          {chopUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={chopUrl} alt="Company chop" className="h-12 w-12 shrink-0 rounded bg-white object-contain p-0.5" />
          )}
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={save}
            disabled={pending || uploading}
            className="rounded-lg bg-signal px-5 py-2.5 text-sm font-semibold text-bg-base transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-40"
          >
            {pending ? 'Saving…' : 'Save & update PDF'}
          </button>
          {dirty && <span className="text-xs text-status-warning">Unsaved — preview shows the last save</span>}
        </div>
        {message && (
          <p className={`text-sm ${message.ok ? 'text-status-success' : 'text-status-danger'}`} role={message.ok ? 'status' : 'alert'}>
            {message.text}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-border p-0.5 text-xs">
            {(['en', 'zh'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-md px-3 py-1 transition-colors ${lang === l ? 'bg-signal/15 text-signal' : 'text-text-muted hover:text-text-primary'}`}
              >
                {l === 'en' ? 'English' : '繁中'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button type="button" onClick={() => setVersion((v) => v + 1)} className="inline-flex items-center gap-1 text-text-muted hover:text-signal">
              <RefreshCw size={12} /> Refresh
            </button>
            <a href={pdfUrl('&download=1')} className="inline-flex items-center gap-1 text-signal hover:underline">
              <Download size={12} /> Download as issued
            </a>
            {chopUrl && (
              <a href={pdfUrl(`&download=1&chop=${chop ? '0' : '1'}`)} className="text-text-muted hover:text-signal">
                {chop ? 'without chop' : 'with chop'}
              </a>
            )}
          </div>
        </div>
        <iframe
          key={`${lang}-${version}`}
          src={`${pdfUrl()}&v=${version}#view=FitH`}
          title={`${kind === 'quote' ? 'Quotation' : 'Invoice'} PDF preview`}
          className="aspect-[595/842] w-full rounded-lg border border-border bg-white"
        />
      </div>
    </div>
  )
}
