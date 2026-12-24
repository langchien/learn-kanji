import type {
  NormalizedQuizQuestion,
  QuizKanjiInput,
  QuizOption,
  QuizRadicalCatalogItem,
} from '@/lib/quiz/types'

import { getPrimaryRadical, shuffleArray, toFourOptions } from './shared'

function formatRadicalOptionLabel(r: {
  symbol: string
  nameVi: string
  meaningVi: string
}): string {
  return `${r.symbol} — Bộ ${r.nameVi} (${r.meaningVi})`
}

export function buildIdentifyRadicalQuestion(
  target: QuizKanjiInput,
  allRadicals: readonly QuizRadicalCatalogItem[],
  rng: () => number = Math.random,
  suffix = '0'
): NormalizedQuizQuestion | null {
  const primary = getPrimaryRadical(target)
  if (!primary) {
    return null
  }

  const usedBaseRadicalIds = new Set<string>([primary.baseRadicalId])
  const distractors: QuizRadicalCatalogItem[] = []

  for (const candidate of shuffleArray(allRadicals, rng)) {
    if (usedBaseRadicalIds.has(candidate.baseRadicalId)) {
      continue
    }
    usedBaseRadicalIds.add(candidate.baseRadicalId)
    distractors.push(candidate)
    if (distractors.length === 3) break
  }

  if (distractors.length < 3) {
    return null
  }

  const questionId = `db-rad-${target.id}-${suffix}`
  const rawOptions: QuizOption[] = [
    {
      id: '',
      label: formatRadicalOptionLabel(primary),
      isCorrect: true,
      rationale: `Đúng! Bộ ${primary.nameVi} (${primary.symbol} — ${primary.meaningVi}) là bộ thủ chính cấu thành nên chữ「${target.character}」(${target.hanViet}). Chiết tự: ${target.mnemonic}`,
    },
    ...distractors.map((d) => ({
      id: '',
      label: formatRadicalOptionLabel(d),
      isCorrect: false,
      rationale: `Sai. Bộ ${d.nameVi} (${d.symbol} — ${d.meaningVi}) không phải là bộ thủ chính của chữ「${target.character}」.`,
    })),
  ]

  return {
    id: questionId,
    source: 'DB_GENERATED',
    questionType: 'IDENTIFY_RADICAL',
    prompt: `Bộ thủ chính cấu thành nên chữ Hán「${target.character}」là bộ nào?`,
    hint: `Chữ「${target.character}」(${target.hanViet} — "${target.meaningVi}"). Chiết tự: ${target.mnemonic}`,
    options: toFourOptions(questionId, rawOptions, rng, true),
    targetKanjiId: target.id,
  }
}
