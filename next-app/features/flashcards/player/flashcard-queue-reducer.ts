import { previewIntervals, scheduleNext } from '@/lib/flashcard/srs'
import type {
  FlashcardGrade,
  FlashcardGradeSnapshot,
  FlashcardItem,
} from '@/lib/flashcard/types'

export const GRADE_ORDER: readonly FlashcardGrade[] = ['AGAIN', 'HARD', 'GOOD', 'EASY'] as const

export const GRADE_META: Record<
  FlashcardGrade,
  {
    label: string
    shortcut: string
    summaryHint: string
    buttonClassName: string
    summaryBoxClassName: string
    summaryValueClassName: string
  }
> = {
  AGAIN: {
    label: 'Quên',
    shortcut: '1',
    summaryHint: 'Ôn lại trong phiên & ghi Sổ từ sai',
    buttonClassName:
      'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/50 focus-visible:ring-destructive/25',
    summaryBoxClassName: 'border-destructive/30 bg-destructive/10',
    summaryValueClassName: 'text-destructive',
  },
  HARD: {
    label: 'Khó',
    shortcut: '2',
    summaryHint: 'Nhớ chậm, rút ngắn nhịp ôn',
    buttonClassName:
      'border-warning/35 bg-warning-subtle text-warning-foreground hover:bg-warning/20',
    summaryBoxClassName: 'border-warning/30 bg-warning-subtle',
    summaryValueClassName: 'text-warning-foreground',
  },
  GOOD: {
    label: 'Được',
    shortcut: '3',
    summaryHint: 'Nhớ đúng theo lịch SM-2',
    buttonClassName:
      'border-success/35 bg-success-subtle text-success-foreground hover:bg-success/20',
    summaryBoxClassName: 'border-success/30 bg-success-subtle',
    summaryValueClassName: 'text-success-foreground',
  },
  EASY: {
    label: 'Dễ',
    shortcut: '4',
    summaryHint: 'Nhớ tức thì, giãn xa lịch ôn',
    buttonClassName: 'border-info/35 bg-info-subtle text-info-foreground hover:bg-info/20',
    summaryBoxClassName: 'border-info/30 bg-info-subtle',
    summaryValueClassName: 'text-info-foreground',
  },
}

export interface QueueSlot {
  slotId: number
  card: FlashcardItem
  isRequeued: boolean
}

export interface GradedHistoryEntry {
  historyId: number
  slotIndex: number
  cardBefore: FlashcardItem
  cardAfter: FlashcardItem
  grade: FlashcardGrade
  intervalLabel: string
  requeuedSlotId: number | null
  optimisticSnapshot: FlashcardGradeSnapshot
}

export type SessionGradeStats = Record<FlashcardGrade, number>

export interface FlashcardRequeuePolicy {
  onAgain: 'requeue' | 'none'
  initialHardBehavior?: 'requeue' | 'none'
}

export interface FlashcardQueueState {
  queue: QueueSlot[]
  isRetryRound: boolean
  currentIndex: number
  isFlipped: boolean
  history: GradedHistoryEntry[]
  historyViewIndex: number | null
  isHistoryFlipped: boolean
  isFinished: boolean
  requeueAgain: boolean
  requeueHardEnabled: boolean
  announcement: string
  nextSlotId: number
  nextHistoryId: number
}

export type FlashcardQueueAction =
  | { type: 'RESET_DECK'; cards: FlashcardItem[]; policy?: FlashcardRequeuePolicy }
  | { type: 'FLIP' }
  | { type: 'GRADE'; grade: FlashcardGrade; now: Date }
  | { type: 'UNDO' }
  | { type: 'PREV_HISTORY' }
  | { type: 'NEXT_HISTORY' }
  | { type: 'EXIT_HISTORY' }
  | { type: 'RETRY_FORGOTTEN' }
  | { type: 'SET_REQUEUE_HARD'; enabled: boolean }

export function buildInitialQueue(cards: FlashcardItem[]): QueueSlot[] {
  return cards.map((card, index) => ({
    slotId: index + 1,
    card,
    isRequeued: false,
  }))
}

export function getCardItemId(card: FlashcardItem): string {
  return card.itemType === 'KANJI' ? card.kanji.id : card.compound.id
}

export function getCardPrimaryText(card: FlashcardItem): string {
  return card.itemType === 'KANJI' ? card.kanji.character : card.compound.word
}

export function getCardAnswerSpeech(card: FlashcardItem): string {
  if (card.itemType === 'KANJI') {
    return `${card.kanji.character}, âm Hán Việt ${card.kanji.hanViet}, nghĩa ${card.kanji.meaningVi}`
  }
  return `${card.compound.word}, âm Hán Việt ${card.compound.hanViet}, nghĩa ${card.compound.meaningVi}`
}

