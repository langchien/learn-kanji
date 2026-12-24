import type { ActionResult } from '@/lib/action-result'
import type { ScopedCompoundItem, ScopedKanjiItem, ScopeFilterParams } from '@/lib/quiz/scope'

export type FlashcardGrade = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY'

export const FLASHCARD_GRADES: readonly FlashcardGrade[] = [
  'AGAIN',
  'HARD',
  'GOOD',
  'EASY',
] as const

export type FlashcardItemType = 'KANJI' | 'COMPOUND'

export type FlashcardDeckMode = 'due' | 'all'

export type FlashcardItemFilter = 'all' | 'kanji' | 'compound'

/** Trạng thái SRS (SM-2) của một thẻ. Các mốc thời gian là ISO string. */
export interface FlashcardSrsState {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  dueAt: string
  lastReviewedAt: string | null
}

/** Trạng thái trước khi chấm, đủ để hoàn tác. `previous = null` nghĩa là thẻ mới. */
export interface FlashcardGradeSnapshot {
  itemType: FlashcardItemType
  /** kanjiId hoặc compoundId (cuid) */
  itemId: string
  previous: FlashcardSrsState | null
}

export type FlashcardItem =
  | {
      key: string
      itemType: 'KANJI'
      kanji: ScopedKanjiItem
      srs?: FlashcardSrsState | null
    }
  | {
      key: string
      itemType: 'COMPOUND'
      compound: ScopedCompoundItem
      srs?: FlashcardSrsState | null
    }

export interface GradeFlashcardInput {
  itemType: FlashcardItemType
  itemId: string
  grade: FlashcardGrade
}

export type LoadFlashcardDeckResult = ActionResult<{ cards: FlashcardItem[] }>

export type GradeFlashcardResult = ActionResult<{
  state: FlashcardSrsState
  snapshot: FlashcardGradeSnapshot
}>

export type UndoFlashcardGradeResult = ActionResult<void>

export interface GetFlashcardDeckParams {
  scope?: ScopeFilterParams
  mode: FlashcardDeckMode
  limit?: number | null
  filter?: FlashcardItemFilter
}

export interface FlashcardStats {
  dueCount: number
  newCount: number
  learnedTotal: number
}
