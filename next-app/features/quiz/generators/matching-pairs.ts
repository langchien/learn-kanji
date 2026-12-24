import type {
  MatchingPairItem,
  MatchingRightChoice,
  NormalizedQuizQuestion,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizOption,
} from '@/lib/quiz/types'

import { getPrimaryRadical, shuffleArray } from './shared'

export function pickDistinctMatchingItems<T extends { id: string }>(
  pool: readonly T[],
  getLeft: (item: T) => string,
  getRight: (item: T) => string,
  rng: () => number
): T[] {
  const shuffled = shuffleArray(pool, rng)
  const picked: T[] = []
  const seenIds = new Set<string>()
  const seenLefts = new Set<string>()
  const seenRights = new Set<string>()

  for (const item of shuffled) {
    const left = getLeft(item)
    const right = getRight(item)
    if (seenIds.has(item.id) || seenLefts.has(left) || seenRights.has(right)) {
      continue
    }
    seenIds.add(item.id)
    seenLefts.add(left)
    seenRights.add(right)
    picked.push(item)
    if (picked.length === 4) return picked
  }

  if (picked.length < 4) {
    for (const item of shuffled) {
      const left = getLeft(item)
      if (seenIds.has(item.id) || seenLefts.has(left)) {
        continue
      }
      seenIds.add(item.id)
      seenLefts.add(left)
      picked.push(item)
      if (picked.length === 4) return picked
    }
  }

  return picked
}

export function buildMatchingPairsQuestion(
  items:
    | { kind: 'KANJI'; kanjis: readonly QuizKanjiInput[] }
    | { kind: 'COMPOUND'; compounds: readonly QuizCompoundInput[] },
  rng: () => number = Math.random,
  suffix = '0'
): NormalizedQuizQuestion | null {
  let pairs: MatchingPairItem[] = []
  let prompt = ''
  let hint = ''

  if (items.kind === 'KANJI') {
    const picked = pickDistinctMatchingItems(
      items.kanjis,
      (k) => k.character,
      (k) => `${k.hanViet} — ${k.meaningVi}`,
      rng
    )
    if (picked.length < 4) {
      return null
    }

    pairs = picked.map((k) => ({
      pairId: k.id,
      leftLabel: k.character,
      rightLabel: `${k.hanViet} — ${k.meaningVi}`,
      rationale: `「${k.character}」(${k.hanViet} — "${k.meaningVi}"). Chiết tự: ${k.mnemonic}`,
      itemType: 'KANJI',
      targetKanjiId: k.id,
    }))

    const radicalSummaries = Array.from(
      new Set(
        picked
          .map((k) => getPrimaryRadical(k))
          .filter((r): r is NonNullable<typeof r> => r !== null)
          .map((r) => `${r.symbol} (${r.nameVi})`)
      )
    )
    prompt = 'Nối 4 chữ Hán ở cột trái với đúng âm Hán Việt và nghĩa tiếng Việt ở cột phải.'
    hint =
      radicalSummaries.length > 0
        ? `Các bộ thủ chính xuất hiện trong 4 chữ: ${radicalSummaries.join(', ')}.`
        : 'Quan sát bộ thủ cấu tạo của từng chữ Hán để liên hệ âm Hán Việt và nghĩa tương ứng.'
  } else {
    const picked = pickDistinctMatchingItems(
      items.compounds,
      (c) => c.word,
      (c) => `${c.hanViet} — ${c.meaningVi}`,
      rng
    )
    if (picked.length < 4) {
      return null
    }

    pairs = picked.map((c) => {
      const noteText = c.note ? ` Giải thích: ${c.note}` : ''
      return {
        pairId: c.id,
        leftLabel: c.word,
        rightLabel: `${c.hanViet} — ${c.meaningVi}`,
        rationale: `「${c.word}」(${c.hanViet}) có nghĩa là "${c.meaningVi}".${noteText}`,
        itemType: 'COMPOUND',
        targetCompoundId: c.id,
      }
    })

    const linkedRadicals = Array.from(
      new Set(
        picked.flatMap((c) =>
          (c.kanjiLinks ?? [])
            .map((link) => getPrimaryRadical(link.kanji))
            .filter((r): r is NonNullable<typeof r> => r !== null)
            .map((r) => `${r.symbol} (${r.nameVi})`)
        )
      )
    ).slice(0, 5)

    prompt = 'Nối 4 từ ghép ở cột trái với đúng âm Hán Việt và nghĩa tiếng Việt ở cột phải.'
    hint =
      linkedRadicals.length > 0
        ? `Chiết tự gợi nhớ: bộ thủ xuất hiện gồm ${linkedRadicals.join(', ')}. Ghép âm Hán Việt từng chữ để suy ra nghĩa.`
        : 'Tách từng chữ Hán trong từ ghép để liên hệ âm Hán Việt và nghĩa tiếng Việt tương ứng.'
  }

  const leftOrder = shuffleArray(pairs, rng)
  let rightChoices: MatchingRightChoice[] = shuffleArray(
    leftOrder.map((p) => ({ pairId: p.pairId, label: p.rightLabel })),
    rng
  )

  if (
    rightChoices.length === 4 &&
    rightChoices.every((choice, idx) => choice.pairId === leftOrder[idx].pairId)
  ) {
    rightChoices = [rightChoices[1], rightChoices[2], rightChoices[3], rightChoices[0]]
  }

  const questionId = `db-match-${items.kind.toLowerCase()}-${suffix}`
  const compatibleOptions = leftOrder.map((pair, idx) => ({
    id: `${questionId}-opt-${idx}`,
    label: `${pair.leftLabel} → ${pair.rightLabel}`,
    isCorrect: idx === 0,
    rationale: pair.rationale,
  })) as [QuizOption, QuizOption, QuizOption, QuizOption]

  return {
    id: questionId,
    source: 'DB_GENERATED',
    questionType: 'MATCHING_PAIRS',
    prompt,
    hint,
    options: compatibleOptions,
    matchingPairs: leftOrder as [
      MatchingPairItem,
      MatchingPairItem,
      MatchingPairItem,
      MatchingPairItem,
    ],
    matchingRightChoices: rightChoices as [
      MatchingRightChoice,
      MatchingRightChoice,
      MatchingRightChoice,
      MatchingRightChoice,
    ],
  }
}
