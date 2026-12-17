'use client'

import { useRef } from 'react'
import { upload } from '@vercel/blob/client'
import { FileUp, X } from 'lucide-react'
import { PO_BLOB_PREFIX, PO_FILE_ACCEPT, PO_FILE_MAX, poFileType, type UploadedFile } from '@/lib/purchase-orders'

/** Error code (translated via t.po.errors) for the first unusable file. */
export function checkPoFiles(files: File[]): string | null {
  for (const f of files) {
    if (!poFileType(f)) return 'FILE_TYPE'
    if (f.size > PO_FILE_MAX) return 'FILE_TOO_LARGE'
  }
  return null
}

/** Browser → Blob directly (no function body limit), via the admin token route. */
export async function uploadPoFiles(files: File[], folder: string): Promise<UploadedFile[] | { error: string }> {
  const out: UploadedFile[] = []
  try {
    for (const f of files) {
      const contentType = poFileType(f)!
      const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-').slice(-80) || 'file'
      const blob = await upload(`${PO_BLOB_PREFIX}${folder}/${safe}`, f, {
        access: 'public',
        handleUploadUrl: '/api/admin/purchase-orders/upload',
        contentType,
        multipart: f.size > 5 * 1024 * 1024,
      })
      out.push({ url: blob.url, name: f.name, contentType, size: f.size })
    }
    return out
  } catch (e) {
    console.error('[po-upload]', e)
    return { error: 'UPLOAD_FAILED' }
  }
}

const sizeText = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/** Multi-file chooser with a removable list of picked files. */
export function PoFilePicker({
  files,
  onChange,
  label,
  hint,
  chooseLabel,
  removeLabel,
  required,
}: {
  files: File[]
  onChange: (files: File[]) => void
  label: string
  hint?: string
  chooseLabel: string
  removeLabel: string
  required?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-1.5">
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
        {label}{required && <span className="text-status-danger"> *</span>}
      </span>
      <input
        ref={ref}
        type="file"
        multiple
        accept={PO_FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          onChange([...files, ...Array.from(e.target.files ?? [])].slice(0, 20))
          e.target.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-text-secondary transition-colors hover:border-signal/50 hover:text-signal"
      >
        <FileUp size={14} aria-hidden /> {chooseLabel}
      </button>
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs text-text-secondary">
              <span className="min-w-0 truncate">{f.name}</span>
              <span className="shrink-0 text-text-muted">{sizeText(f.size)}</span>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                aria-label={`${removeLabel} ${f.name}`}
                className="shrink-0 text-text-muted transition-colors hover:text-status-danger"
              >
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="text-[11px] leading-relaxed text-text-muted">{hint}</p>}
    </div>
  )
}
