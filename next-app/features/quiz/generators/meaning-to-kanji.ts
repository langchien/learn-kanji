import type { NormalizedQuizQuestion, QuizKanjiInput, QuizOption } from '@/lib/quiz/types'

import { getPrimaryRadical, selectKanjiDistractorChars, toFourOptions } from './shared'

export function buildMeaningToKanjiQuestion(
  target: QuizKanjiInput,
  distractorPool: readonly QuizKanjiInput[],
  kanjiByChar: ReadonlyMap<string, QuizKanjiInput>,
  rng: () => number = Math.random,
  suffix = '0'
): NormalizedQuizQuestion | null {
  const distractorChars = selectKanjiDistractorChars(target, distractorPool, rng)

  if (distractorChars.length < 3) {
    return null
  }

  const primary = getPrimaryRadical(target)
  const hint = primary
    ? primary.symbol === target.character
      ? `Chữ này là bộ thủ chính độc lập mang tên "${primary.nameVi}" (${primary.meaningVi}).`
      : `Bộ thủ chính cấu tạo nên chữ là ${primary.symbol} (${primary.nameVi} — ${primary.meaningVi}).`
    : `Hãy liên hệ âm Hán Việt "${target.hanViet}" với cấu tạo chữ Hán.`

  const questionId = `db-m2k-${target.id}-${suffix}`
  const rawOptions: QuizOption[] = [
    {
      id: '',
      label: target.character,
      isCorrect: true,
      rationale: `Đúng! Chữ「${target.character}」có âm Hán Việt là ${target.hanViet}, nghĩa là "${target.meaningVi}". Chiết tự: ${target.mnemonic}`,
    },
    ...distractorChars.map((ch) => {
      const dbKanji = kanjiByChar.get(ch)
      return {
        id: '',
        label: ch,
        isCorrect: false,
        rationale: dbKanji
          ? `Sai. Chữ「${ch}」là ${dbKanji.hanViet} (${dbKanji.meaningVi}), không phải ${target.hanViet}.`
          : `Sai. Chữ「${ch}」là chữ có mặt chữ gần giống với「${target.character}」(chưa có trong kho dữ liệu).`,
      }
    }),
  ]

  return {
    id: questionId,
    source: 'DB_GENERATED',
    questionType: 'MEANING_TO_KANJI',
    prompt: `Chữ Hán nào mang âm Hán Việt "${target.hanViet}" với nghĩa "${target.meaningVi}"?`,
    hint,
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetKanjiId: target.id,
  }
}