export function deriveForgottenCards(history: readonly GradedHistoryEntry[]): FlashcardItem[] {
  const latestCardByKey = new Map<string, FlashcardItem>()
  const forgottenKeys = new Set<string>()

  for (const entry of history) {
    latestCardByKey.set(entry.cardAfter.key, entry.cardAfter)
    if (entry.grade === 'AGAIN') {
      forgottenKeys.add(entry.cardAfter.key)
    }
  }

  const list: FlashcardItem[] = []
  for (const key of forgottenKeys) {
    const card = latestCardByKey.get(key)
    if (card) list.push(card)
  }
  return list
}

export function deriveGradeCounts(history: readonly GradedHistoryEntry[]): SessionGradeStats {
  const counts: SessionGradeStats = {
    AGAIN: 0,
    HARD: 0,
    GOOD: 0,
    EASY: 0,
  }
  for (const entry of history) {
    counts[entry.grade] += 1
  }
  return counts
}

export function createInitialFlashcardState(
  cards: FlashcardItem[],
  policy?: FlashcardRequeuePolicy
): FlashcardQueueState {
  const requeueAgain = (policy?.onAgain ?? 'requeue') === 'requeue'
  const requeueHardEnabled = (policy?.initialHardBehavior ?? 'none') === 'requeue'

  return {
    queue: buildInitialQueue(cards),
    isRetryRound: false,
    currentIndex: 0,
    isFlipped: false,
    history: [],
    historyViewIndex: null,
    isHistoryFlipped: true,
    isFinished: false,
    requeueAgain,
    requeueHardEnabled,
    announcement: '',
    nextSlotId: cards.length + 1,
    nextHistoryId: 1,
  }
}

