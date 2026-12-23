/** The old .ico format, holding a PNG for each size. */
export function makeIco(images: { size: number; png: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const head = 6 + images.length * 16, out = new Uint8Array(head + images.reduce((n, i) => n + i.png.length, 0)), v = new DataView(out.buffer)
  v.setUint16(2, 1, true); v.setUint16(4, images.length, true)
  let at = head
  images.forEach(({ size, png }, i) => {
    const e = 6 + i * 16
    out[e] = out[e + 1] = size % 256
    v.setUint16(e + 4, 1, true); v.setUint16(e + 6, 32, true); v.setUint32(e + 8, png.length, true); v.setUint32(e + 12, at, true)
    out.set(png, at); at += png.length
  })
  return out
}
export const faviconHtml = (theme: string) => `<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="${theme}">\n`
export const webManifest = (name: string, theme: string) => `${JSON.stringify({ name, icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })), theme_color: theme, background_color: '#FFFFFF', display: 'standalone' }, null, 2)}\n`
