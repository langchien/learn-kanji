'use client'

import * as React from 'react'
import { toast } from 'sonner'

import { gradeFlashcard, undoFlashcardGrade } from '@/lib/flashcard/actions'
import { previewIntervals } from '@/lib/flashcard/srs'
import type {
  FlashcardGrade,
  FlashcardGradeSnapshot,
  FlashcardItem,
  FlashcardSrsState,
} from '@/lib/flashcard/types'

import {
  createInitialFlashcardState,
  deriveForgottenCards,
  deriveGradeCounts,
  flashcardQueueReducer,
  getCardPrimaryText,
  type FlashcardQueueAction,
  type FlashcardQueueState,
  type FlashcardRequeuePolicy,
  type GradedHistoryEntry,
  type QueueSlot,
  type SessionGradeStats,
} from './flashcard-queue-reducer'
import { useFlashcardShortcuts } from './use-flashcard-shortcuts'

const DETERMINISTIC_PREVIEW_DATE = new Date(0)

export interface FlashcardContextState extends Omit<
  FlashcardQueueState,
  'requeueAgain' | 'nextSlotId' | 'nextHistoryId'
> {
  isReviewingHistory: boolean
  historyEntry: GradedHistoryEntry | null
  activeSlot: QueueSlot | undefined
  displayedCard: FlashcardItem | undefined
  displayedFlipped: boolean
  canUndo: boolean
  canGoPrev: boolean
  canGoNext: boolean
  forgottenCards: FlashcardItem[]
  gradeCounts: SessionGradeStats
  intervals: Record<FlashcardGrade, string> | null
  isHelpOpen: boolean
}

export interface FlashcardContextActions {
  flip: () => void
  grade: (grade: FlashcardGrade) => void
  undo: () => void
  prevHistory: () => void
  nextHistory: () => void
  exitHistory: () => void
  retryForgotten: () => void
  setRequeueHard: (enabled: boolean) => void
  restartNewRound: () => void
  openHelp: () => void
  closeHelp: () => void
  setHelpOpen: (open: boolean) => void
}

export interface FlashcardContextMeta {
  title: string
  subtitle?: string
  restartLabel: string
  exitLabel: string
  hasRestartAction: boolean
  onExit?: () => void
}

export interface FlashcardContextValue {
  state: FlashcardContextState
  actions: FlashcardContextActions
  meta: FlashcardContextMeta
}

export const FlashcardContext = React.createContext<FlashcardContextValue | null>(null)

export function useFlashcardPlayer(): FlashcardContextValue {
  const ctx = React.use(FlashcardContext)
  if (!ctx) throw new Error('useFlashcardPlayer must be used inside <FlashcardPlayer.Provider>.')
  return ctx
}

export interface FlashcardPlayerProviderProps {
  cards: FlashcardItem[]
  title?: string
  subtitle?: string
  onRestartNewRound?: () => void
  restartLabel?: string
  onExit?: () => void
  exitLabel?: string
  requeuePolicy?: FlashcardRequeuePolicy
  onCardGraded?: (info: {
    card: FlashcardItem
    grade: FlashcardGrade
    nextSrs: FlashcardSrsState
  }) => void
  onCardUndone?: (info: { card: FlashcardItem; restoredSrs: FlashcardSrsState | null }) => void
  children: React.ReactNode
}

