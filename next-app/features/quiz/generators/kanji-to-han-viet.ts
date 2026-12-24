import type { NormalizedQuizQuestion, QuizKanjiInput, QuizOption } from '@/lib/quiz/types'

import { getPrimaryRadical, maskHanVietInMnemonic, shuffleArray, toFourOptions } from './shared'

export function buildKanjiToHanVietQuestion(
  target: QuizKanjiInput,
  distractorPool: readonly QuizKanjiInput[],
  rng: () => number = Math.random,
  suffix = '0'
): NormalizedQuizQuestion | null {
  const targetLabel = `${target.hanViet} — ${target.meaningVi}`
  const candidates = shuffleArray(
    distractorPool.filter((k) => k.id !== target.id && k.character !== target.character),
    rng
  )

  const picked: QuizKanjiInput[] = []
  const seenLabels = new Set<string>([targetLabel])

  for (const candidate of candidates) {
    const label = `${candidate.hanViet} — ${candidate.meaningVi}`
    if (!seenLabels.has(label)) {
      picked.push(candidate)
      seenLabels.add(label)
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

  const primary = getPrimaryRadical(target)
  const maskedMnemonic = maskHanVietInMnemonic(target.mnemonic, target.hanViet)
  const radicalClue = primary
    ? primary.symbol === target.character
      ? `Bộ thủ chính: ${primary.nameVi} (${primary.meaningVi}).`
      : `Bộ thủ chính: ${primary.symbol} (${primary.nameVi} — ${primary.meaningVi}).`
    : ''
  const hintParts = [radicalClue, maskedMnemonic ? `Chiết tự: ${maskedMnemonic}` : ''].filter(
    Boolean
  )

  const questionId = `db-k2hv-${target.id}-${suffix}`
  const rawOptions: QuizOption[] = [
    {
      id: '',
      label: targetLabel,
      isCorrect: true,
      rationale: `Đúng! Chữ「${target.character}」có âm Hán Việt là ${target.hanViet}, nghĩa là "${target.meaningVi}". Chiết tự: ${target.mnemonic}`,
    },
    ...picked.map((d) => ({
      id: '',
      label: `${d.hanViet} — ${d.meaningVi}`,
      isCorrect: false,
      rationale: `Sai. "${d.hanViet} — ${d.meaningVi}" là của chữ「${d.character}」, không phải chữ「${target.character}」.`,
    })),
  ]

  return {
    id: questionId,
    source: 'DB_GENERATED',
    questionType: 'KANJI_TO_HANVIET',
    prompt: `Chữ Hán「${target.character}」có âm Hán Việt và nghĩa là gì?`,
    hint: hintParts.join(' '),
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetKanjiId: target.id,
  }
}
