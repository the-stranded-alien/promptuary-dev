/** What a picture really is, from its first bytes. */
export function imageKind(b: Uint8Array): string | null {
  const s = String.fromCharCode(...b.subarray(0, 300))
  if (s.startsWith('\x89PNG')) return 'image/png'
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
  if (s.startsWith('GIF8')) return 'image/gif'
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'image/webp'
  if (/^....ftypavi[fs]/s.test(s)) return 'image/avif'
  if (s.startsWith('BM')) return 'image/bmp'
  if (s.startsWith('\0\0\x01\0')) return 'image/x-icon'
  return /^(ï»¿)?\s*(<\?xml[^>]*>\s*)?(<!--.*?-->\s*|<!DOCTYPE[^>]*>\s*)*<svg[\s>]/s.test(s) ? 'image/svg+xml' : null
}