export function flashcardQueueReducer(
  state: FlashcardQueueState,
  action: FlashcardQueueAction
): FlashcardQueueState {
  switch (action.type) {
    case 'RESET_DECK': {
      const next = createInitialFlashcardState(action.cards, action.policy)
      if (!action.policy) {
        next.requeueAgain = state.requeueAgain
        next.requeueHardEnabled = state.requeueHardEnabled
      }
      return {
        ...next,
        nextHistoryId: state.nextHistoryId,
      }
    }

    case 'FLIP': {
      if (state.isFinished) return state

      const isReviewingHistory = state.historyViewIndex !== null
      const historyEntry =
        isReviewingHistory &&
        state.historyViewIndex !== null &&
        state.historyViewIndex < state.history.length
          ? state.history[state.historyViewIndex]
          : null
      const displayedCard = historyEntry
        ? historyEntry.cardBefore
        : state.queue[state.currentIndex]?.card

      if (!displayedCard) return state

      if (isReviewingHistory) {
        const nextFlipped = !state.isHistoryFlipped
        return {
          ...state,
          isHistoryFlipped: nextFlipped,
          announcement: nextFlipped
            ? `Đang xem mặt sau thẻ cũ: ${getCardAnswerSpeech(displayedCard)}.`
            : `Đang xem mặt trước thẻ cũ: ${getCardPrimaryText(displayedCard)}.`,
        }
      }

      const nextFlipped = !state.isFlipped
      return {
        ...state,
        isFlipped: nextFlipped,
        announcement: nextFlipped
          ? `Đã lật mặt sau: ${getCardAnswerSpeech(displayedCard)}. Bấm 1 Quên, 2 Khó, 3 Được, hoặc 4 Dễ để chấm.`
          : `Đã lật lại mặt trước: ${getCardPrimaryText(displayedCard)}.`,
      }
    }

    case 'GRADE': {
      if (state.isFinished || state.historyViewIndex !== null || !state.isFlipped) {
        return state
      }
      const slot = state.queue[state.currentIndex]
      if (!slot) return state

      const cardBefore = slot.card
      const intervals = previewIntervals(cardBefore.srs ?? null, action.now)
      const intervalLabel = intervals[action.grade]
      const nextSrs = scheduleNext(cardBefore.srs ?? null, action.grade, action.now)
      const cardAfter: FlashcardItem = { ...cardBefore, srs: nextSrs }
      const itemId = getCardItemId(cardBefore)
      const optimisticSnapshot: FlashcardGradeSnapshot = {
        itemType: cardBefore.itemType,
        itemId,
        previous: cardBefore.srs ?? null,
      }

      const shouldRequeue =
        (action.grade === 'AGAIN' && state.requeueAgain) ||
        (action.grade === 'HARD' && state.requeueHardEnabled)

      const requeuedSlotId = shouldRequeue ? state.nextSlotId : null
      const nextQueue = state.queue.map((item, idx) =>
        idx >= state.currentIndex && item.card.key === cardBefore.key
          ? { ...item, card: cardAfter }
          : item
      )

      if (shouldRequeue && requeuedSlotId !== null) {
        nextQueue.push({
          slotId: requeuedSlotId,
          card: cardAfter,
          isRequeued: true,
        })
      }

      const newEntry: GradedHistoryEntry = {
        historyId: state.nextHistoryId,
        slotIndex: state.currentIndex,
        cardBefore,
        cardAfter,
        grade: action.grade,
        intervalLabel,
        requeuedSlotId,
        optimisticSnapshot,
      }

      const nextIndex = state.currentIndex + 1
      const willFinish = nextIndex >= nextQueue.length
      const gradeLabel = GRADE_META[action.grade].label
      const cardText = getCardPrimaryText(cardBefore)

      const announcement = willFinish
        ? `Đã chấm ${gradeLabel} (${intervalLabel}) cho ${cardText}. Đã hoàn thành toàn bộ phiên ôn tập.`
        : `Đã chấm ${gradeLabel} (${intervalLabel}) cho ${cardText}.${
            shouldRequeue ? ' Thẻ sẽ lặp lại ở cuối phiên.' : ''
          } Thẻ tiếp theo ${nextIndex + 1} trên ${nextQueue.length}: ${getCardPrimaryText(nextQueue[nextIndex].card)}.`

      return {
        ...state,
        queue: nextQueue,
        history: [...state.history, newEntry],
        currentIndex: nextIndex,
        isFlipped: false,
        historyViewIndex: null,
        isFinished: willFinish,
        announcement,
        nextSlotId: shouldRequeue ? state.nextSlotId + 1 : state.nextSlotId,
        nextHistoryId: state.nextHistoryId + 1,
      }
    }

    case 'UNDO': {
      if (state.history.length === 0) return state

      const lastEntry = state.history[state.history.length - 1]
      const nextHistory = state.history.slice(0, -1)
      const nextQueue = state.queue
        .filter((item) => item.slotId !== lastEntry.requeuedSlotId)
        .map((item, idx) =>
          idx >= lastEntry.slotIndex && item.card.key === lastEntry.cardBefore.key
            ? { ...item, card: lastEntry.cardBefore }
            : item
        )

      return {
        ...state,
        history: nextHistory,
        queue: nextQueue,
        currentIndex: lastEntry.slotIndex,
        isFinished: false,
        historyViewIndex: null,
        isHistoryFlipped: true,
        isFlipped: false,
        announcement: `Đã hoàn tác lần chấm ${GRADE_META[lastEntry.grade].label} của thẻ ${getCardPrimaryText(lastEntry.cardBefore)}. Đã đưa thẻ quay lại.`,
      }
    }

    case 'PREV_HISTORY': {
      if (state.isFinished || state.history.length === 0) return state

      const nextViewIdx =
        state.historyViewIndex === null
          ? state.history.length - 1
          : Math.max(0, state.historyViewIndex - 1)

      if (nextViewIdx === state.historyViewIndex) return state

      const entry = state.history[nextViewIdx]
      return {
        ...state,
        historyViewIndex: nextViewIdx,
        isHistoryFlipped: true,
        announcement: entry
          ? `Chế độ xem lại thẻ đã chấm ${nextViewIdx + 1} trên ${state.history.length}: ${getCardAnswerSpeech(entry.cardBefore)}. Đã chấm ${GRADE_META[entry.grade].label}.`
          : state.announcement,
      }
    }

    case 'NEXT_HISTORY': {
      if (state.isFinished || state.historyViewIndex === null) return state

      if (state.historyViewIndex + 1 < state.history.length) {
        const nextViewIdx = state.historyViewIndex + 1
        const entry = state.history[nextViewIdx]
        return {
          ...state,
          historyViewIndex: nextViewIdx,
          isHistoryFlipped: true,
          announcement: entry
            ? `Chế độ xem lại thẻ đã chấm ${nextViewIdx + 1} trên ${state.history.length}: ${getCardAnswerSpeech(entry.cardBefore)}. Đã chấm ${GRADE_META[entry.grade].label}.`
            : state.announcement,
        }
      }

      const active = state.queue[state.currentIndex]
      return {
        ...state,
        historyViewIndex: null,
        announcement: active
          ? `Đã quay về thẻ hiện tại ${state.currentIndex + 1} trên ${state.queue.length}: ${getCardPrimaryText(active.card)}.`
          : state.announcement,
      }
    }

    case 'EXIT_HISTORY': {
      if (state.historyViewIndex === null) return state
      const active = state.queue[state.currentIndex]
      return {
        ...state,
        historyViewIndex: null,
        announcement: active
          ? `Đã thoát xem lại, quay về thẻ hiện tại: ${getCardPrimaryText(active.card)}.`
          : state.announcement,
      }
    }

    case 'RETRY_FORGOTTEN': {
      const forgottenCards = deriveForgottenCards(state.history)
      if (forgottenCards.length === 0) return state

      return {
        ...state,
        queue: buildInitialQueue(forgottenCards),
        isRetryRound: true,
        currentIndex: 0,
        isFlipped: false,
        history: [],
        historyViewIndex: null,
        isHistoryFlipped: true,
        isFinished: false,
        announcement: `Bắt đầu ôn lại ${forgottenCards.length} thẻ vừa đánh dấu Quên.`,
        nextSlotId: forgottenCards.length + 1,
      }
    }

    case 'SET_REQUEUE_HARD': {
      return {
        ...state,
        requeueHardEnabled: action.enabled,
      }
    }
  }
}