export function FlashcardPlayerProvider({
  cards,
  title = 'Ôn bài · Lật thẻ (Flashcard)',
  subtitle,
  onRestartNewRound,
  restartLabel = 'Xáo trộn & ôn vòng mới',
  onExit,
  exitLabel = 'Đổi cấu hình',
  requeuePolicy,
  onCardGraded,
  onCardUndone,
  children,
}: FlashcardPlayerProviderProps) {
  const [queueState, dispatchRaw] = React.useReducer(flashcardQueueReducer, undefined, () =>
    createInitialFlashcardState(cards, requeuePolicy)
  )
  const [isHelpOpen, setIsHelpOpen] = React.useState(false)

  const stateRef = React.useRef<FlashcardQueueState>(queueState)
  const prevCardsRef = React.useRef<FlashcardItem[]>(cards)
  // Tuần tự hóa server action để chấm nhanh + hoàn tác (Z) không đua (race) trên DB
  const mutationChainRef = React.useRef<Promise<void>>(Promise.resolve())
  const serverSnapshotsRef = React.useRef<Map<number, FlashcardGradeSnapshot>>(new Map())

  React.useEffect(() => {
    stateRef.current = queueState
  }, [queueState])

  React.useEffect(() => {
    if (cards === prevCardsRef.current) return
    prevCardsRef.current = cards
    const action: FlashcardQueueAction = { type: 'RESET_DECK', cards, policy: requeuePolicy }
    stateRef.current = flashcardQueueReducer(stateRef.current, action)
    dispatchRaw(action)
  }, [cards, requeuePolicy])

  const dispatchSync = React.useCallback((action: FlashcardQueueAction) => {
    const next = flashcardQueueReducer(stateRef.current, action)
    stateRef.current = next
    dispatchRaw(action)
    return next
  }, [])

  const enqueueMutation = React.useCallback((task: () => Promise<void>) => {
    mutationChainRef.current = mutationChainRef.current.then(task).catch(() => undefined)
  }, [])

  const flip = React.useCallback(() => dispatchSync({ type: 'FLIP' }), [dispatchSync])
  const prevHistory = React.useCallback(
    () => dispatchSync({ type: 'PREV_HISTORY' }),
    [dispatchSync]
  )
  const nextHistory = React.useCallback(
    () => dispatchSync({ type: 'NEXT_HISTORY' }),
    [dispatchSync]
  )
  const exitHistory = React.useCallback(
    () => dispatchSync({ type: 'EXIT_HISTORY' }),
    [dispatchSync]
  )
  const retryForgotten = React.useCallback(
    () => dispatchSync({ type: 'RETRY_FORGOTTEN' }),
    [dispatchSync]
  )
  const setRequeueHard = React.useCallback(
    (enabled: boolean) => dispatchSync({ type: 'SET_REQUEUE_HARD', enabled }),
    [dispatchSync]
  )
  const restartNewRound = React.useCallback(() => onRestartNewRound?.(), [onRestartNewRound])
  const openHelp = React.useCallback(() => setIsHelpOpen(true), [])
  const closeHelp = React.useCallback(() => setIsHelpOpen(false), [])

  const grade = React.useCallback(
    (nextGrade: FlashcardGrade) => {
      const prev = stateRef.current
      const next = dispatchSync({ type: 'GRADE', grade: nextGrade, now: new Date() })
      if (next === prev || next.history.length <= prev.history.length) return

      const entry = next.history[next.history.length - 1]
      if (entry.cardAfter.srs) {
        onCardGraded?.({ card: entry.cardAfter, grade: nextGrade, nextSrs: entry.cardAfter.srs })
      }
      enqueueMutation(async () => {
        try {
          const result = await gradeFlashcard({
            itemType: entry.cardBefore.itemType,
            itemId: entry.optimisticSnapshot.itemId,
            grade: nextGrade,
          })
          if (!result.ok) {
            toast.error(result.error || 'Không thể lưu kết quả chấm thẻ.')
            return
          }
          serverSnapshotsRef.current.set(entry.historyId, result.data.snapshot)
        } catch {
          toast.error('Không thể kết nối máy chủ để lưu kết quả chấm thẻ.')
        }
      })
    },
    [dispatchSync, enqueueMutation, onCardGraded]
  )

  const undo = React.useCallback(() => {
    const prev = stateRef.current
    if (prev.history.length === 0) return

    const lastEntry = prev.history[prev.history.length - 1]
    if (dispatchSync({ type: 'UNDO' }) === prev) return

    toast.message(`Đã hoàn tác thẻ "${getCardPrimaryText(lastEntry.cardBefore)}"`, {
      id: 'flashcard-undo',
      duration: 1800,
    })
    onCardUndone?.({ card: lastEntry.cardBefore, restoredSrs: lastEntry.cardBefore.srs ?? null })
    enqueueMutation(async () => {
      const snapshot =
        serverSnapshotsRef.current.get(lastEntry.historyId) ?? lastEntry.optimisticSnapshot
      serverSnapshotsRef.current.delete(lastEntry.historyId)
      try {
        const result = await undoFlashcardGrade(snapshot)
        if (!result.ok)
          toast.error(result.error || 'Không thể hoàn tác trạng thái SRS trên máy chủ.')
      } catch {
        toast.error('Không thể kết nối máy chủ để hoàn tác lần chấm.')
      }
    })
  }, [dispatchSync, enqueueMutation, onCardUndone])

  const isReviewingHistory = queueState.historyViewIndex !== null && !queueState.isFinished
  const historyEntry =
    isReviewingHistory &&
    queueState.historyViewIndex !== null &&
    queueState.historyViewIndex < queueState.history.length
      ? queueState.history[queueState.historyViewIndex]
      : null
  const activeSlot = !queueState.isFinished ? queueState.queue[queueState.currentIndex] : undefined
  const displayedCard = historyEntry ? historyEntry.cardBefore : activeSlot?.card
  const displayedFlipped = isReviewingHistory ? queueState.isHistoryFlipped : queueState.isFlipped
  const canUndo = queueState.history.length > 0
  const canGoPrev =
    !queueState.isFinished &&
    queueState.history.length > 0 &&
    (queueState.historyViewIndex === null || queueState.historyViewIndex > 0)
  const canGoNext = !queueState.isFinished && queueState.historyViewIndex !== null

  const forgottenCards = React.useMemo(
    () => deriveForgottenCards(queueState.history),
    [queueState.history]
  )
  const gradeCounts = React.useMemo(
    () => deriveGradeCounts(queueState.history),
    [queueState.history]
  )
  const intervals = React.useMemo(
    () =>
      displayedCard
        ? previewIntervals(displayedCard.srs ?? null, DETERMINISTIC_PREVIEW_DATE)
        : null,
    [displayedCard]
  )

  useFlashcardShortcuts({
    enabled: queueState.queue.length > 0,
    isFinished: queueState.isFinished,
    isFlipped: queueState.isFlipped,
    isReviewingHistory,
    isHelpOpen,
    canGoPrev,
    canGoNext,
    canUndo,
    canRetryForgotten: forgottenCards.length > 0,
    canRestartNewRound: Boolean(onRestartNewRound),
    onFlip: flip,
    onGrade: grade,
    onPrevHistory: prevHistory,
    onNextHistory: nextHistory,
    onExitHistory: exitHistory,
    onUndo: undo,
    onOpenHelp: openHelp,
    onCloseHelp: closeHelp,
    onRestartNewRound: restartNewRound,
    onRetryForgotten: retryForgotten,
  })

  const state = React.useMemo<FlashcardContextState>(() => {
    const { requeueAgain, nextSlotId, nextHistoryId, ...publicQueueState } = queueState
    void requeueAgain
    void nextSlotId
    void nextHistoryId
    return {
      ...publicQueueState,
      isReviewingHistory,
      historyEntry,
      activeSlot,
      displayedCard,
      displayedFlipped,
      canUndo,
      canGoPrev,
      canGoNext,
      forgottenCards,
      gradeCounts,
      intervals,
      isHelpOpen,
    }
  }, [
    queueState,
    isReviewingHistory,
    historyEntry,
    activeSlot,
    displayedCard,
    displayedFlipped,
    canUndo,
    canGoPrev,
    canGoNext,
    forgottenCards,
    gradeCounts,
    intervals,
    isHelpOpen,
  ])

  const actions = React.useMemo<FlashcardContextActions>(
    () => ({
      flip,
      grade,
      undo,
      prevHistory,
      nextHistory,
      exitHistory,
      retryForgotten,
      setRequeueHard,
      restartNewRound,
      openHelp,
      closeHelp,
      setHelpOpen: setIsHelpOpen,
    }),
    [
      flip,
      grade,
      undo,
      prevHistory,
      nextHistory,
      exitHistory,
      retryForgotten,
      setRequeueHard,
      restartNewRound,
      openHelp,
      closeHelp,
    ]
  )

  const meta = React.useMemo<FlashcardContextMeta>(
    () => ({
      title,
      subtitle,
      restartLabel,
      exitLabel,
      hasRestartAction: Boolean(onRestartNewRound),
      onExit,
    }),
    [title, subtitle, restartLabel, exitLabel, onRestartNewRound, onExit]
  )

  const value = React.useMemo<FlashcardContextValue>(
    () => ({ state, actions, meta }),
    [state, actions, meta]
  )
  return <FlashcardContext value={value}>{children}</FlashcardContext>
}
