import { queryOptions } from '@tanstack/react-query'

import { getKanjiSvgPath } from '@/lib/kanjivg/path'
import { parseKanjiVgSvg, type ParsedKanjiVgSvg } from '@/lib/kanjivg/svg-parser'

export function kanjiVgSvgQueryOptions(character: string) {
  return queryOptions({
    queryKey: ['kanjivg', 'svg', character] as const,
    queryFn: async ({ signal }): Promise<ParsedKanjiVgSvg> => {
      const svgPath = getKanjiSvgPath(character)
      const res = await fetch(svgPath, { signal })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const raw = await res.text()
      const parsed = parseKanjiVgSvg(raw)
      if (!parsed) {
        throw new Error(`Không thể phân tích dữ liệu SVG cho chữ ${character}`)
      }
      return parsed
    },
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    retry: false,
  })
}
