/**
 * Convert a single Unicode Kanji character into its lowercase KanjiVG hex code point
 * padded to at least 5 hexadecimal digits (e.g. "電" -> "096fb").
 */
export function getKanjiCodePointHex(char: string): string {
  const normalized = char.trim()
  const codePoints = Array.from(normalized)

  if (codePoints.length !== 1) {
    throw new Error(`Expected exactly 1 Unicode code point, received ${JSON.stringify(char)}`)
  }

  const codePoint = codePoints[0].codePointAt(0)
  if (codePoint === undefined) {
    throw new Error(`Unable to determine code point for ${JSON.stringify(char)}`)
  }

  return codePoint.toString(16).toLowerCase().padStart(5, '0')
}

/**
 * Return the local public SVG path for a single Kanji character
 * (e.g. "電" -> "/kanjivg/096fb.svg").
 */
export function getKanjiSvgPath(char: string): string {
  return `/kanjivg/${getKanjiCodePointHex(char)}.svg`
}
