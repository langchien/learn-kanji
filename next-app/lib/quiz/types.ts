export type QuizSource = "DB_GENERATED" | "GEMINI_IMPORTED"

export type DbQuizQuestionType =
  | "KANJI_TO_HANVIET"
  | "MEANING_TO_KANJI"
  | "COMPOUND_TO_MEANING"
  | "FILL_BLANK_COMPOUND"
  | "IDENTIFY_RADICAL"
  | "MATCHING_PAIRS"

export type QuizQuestionType = DbQuizQuestionType | "GEMINI_CUSTOM"

export interface QuizOption {
  id: string
  label: string
  isCorrect: boolean
  rationale: string
}

export interface MatchingPairItem {
  pairId: string
  leftLabel: string
  rightLabel: string
  rationale: string
  itemType: "KANJI" | "COMPOUND"
  targetKanjiId?: string
  targetCompoundId?: string
}

export interface MatchingRightChoice {
  pairId: string
  label: string
}

export interface NormalizedQuizQuestion {
  id: string
  source: QuizSource
  questionType: QuizQuestionType
  prompt: string
  hint?: string
  options: [QuizOption, QuizOption, QuizOption, QuizOption]
  matchingPairs?: [
    MatchingPairItem,
    MatchingPairItem,
    MatchingPairItem,
    MatchingPairItem,
  ]
  matchingRightChoices?: [
    MatchingRightChoice,
    MatchingRightChoice,
    MatchingRightChoice,
    MatchingRightChoice,
  ]
  targetKanjiId?: string
  targetCompoundId?: string
  unlinkedLabel?: string
}

export interface QuizRadicalCatalogItem {
  id: string
  symbol: string
  nameVi: string
  meaningVi: string
  baseRadicalId: string
}

export interface QuizKanjiRadicalInput {
  radicalId: string
  symbol: string
  nameVi: string
  meaningVi: string
  isPrimary: boolean
  baseRadicalId: string
}

export interface QuizKanjiInput {
  id: string
  character: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  similarKanjis: string[]
  lessonIds: string[]
  radicals: QuizKanjiRadicalInput[]
}

export interface QuizCompoundKanjiLink {
  position: number
  kanji: QuizKanjiInput
}

export interface QuizCompoundInput {
  id: string
  word: string
  hanViet: string
  meaningVi: string
  note: string | null
  kanjiLinks?: QuizCompoundKanjiLink[]
}

export interface QuizEligibilityInput {
  scopeKanjiCount: number
  scopeCompoundCount: number
  totalKanjiCount?: number
  totalCompoundCount?: number
  isMistakeDrill?: boolean
  scopeFillBlankCompoundCount?: number
  scopeIdentifyRadicalKanjiCount?: number
  distinctBaseRadicalCount?: number
}

export interface QuizEligibility {
  kanjiCount: number
  compoundCount: number
  canGenerateKanjiTypes: boolean
  canGenerateCompoundType: boolean
  canGenerateFillBlankType: boolean
  canGenerateIdentifyRadicalType: boolean
  canGenerateMatchingType: boolean
  availableTypes: DbQuizQuestionType[]
}

export interface GenerateQuizParams {
  targetKanjis: QuizKanjiInput[]
  targetCompounds: QuizCompoundInput[]
  distractorKanjis?: QuizKanjiInput[]
  distractorCompounds?: QuizCompoundInput[]
  allRadicals?: QuizRadicalCatalogItem[]
  enabledTypes: DbQuizQuestionType[]
  count: number
  idPrefix?: string
  rng?: () => number
}

export interface GeminiQuizQuestionRow {
  id: string
  orderIndex: number
  prompt: string
  hint: string | null
  options: unknown
  targetKanjiChar: string | null
  targetCompoundWord: string | null
  targetKanjiId: string | null
  targetCompoundId: string | null
}

export interface GeminiQuizSetInput {
  id: string
  title: string
  questions: GeminiQuizQuestionRow[]
}

export interface AdaptGeminiQuizOptions {
  shuffleQuestions?: boolean
  shuffleOptions?: boolean
  rng?: () => number
}
