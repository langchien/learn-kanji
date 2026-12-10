import type { LearnKanjiDetail, LearnRadicalGroup } from './types'

export interface BaseRadicalQueryInput {
  id: string
  symbol: string
  nameVi: string
  meaningVi: string
  kanjis: { kanjiId: string }[]
  variants: {
    id: string
    symbol: string
    nameVi: string
    meaningVi: string
    kanjis: { kanjiId: string }[]
  }[]
}

/**
 * Build a deduplicated radical group for a base radical (`variantOfId: null`)
 * combining direct kanji links and all variant kanji links.
 */
export function buildRadicalGroup(
  baseRadical: BaseRadicalQueryInput,
  kanjisById: Record<string, Pick<LearnKanjiDetail, 'id' | 'isLearned'>>
): LearnRadicalGroup {
  const uniqueKanjiIds = new Set<string>()

  for (const link of baseRadical.kanjis) {
    if (kanjisById[link.kanjiId]) {
      uniqueKanjiIds.add(link.kanjiId)
    }
  }

  for (const variant of baseRadical.variants) {
    for (const link of variant.kanjis) {
      if (kanjisById[link.kanjiId]) {
        uniqueKanjiIds.add(link.kanjiId)
      }
    }
  }

  const kanjiIds = Array.from(uniqueKanjiIds)
  let learnedCount = 0
  for (const kanjiId of kanjiIds) {
    if (kanjisById[kanjiId]?.isLearned) {
      learnedCount += 1
    }
  }

  return {
    id: baseRadical.id,
    symbol: baseRadical.symbol,
    nameVi: baseRadical.nameVi,
    meaningVi: baseRadical.meaningVi,
    variants: baseRadical.variants.map((v) => ({
      id: v.id,
      symbol: v.symbol,
      nameVi: v.nameVi,
      meaningVi: v.meaningVi,
    })),
    kanjiIds,
    learnedCount,
    totalCount: kanjiIds.length,
  }
}
