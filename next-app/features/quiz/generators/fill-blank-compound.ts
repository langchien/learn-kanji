import type {
  NormalizedQuizQuestion,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizOption,
} from '@/lib/quiz/types'

import {
  getPrimaryRadical,
  getValidCompoundLinks,
  maskHanVietInMnemonic,
  selectKanjiDistractorChars,
  toFourOptions,
} from './shared'

export function buildFillBlankCompoundQuestion(
  target: QuizCompoundInput,
  distractorKanjiPool: readonly QuizKanjiInput[],
  kanjiByChar: ReadonlyMap<string, QuizKanjiInput>,
  rng: () => number = Math.random,
  suffix = '0'
): NormalizedQuizQuestion | null {
  const validLinks = getValidCompoundLinks(target)
  if (validLinks.length === 0) {
    return null
  }

  const chosenLink = validLinks[Math.floor(rng() * validLinks.length)]
  const missingKanji = chosenLink.kanji
  const distractorChars = selectKanjiDistractorChars(missingKanji, distractorKanjiPool, rng)

  if (distractorChars.length < 3) {
    return null
  }

  const wordChars = Array.from(target.word)
  const maskedWord = wordChars
    .map((ch, idx) => (idx === chosenLink.position ? ' [ ? ] ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()

  const primary = getPrimaryRadical(missingKanji)
  const radicalClue = primary
    ? primary.symbol === missingKanji.character
      ? `Chữ cần điền là bộ thủ chính độc lập mang tên "${primary.nameVi}" (${primary.meaningVi}).`
      : `Bộ thủ chính của chữ cần điền là ${primary.symbol} (${primary.nameVi} — ${primary.meaningVi}).`
    : ''
  const maskedHanViet = maskHanVietInMnemonic(target.hanViet, missingKanji.hanViet)
  const noteClue =
    target.note && !target.note.includes(missingKanji.character)
      ? `Gợi ý nghĩa: ${target.note}`
      : ''

  const hintParts = [
    radicalClue,
    maskedHanViet ? `Âm Hán Việt từ ghép: "${maskedHanViet}".` : '',
    noteClue,
  ].filter(Boolean)

  const questionId = `db-fbc-${target.id}-${chosenLink.position}-${suffix}`
  const noteText = target.note ? ` Giải thích: ${target.note}` : ''

  const rawOptions: QuizOption[] = [
    {
      id: '',
      label: missingKanji.character,
      isCorrect: true,
      rationale: `Đúng! Chữ「${missingKanji.character}」(${missingKanji.hanViet}) hoàn thành từ ghép「${target.word}」(${target.hanViet} — "${target.meaningVi}").${noteText}`,
    },
    ...distractorChars.map((ch) => {
      const dbKanji = kanjiByChar.get(ch)
      return {
        id: '',
        label: ch,
        isCorrect: false,
        rationale: dbKanji
          ? `Sai. Chữ「${ch}」(${dbKanji.hanViet} — "${dbKanji.meaningVi}") không tạo thành từ ghép「${target.word}」.`
          : `Sai. Chữ「${ch}」là chữ dễ nhìn nhầm với「${missingKanji.character}」(chưa có trong kho dữ liệu).`,
      }
    }),
  ]

  return {
    id: questionId,
    source: 'DB_GENERATED',
    questionType: 'FILL_BLANK_COMPOUND',
    prompt: `Điền chữ Hán còn thiếu vào từ ghép: "${target.meaningVi}" = ${maskedWord}`,
    hint: hintParts.join(' '),
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetCompoundId: target.id,
  }
}
