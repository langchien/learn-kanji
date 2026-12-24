import type {
  QuizCompoundInput,
  QuizCompoundKanjiLink,
  QuizKanjiInput,
  QuizKanjiRadicalInput,
  QuizOption,
  QuizRadicalCatalogItem,
} from '@/lib/quiz/types'

export function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function maskHanVietInMnemonic(mnemonic: string, hanViet: string): string {
  const trimmedMnemonic = mnemonic.trim()
  const trimmedHanViet = hanViet.trim()
  if (!trimmedMnemonic || !trimmedHanViet) {
    return trimmedMnemonic
  }

  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegex(trimmedHanViet)}(?![\\p{L}\\p{N}])`,
    'giu'
  )
  return trimmedMnemonic.replace(pattern, '[ ? ]')
}

export function getPrimaryRadical(kanji: QuizKanjiInput): QuizKanjiRadicalInput | null {
  return kanji.radicals.find((r) => r.isPrimary) ?? kanji.radicals[0] ?? null
}

export function collectRadicalPool(
  allRadicals: readonly QuizRadicalCatalogItem[] | undefined,
  kanjis: readonly QuizKanjiInput[]
): QuizRadicalCatalogItem[] {
  const byId = new Map<string, QuizRadicalCatalogItem>()
  for (const rad of allRadicals ?? []) {
    byId.set(rad.id, rad)
  }
  for (const kanji of kanjis) {
    for (const kr of kanji.radicals) {
      if (!byId.has(kr.radicalId)) {
        byId.set(kr.radicalId, {
          id: kr.radicalId,
          symbol: kr.symbol,
          nameVi: kr.nameVi,
          meaningVi: kr.meaningVi,
          baseRadicalId: kr.baseRadicalId,
        })
      }
    }
  }
  return Array.from(byId.values())
}

export function getValidCompoundLinks(compound: QuizCompoundInput): QuizCompoundKanjiLink[] {
  const links = compound.kanjiLinks ?? []
  if (links.length === 0) return []
  const wordChars = Array.from(compound.word)
  return links.filter(
    (link) =>
      link.position >= 0 &&
      link.position < wordChars.length &&
      wordChars[link.position] === link.kanji.character
  )
}

export function selectKanjiDistractorChars(
  target: QuizKanjiInput,
  distractorPool: readonly QuizKanjiInput[],
  rng: () => number
): string[] {
  const usedChars = new Set<string>([target.character])
  const distractorChars: string[] = []

  const addCandidateChar = (char: string) => {
    const trimmed = char.trim()
    if (!trimmed || usedChars.has(trimmed) || distractorChars.length >= 3) {
      return
    }
    usedChars.add(trimmed)
    distractorChars.push(trimmed)
  }

  // Priority 1: similarKanjis (allowed even if NOT in DB)
  for (const simChar of shuffleArray(target.similarKanjis, rng)) {
    addCandidateChar(simChar)
  }

  // Priority 2: same radical group (including variants via baseRadicalId)
  if (distractorChars.length < 3) {
    const targetBaseRadicalIds = new Set(target.radicals.map((r) => r.baseRadicalId))
    const sameRadicalPool = shuffleArray(
      distractorPool.filter(
        (k) =>
          !usedChars.has(k.character) &&
          k.radicals.some((r) => targetBaseRadicalIds.has(r.baseRadicalId))
      ),
      rng
    )
    for (const k of sameRadicalPool) {
      addCandidateChar(k.character)
    }
  }

  // Priority 3: same lesson
  if (distractorChars.length < 3) {
    const targetLessonIds = new Set(target.lessonIds)
    const sameLessonPool = shuffleArray(
      distractorPool.filter(
        (k) =>
          !usedChars.has(k.character) &&
          k.lessonIds.some((lessonId) => targetLessonIds.has(lessonId))
      ),
      rng
    )
    for (const k of sameLessonPool) {
      addCandidateChar(k.character)
    }
  }

  // Priority 4: any DB kanji
  if (distractorChars.length < 3) {
    const fallbackPool = shuffleArray(
      distractorPool.filter((k) => !usedChars.has(k.character)),
      rng
    )
    for (const k of fallbackPool) {
      addCandidateChar(k.character)
    }
  }

  return distractorChars
}

export function toFourOptions(
  questionId: string,
  items: QuizOption[],
  rng: () => number,
  shouldShuffle = true
): [QuizOption, QuizOption, QuizOption, QuizOption] {
  const ordered = shouldShuffle ? shuffleArray(items, rng) : [...items]
  const finalized = ordered.slice(0, 4).map((opt, index) => ({
    ...opt,
    id: `${questionId}-opt-${index}`,
  }))

  return finalized as [QuizOption, QuizOption, QuizOption, QuizOption]
}
