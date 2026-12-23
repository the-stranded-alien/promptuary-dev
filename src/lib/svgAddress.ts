/** An SVG as an address for CSS. Shorter than Base64. */
export const svgAddress = (svg: string) => `data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[\r\n%#{}<>]/g, (c) => encodeURIComponent(c)).replace(/\s+/g, ' ')}`
