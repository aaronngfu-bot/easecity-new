'use client'

/**
 * Browser-side helpers for admin image uploads that end up on PDFs
 * (signatures, the company chop).
 */

const MAX_EDGE = 1200

/** Re-encodes an image as PNG with its paper background removed: light
 *  pixels fade to transparent, ink stays opaque, existing transparency is
 *  kept. A scan or phone photo of a signature on white paper then sits on
 *  the PDF's signature line without a white box around it. */
export async function paperToTransparentPng(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Canvas unavailable')
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  const img = g.getImageData(0, 0, canvas.width, canvas.height)
  const px = img.data
  // Luminance above PAPER is background; below INK is full ink; ramp between.
  const PAPER = 235
  const INK = 120
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
    const ink = Math.min(1, Math.max(0, (PAPER - lum) / (PAPER - INK)))
    px[i + 3] = Math.round(px[i + 3] * ink)
  }
  g.putImageData(img, 0, 0)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png'),
  )
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)))
  }
  return btoa(binary)
}

/** Uploads to the admin Blob endpoint (`docs` folder); returns the public URL. */
export async function uploadDocImage(blob: Blob, filename: string): Promise<string> {
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, contentType: blob.type || 'image/png', data: await toBase64(blob), prefix: 'docs' }),
  })
  const d = await res.json()
  if (!res.ok || !d.success) throw new Error(d.error?.message || 'Upload failed')
  return d.data.url as string
}
