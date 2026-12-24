import type {
  DbQuizQuestionType,
  QuizCompoundInput,
  QuizEligibility,
  QuizEligibilityInput,
  QuizKanjiInput,
  QuizRadicalCatalogItem,
} from '@/lib/quiz/types'

import { collectRadicalPool, getPrimaryRadical, getValidCompoundLinks } from './shared'

export function buildQuizEligibilityInput(params: {
  scopeKanjis: readonly QuizKanjiInput[]
  scopeCompounds: readonly QuizCompoundInput[]
  allKanjis: readonly QuizKanjiInput[]
  allCompounds: readonly QuizCompoundInput[]
  allRadicals?: readonly QuizRadicalCatalogItem[]
  isMistakeDrill?: boolean
}): QuizEligibilityInput {
  const radicalPool = collectRadicalPool(params.allRadicals, params.allKanjis)
  const distinctBaseRadicals = new Set(radicalPool.map((r) => r.baseRadicalId))

  return {
    scopeKanjiCount: params.scopeKanjis.length,
    scopeCompoundCount: params.scopeCompounds.length,
    totalKanjiCount: params.allKanjis.length,
    totalCompoundCount: params.allCompounds.length,
    isMistakeDrill: params.isMistakeDrill,
    scopeFillBlankCompoundCount: params.scopeCompounds.filter(
      (c) => getValidCompoundLinks(c).length > 0
    ).length,
    scopeIdentifyRadicalKanjiCount: params.scopeKanjis.filter((k) => getPrimaryRadical(k) !== null)
      .length,
    distinctBaseRadicalCount: distinctBaseRadicals.size,
  }
}

export function getQuizEligibility(input: QuizEligibilityInput): QuizEligibility {
  const totalKanjis = input.totalKanjiCount ?? input.scopeKanjiCount
  const totalCompounds = input.totalCompoundCount ?? input.scopeCompoundCount
  const scopeFillBlankCount = input.scopeFillBlankCompoundCount ?? 0
  const scopeIdentifyRadicalCount = input.scopeIdentifyRadicalKanjiCount ?? input.scopeKanjiCount
  const distinctBaseRadicalCount = input.distinctBaseRadicalCount ?? 0

  const canGenerateKanjiTypes = input.isMistakeDrill
    ? input.scopeKanjiCount >= 1 && totalKanjis >= 4
    : input.scopeKanjiCount >= 4

  const canGenerateCompoundType = input.isMistakeDrill
    ? input.scopeCompoundCount >= 1 && totalCompounds >= 4
    : input.scopeCompoundCount >= 4

  const canGenerateFillBlankType =
    (input.isMistakeDrill
      ? scopeFillBlankCount >= 1
      : input.scopeCompoundCount >= 4 && scopeFillBlankCount >= 1) && totalKanjis >= 4

  const canGenerateIdentifyRadicalType =
    (input.isMistakeDrill
      ? scopeIdentifyRadicalCount >= 1
      : input.scopeKanjiCount >= 4 && scopeIdentifyRadicalCount >= 1) &&
    distinctBaseRadicalCount >= 4

  const canGenerateMatchingType = input.scopeKanjiCount >= 4 || input.scopeCompoundCount >= 4

  const availableTypes: DbQuizQuestionType[] = []
  if (canGenerateKanjiTypes) {
    availableTypes.push('KANJI_TO_HANVIET', 'MEANING_TO_KANJI')
  }
  if (canGenerateCompoundType) {
    availableTypes.push('COMPOUND_TO_MEANING')
  }
  if (canGenerateFillBlankType) {
    availableTypes.push('FILL_BLANK_COMPOUND')
  }
  if (canGenerateIdentifyRadicalType) {
    availableTypes.push('IDENTIFY_RADICAL')
  }
  if (canGenerateMatchingType) {
    availableTypes.push('MATCHING_PAIRS')
  }

  return {
    kanjiCount: input.scopeKanjiCount,
    compoundCount: input.scopeCompoundCount,
    canGenerateKanjiTypes,
    canGenerateCompoundType,
    canGenerateFillBlankType,
    canGenerateIdentifyRadicalType,
    canGenerateMatchingType,
    availableTypes,
  }
}
