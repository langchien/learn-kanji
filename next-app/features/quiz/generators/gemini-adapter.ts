import type {
  AdaptGeminiQuizOptions,
  GeminiQuizSetInput,
  NormalizedQuizQuestion,
  QuizOption,
} from '@/lib/quiz/types'

import { shuffleArray, toFourOptions } from './shared'

interface RawGeminiOption {
  label?: unknown
  isCorrect?: unknown
  rationale?: unknown
}

export function parseGeminiOptions(
  questionId: string,
  rawOptions: unknown,
  rng: () => number,
  shuffleOptions: boolean
): [QuizOption, QuizOption, QuizOption, QuizOption] | null {
  if (!Array.isArray(rawOptions) || rawOptions.length !== 4) {
    return null
  }

  const parsed: QuizOption[] = rawOptions.map((item, idx) => {
    const obj = (item ?? {}) as RawGeminiOption
    return {
      id: `${questionId}-opt-${idx}`,
      label: typeof obj.label === 'string' ? obj.label : String(obj.label ?? ''),
      isCorrect: Boolean(obj.isCorrect),
      rationale:
        typeof obj.rationale === 'string' && obj.rationale.trim().length > 0
          ? obj.rationale.trim()
          : Boolean(obj.isCorrect)
            ? 'Đây là đáp án đúng theo bộ đề đã import.'
            : 'Đây là phương án nhiễu trong bộ đề đã import.',
    }
  })

  if (parsed.filter((o) => o.isCorrect).length !== 1) {
    return null
  }

  return toFourOptions(questionId, parsed, rng, shuffleOptions)
}

export function adaptGeminiQuizSet(
  quizSet: GeminiQuizSetInput,
  options: AdaptGeminiQuizOptions = {}
): NormalizedQuizQuestion[] {
  const rng = options.rng ?? Math.random
  const sortedRows = [...quizSet.questions].sort((a, b) => a.orderIndex - b.orderIndex)
  const orderedRows = options.shuffleQuestions ? shuffleArray(sortedRows, rng) : sortedRows

  const adapted: NormalizedQuizQuestion[] = []

  for (const row of orderedRows) {
    const normalizedOptions = parseGeminiOptions(
      row.id,
      row.options,
      rng,
      Boolean(options.shuffleOptions)
    )
    if (!normalizedOptions) {
      continue
    }

    const isLinked = Boolean(row.targetKanjiId || row.targetCompoundId)
    let unlinkedLabel: string | undefined
    if (!isLinked) {
      if (row.targetKanjiChar) {
        unlinkedLabel = `Chữ「${row.targetKanjiChar}」chưa có trong kho`
      } else if (row.targetCompoundWord) {
        unlinkedLabel = `Từ ghép「${row.targetCompoundWord}」chưa có trong kho`
      } else {
        unlinkedLabel = 'Câu hỏi Gemini chưa liên kết kho chữ'
      }
    }

    adapted.push({
      id: row.id,
      source: 'GEMINI_IMPORTED',
      questionType: 'GEMINI_CUSTOM',
      prompt: row.prompt,
      hint: row.hint?.trim() ? row.hint.trim() : undefined,
      options: normalizedOptions,
      targetKanjiId: row.targetKanjiId ?? undefined,
      targetCompoundId: row.targetCompoundId ?? undefined,
      unlinkedLabel,
    })
  }

  return adapted
}
