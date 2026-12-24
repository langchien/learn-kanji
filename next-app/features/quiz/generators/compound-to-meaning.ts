import type { NormalizedQuizQuestion, QuizCompoundInput, QuizOption } from '@/lib/quiz/types'

import { shuffleArray, toFourOptions } from './shared'

export function buildCompoundToMeaningQuestion(
  target: QuizCompoundInput,
  distractorPool: readonly QuizCompoundInput[],
  rng: () => number = Math.random,
  suffix = '0'
): NormalizedQuizQuestion | null {
  const candidates = shuffleArray(
    distractorPool.filter((c) => c.id !== target.id && c.word !== target.word),
    rng
  )

  const picked: QuizCompoundInput[] = []
  const seenMeanings = new Set<string>([target.meaningVi])

  for (const candidate of candidates) {
    if (!seenMeanings.has(candidate.meaningVi)) {
      picked.push(candidate)
      seenMeanings.add(candidate.meaningVi)
    }
    if (picked.length === 3) break
  }

  if (picked.length < 3) {
    for (const candidate of candidates) {
      if (!picked.some((item) => item.id === candidate.id)) {
        picked.push(candidate)
      }
      if (picked.length === 3) break
    }
  }

  if (picked.length < 3) {
    return null
  }

  const questionId = `db-c2m-${target.id}-${suffix}`
  const noteText = target.note ? ` Giải thích: ${target.note}` : ''

  const rawOptions: QuizOption[] = [
    {
      id: '',
      label: target.meaningVi,
      isCorrect: true,
      rationale: `Đúng!「${target.word}」(${target.hanViet}) có nghĩa là "${target.meaningVi}".${noteText}`,
    },
    ...picked.map((d) => ({
      id: '',
      label: d.meaningVi,
      isCorrect: false,
      rationale: `Sai. "${d.meaningVi}" là nghĩa của từ ghép「${d.word}」(${d.hanViet}).`,
    })),
  ]

  return {
    id: questionId,
    source: 'DB_GENERATED',
    questionType: 'COMPOUND_TO_MEANING',
    prompt: `Từ ghép「${target.word}」có nghĩa tiếng Việt là gì?`,
    hint: `Âm Hán Việt của từ ghép: "${target.hanViet}".`,
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetCompoundId: target.id,
  }
}
