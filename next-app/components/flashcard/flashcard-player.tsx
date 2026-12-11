'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from 'cn'
import {
  AlertTriangleIcon,
  BookmarkXIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  CornerUpLeftIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  RotateCcwIcon,
  SparklesIcon,
  Undo2Icon,
  XCircleIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { FlashcardShortcutsDialog } from '@/components/flashcard/flashcard-shortcuts-dialog'
import { useFlashcardShortcuts } from '@/components/flashcard/use-flashcard-shortcuts'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { gradeFlashcard, undoFlashcardGrade } from '@/lib/flashcard/actions'
import { formatInterval, previewIntervals, scheduleNext } from '@/lib/flashcard/srs'
import type {
  FlashcardGrade,
  FlashcardGradeSnapshot,
  FlashcardItem,
  FlashcardSrsState,
} from '@/lib/flashcard/types'

export type { FlashcardGrade, FlashcardGradeSnapshot, FlashcardItem, FlashcardSrsState }

const DETERMINISTIC_PREVIEW_DATE = new Date(0)

const GRADE_ORDER: readonly FlashcardGrade[] = ['AGAIN', 'HARD', 'GOOD', 'EASY'] as const

const GRADE_META: Record<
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
      'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/50 focus-visible:ring-destructive/25 dark:bg-destructive/15 dark:hover:bg-destructive/25',
    summaryBoxClassName: 'border-destructive/30 bg-destructive/10',
    summaryValueClassName: 'text-destructive',
  },
  HARD: {
    label: 'Khó',
    shortcut: '2',
    summaryHint: 'Nhớ chậm, rút ngắn nhịp ôn',
    buttonClassName:
      'border-amber-500/35 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/25',
    summaryBoxClassName: 'border-amber-500/30 bg-amber-500/10',
    summaryValueClassName: 'text-amber-700 dark:text-amber-300',
  },
  GOOD: {
    label: 'Được',
    shortcut: '3',
    summaryHint: 'Nhớ đúng theo lịch SM-2',
    buttonClassName:
      'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/25',
    summaryBoxClassName: 'border-emerald-500/30 bg-emerald-500/10',
    summaryValueClassName: 'text-emerald-700 dark:text-emerald-300',
  },
  EASY: {
    label: 'Dễ',
    shortcut: '4',
    summaryHint: 'Nhớ tức thì, giãn xa lịch ôn',
    buttonClassName:
      'border-sky-500/35 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:text-sky-300 dark:hover:bg-sky-500/25',
    summaryBoxClassName: 'border-sky-500/30 bg-sky-500/10',
    summaryValueClassName: 'text-sky-700 dark:text-sky-300',
  },
}

interface QueueSlot {
  slotId: number
  card: FlashcardItem
  isRequeued: boolean
}

interface GradedHistoryEntry {
  historyId: number
  slotIndex: number
  cardBefore: FlashcardItem
  cardAfter: FlashcardItem
  grade: FlashcardGrade
  intervalLabel: string
  requeuedSlotId: number | null
  optimisticSnapshot: FlashcardGradeSnapshot
}

function buildInitialQueue(cards: FlashcardItem[]): QueueSlot[] {
  return cards.map((card, index) => ({
    slotId: index + 1,
    card,
    isRequeued: false,
  }))
}

function getCardItemId(card: FlashcardItem): string {
  return card.itemType === 'KANJI' ? card.kanji.id : card.compound.id
}

function getCardPrimaryText(card: FlashcardItem): string {
  return card.itemType === 'KANJI' ? card.kanji.character : card.compound.word
}

function getCardAnswerSpeech(card: FlashcardItem): string {
  if (card.itemType === 'KANJI') {
    return `${card.kanji.character}, âm Hán Việt ${card.kanji.hanViet}, nghĩa ${card.kanji.meaningVi}`
  }
  return `${card.compound.word}, âm Hán Việt ${card.compound.hanViet}, nghĩa ${card.compound.meaningVi}`
}

function renderGradeIcon(grade: FlashcardGrade) {
  switch (grade) {
    case 'AGAIN':
      return <XCircleIcon className="size-4" />
    case 'HARD':
      return <AlertTriangleIcon className="size-4" />
    case 'GOOD':
      return <CheckCircle2Icon className="size-4" />
    case 'EASY':
      return <SparklesIcon className="size-4" />
  }
}

export interface FlashcardPlayerProps {
  cards: FlashcardItem[]
  title?: string
  subtitle?: string
  onRestartNewRound?: () => void
  restartLabel?: string
  onExit?: () => void
  exitLabel?: string
  /** Mặc định true: thẻ chấm Quên (AGAIN) được đưa lại cuối hàng đợi trong phiên. */
  requeueAgain?: boolean
  /** Mặc định false: tuỳ chọn đưa cả thẻ chấm Khó (HARD) quay lại cuối hàng đợi trong phiên. */
  requeueHard?: boolean
  /** Hiển thị công tắc bật/tắt đưa thẻ Khó quay lại cuối phiên (mặc định true). */
  showRequeueHardToggle?: boolean
  /** Callback tuỳ chọn mỗi khi người học chấm một thẻ. */
  onCardGraded?: (info: {
    card: FlashcardItem
    grade: FlashcardGrade
    nextSrs: FlashcardSrsState
  }) => void
  /** Callback tuỳ chọn mỗi khi người học hoàn tác lần chấm. */
  onCardUndone?: (info: { card: FlashcardItem; restoredSrs: FlashcardSrsState | null }) => void
}

export function FlashcardPlayer({
  cards,
  title = 'Ôn bài · Lật thẻ (Flashcard)',
  subtitle,
  onRestartNewRound,
  restartLabel = 'Xáo trộn & ôn vòng mới',
  onExit,
  exitLabel = 'Đổi cấu hình',
  requeueAgain = true,
  requeueHard = false,
  showRequeueHardToggle = true,
  onCardGraded,
  onCardUndone,
}: FlashcardPlayerProps) {
  const requeueSwitchId = React.useId()

  const [prevCards, setPrevCards] = React.useState<FlashcardItem[]>(cards)
  const [queue, setQueue] = React.useState<QueueSlot[]>(() => buildInitialQueue(cards))
  const [isRetryRound, setIsRetryRound] = React.useState(false)
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [isFlipped, setIsFlipped] = React.useState(false)
  const [history, setHistory] = React.useState<GradedHistoryEntry[]>([])
  const [historyViewIndex, setHistoryViewIndex] = React.useState<number | null>(null)
  const [isHistoryFlipped, setIsHistoryFlipped] = React.useState(true)
  const [isFinished, setIsFinished] = React.useState(false)
  const [isHelpOpen, setIsHelpOpen] = React.useState(false)
  const [requeueHardEnabled, setRequeueHardEnabled] = React.useState(requeueHard)
  const [announcement, setAnnouncement] = React.useState('')

  // Chuỗi tuần tự hóa các server action để chấm nhanh + hoàn tác (Z) không bao giờ đua (race) trên DB
  const mutationChainRef = React.useRef<Promise<void>>(Promise.resolve())
  const serverSnapshotsRef = React.useRef<Map<number, FlashcardGradeSnapshot>>(new Map())

  if (cards !== prevCards) {
    setPrevCards(cards)
    setQueue(buildInitialQueue(cards))
    setIsRetryRound(false)
    setCurrentIndex(0)
    setIsFlipped(false)
    setHistory([])
    setHistoryViewIndex(null)
    setIsHistoryFlipped(true)
    setIsFinished(false)
    setAnnouncement('')
  }

  const enqueueMutation = React.useCallback((task: () => Promise<void>) => {
    mutationChainRef.current = mutationChainRef.current.then(task).catch(() => undefined)
  }, [])

  const isReviewingHistory = historyViewIndex !== null && !isFinished
  const historyEntry =
    isReviewingHistory && historyViewIndex < history.length ? history[historyViewIndex] : null

  const activeSlot = !isFinished ? queue[currentIndex] : undefined
  const displayedCard = historyEntry ? historyEntry.cardBefore : activeSlot?.card
  const displayedFlipped = isReviewingHistory ? isHistoryFlipped : isFlipped

  const canUndo = history.length > 0
  const canGoPrev =
    !isFinished && history.length > 0 && (historyViewIndex === null || historyViewIndex > 0)
  const canGoNext = !isFinished && historyViewIndex !== null

  // Tập hợp các thẻ từng bị chấm AGAIN ít nhất 1 lần trong phiên (giữ trạng thái SRS mới nhất của thẻ đó)
  const forgottenCards = React.useMemo(() => {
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
  }, [history])

  const gradeCounts = React.useMemo(() => {
    const counts: Record<FlashcardGrade, number> = {
      AGAIN: 0,
      HARD: 0,
      GOOD: 0,
      EASY: 0,
    }
    for (const entry of history) {
      counts[entry.grade] += 1
    }
    return counts
  }, [history])

  const handleFlip = React.useCallback(() => {
    if (isFinished || !displayedCard) return

    if (isReviewingHistory) {
      const next = !isHistoryFlipped
      setIsHistoryFlipped(next)
      setAnnouncement(
        next
          ? `Đang xem mặt sau thẻ cũ: ${getCardAnswerSpeech(displayedCard)}.`
          : `Đang xem mặt trước thẻ cũ: ${getCardPrimaryText(displayedCard)}.`
      )
      return
    }

    const next = !isFlipped
    setIsFlipped(next)
    setAnnouncement(
      next
        ? `Đã lật mặt sau: ${getCardAnswerSpeech(displayedCard)}. Bấm 1 Quên, 2 Khó, 3 Được, hoặc 4 Dễ để chấm.`
        : `Đã lật lại mặt trước: ${getCardPrimaryText(displayedCard)}.`
    )
  }, [displayedCard, isFinished, isFlipped, isHistoryFlipped, isReviewingHistory])

  const handleGrade = React.useCallback(
    (grade: FlashcardGrade) => {
      if (isFinished || isReviewingHistory || !isFlipped) return
      const slot = queue[currentIndex]
      if (!slot) return

      const cardBefore = slot.card
      const now = new Date()
      const intervals = previewIntervals(cardBefore.srs ?? null, now)
      const intervalLabel = intervals[grade]
      const nextSrs = scheduleNext(cardBefore.srs ?? null, grade, now)
      const cardAfter: FlashcardItem = {
        ...cardBefore,
        srs: nextSrs,
      }
      const itemId = getCardItemId(cardBefore)
      const optimisticSnapshot: FlashcardGradeSnapshot = {
        itemType: cardBefore.itemType,
        itemId,
        previous: cardBefore.srs ?? null,
      }

      const shouldRequeue =
        (grade === 'AGAIN' && requeueAgain) || (grade === 'HARD' && requeueHardEnabled)

      const maxSlotId = queue.reduce((max, item) => Math.max(max, item.slotId), 0)
      const requeuedSlotId = shouldRequeue ? maxSlotId + 1 : null

      const nextQueue = queue.map((item, idx) =>
        idx >= currentIndex && item.card.key === cardBefore.key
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

      const historyId = history.reduce((max, item) => Math.max(max, item.historyId), 0) + 1

      const newEntry: GradedHistoryEntry = {
        historyId,
        slotIndex: currentIndex,
        cardBefore,
        cardAfter,
        grade,
        intervalLabel,
        requeuedSlotId,
        optimisticSnapshot,
      }

      const nextIndex = currentIndex + 1
      const willFinish = nextIndex >= nextQueue.length

      setQueue(nextQueue)
      setHistory((prev) => [...prev, newEntry])
      setCurrentIndex(nextIndex)
      setIsFlipped(false)
      setHistoryViewIndex(null)

      if (willFinish) {
        setIsFinished(true)
        setAnnouncement(
          `Đã chấm ${GRADE_META[grade].label} (${intervalLabel}) cho ${getCardPrimaryText(cardBefore)}. Đã hoàn thành toàn bộ phiên ôn tập.`
        )
      } else {
        const upcoming = nextQueue[nextIndex]
        setAnnouncement(
          `Đã chấm ${GRADE_META[grade].label} (${intervalLabel}) cho ${getCardPrimaryText(cardBefore)}.${
            shouldRequeue ? ' Thẻ sẽ lặp lại ở cuối phiên.' : ''
          } Thẻ tiếp theo ${nextIndex + 1} trên ${nextQueue.length}: ${getCardPrimaryText(upcoming.card)}.`
        )
      }

      onCardGraded?.({
        card: cardAfter,
        grade,
        nextSrs,
      })

      enqueueMutation(async () => {
        try {
          const result = await gradeFlashcard({
            itemType: cardBefore.itemType,
            itemId,
            grade,
          })

          if (!result.ok) {
            toast.error(result.error || 'Không thể lưu kết quả chấm thẻ.')
            return
          }

          serverSnapshotsRef.current.set(historyId, result.snapshot)
        } catch {
          toast.error('Không thể kết nối máy chủ để lưu kết quả chấm thẻ.')
        }
      })
    },
    [
      currentIndex,
      enqueueMutation,
      history,
      isFinished,
      isFlipped,
      isReviewingHistory,
      onCardGraded,
      queue,
      requeueAgain,
      requeueHardEnabled,
    ]
  )

  const handleUndo = React.useCallback(() => {
    if (history.length === 0) return

    const lastEntry = history[history.length - 1]
    const nextHistory = history.slice(0, -1)

    const nextQueue = queue
      .filter((item) => item.slotId !== lastEntry.requeuedSlotId)
      .map((item, idx) =>
        idx >= lastEntry.slotIndex && item.card.key === lastEntry.cardBefore.key
          ? { ...item, card: lastEntry.cardBefore }
          : item
      )

    setHistory(nextHistory)
    setQueue(nextQueue)
    setCurrentIndex(lastEntry.slotIndex)
    setIsFinished(false)
    setHistoryViewIndex(null)
    setIsHistoryFlipped(true)
    setIsFlipped(false)
    setAnnouncement(
      `Đã hoàn tác lần chấm ${GRADE_META[lastEntry.grade].label} của thẻ ${getCardPrimaryText(lastEntry.cardBefore)}. Đã đưa thẻ quay lại.`
    )

    toast.message(`Đã hoàn tác thẻ "${getCardPrimaryText(lastEntry.cardBefore)}"`, {
      id: 'flashcard-undo',
      duration: 1800,
    })

    onCardUndone?.({
      card: lastEntry.cardBefore,
      restoredSrs: lastEntry.cardBefore.srs ?? null,
    })

    enqueueMutation(async () => {
      const snapshot =
        serverSnapshotsRef.current.get(lastEntry.historyId) ?? lastEntry.optimisticSnapshot
      serverSnapshotsRef.current.delete(lastEntry.historyId)

      try {
        const result = await undoFlashcardGrade(snapshot)
        if (!result.ok) {
          toast.error(result.error || 'Không thể hoàn tác trạng thái SRS trên máy chủ.')
        }
      } catch {
        toast.error('Không thể kết nối máy chủ để hoàn tác lần chấm.')
      }
    })
  }, [enqueueMutation, history, onCardUndone, queue])

  const handlePrevHistory = React.useCallback(() => {
    if (isFinished || history.length === 0) return

    const nextViewIdx =
      historyViewIndex === null ? history.length - 1 : Math.max(0, historyViewIndex - 1)

    if (nextViewIdx === historyViewIndex) return

    const entry = history[nextViewIdx]
    setHistoryViewIndex(nextViewIdx)
    setIsHistoryFlipped(true)
    if (entry) {
      setAnnouncement(
        `Chế độ xem lại thẻ đã chấm ${nextViewIdx + 1} trên ${history.length}: ${getCardAnswerSpeech(entry.cardBefore)}. Đã chấm ${GRADE_META[entry.grade].label}.`
      )
    }
  }, [history, historyViewIndex, isFinished])

  const handleNextHistory = React.useCallback(() => {
    if (isFinished || historyViewIndex === null) return

    if (historyViewIndex + 1 < history.length) {
      const nextViewIdx = historyViewIndex + 1
      const entry = history[nextViewIdx]
      setHistoryViewIndex(nextViewIdx)
      setIsHistoryFlipped(true)
      if (entry) {
        setAnnouncement(
          `Chế độ xem lại thẻ đã chấm ${nextViewIdx + 1} trên ${history.length}: ${getCardAnswerSpeech(entry.cardBefore)}. Đã chấm ${GRADE_META[entry.grade].label}.`
        )
      }
      return
    }

    setHistoryViewIndex(null)
    const active = queue[currentIndex]
    if (active) {
      setAnnouncement(
        `Đã quay về thẻ hiện tại ${currentIndex + 1} trên ${queue.length}: ${getCardPrimaryText(active.card)}.`
      )
    }
  }, [currentIndex, history, historyViewIndex, isFinished, queue])

  const handleExitHistory = React.useCallback(() => {
    if (historyViewIndex === null) return
    setHistoryViewIndex(null)
    const active = queue[currentIndex]
    if (active) {
      setAnnouncement(`Đã thoát xem lại, quay về thẻ hiện tại: ${getCardPrimaryText(active.card)}.`)
    }
  }, [currentIndex, historyViewIndex, queue])

  const handleRetryForgotten = React.useCallback(() => {
    if (forgottenCards.length === 0) return

    setQueue(buildInitialQueue(forgottenCards))
    setIsRetryRound(true)
    setCurrentIndex(0)
    setIsFlipped(false)
    setHistory([])
    setHistoryViewIndex(null)
    setIsHistoryFlipped(true)
    setIsFinished(false)
    setAnnouncement(`Bắt đầu ôn lại ${forgottenCards.length} thẻ vừa đánh dấu Quên.`)
  }, [forgottenCards])

  const handleRestartRound = React.useCallback(() => {
    onRestartNewRound?.()
  }, [onRestartNewRound])

  useFlashcardShortcuts({
    enabled: queue.length > 0,
    isFinished,
    isFlipped,
    isReviewingHistory,
    isHelpOpen,
    canGoPrev,
    canGoNext,
    canUndo,
    canRetryForgotten: forgottenCards.length > 0,
    canRestartNewRound: Boolean(onRestartNewRound),
    onFlip: handleFlip,
    onGrade: handleGrade,
    onPrevHistory: handlePrevHistory,
    onNextHistory: handleNextHistory,
    onExitHistory: handleExitHistory,
    onUndo: handleUndo,
    onOpenHelp: () => setIsHelpOpen(true),
    onCloseHelp: () => setIsHelpOpen(false),
    onRestartNewRound: handleRestartRound,
    onRetryForgotten: handleRetryForgotten,
  })

  if (queue.length === 0) {
    return (
      <Card>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Không có thẻ nào trong phạm vi này</EmptyTitle>
              <EmptyDescription>
                Hãy mở rộng phạm vi ôn tập hoặc đánh dấu thêm chữ Đã học ở mục Học chữ mới.
              </EmptyDescription>
            </EmptyHeader>
            {onExit && (
              <EmptyContent>
                <Button variant="outline" onClick={onExit}>
                  {exitLabel}
                </Button>
              </EmptyContent>
            )}
          </Empty>
        </CardContent>
      </Card>
    )
  }

  if (isFinished) {
    const totalReviews = history.length

    return (
      <div className="flex flex-col gap-6">
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">Tổng kết Flashcard SRS</Badge>
              {isRetryRound && <Badge variant="outline">Lượt ôn lại thẻ Quên</Badge>}
              <Badge variant="outline">{totalReviews} lượt chấm</Badge>
            </div>
            <CardTitle className="text-xl">{title}</CardTitle>
            {subtitle && <CardDescription>{subtitle}</CardDescription>}
            <CardAction>
              <div className="flex items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleUndo}
                        disabled={!canUndo}
                        aria-label="Hoàn tác lần chấm gần nhất (Phím Z hoặc Ctrl+Z)"
                      />
                    }
                  >
                    <Undo2Icon data-icon="inline-start" />
                    Hoàn tác
                    <Kbd>Z</Kbd>
                  </TooltipTrigger>
                  <TooltipContent>
                    Hoàn tác thẻ vừa chấm <Kbd>Z</Kbd> / <Kbd>Ctrl + Z</Kbd>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setIsHelpOpen(true)}
                        aria-label="Mở bảng phím tắt (Phím ?)"
                      />
                    }
                  >
                    <CircleHelpIcon />
                  </TooltipTrigger>
                  <TooltipContent>
                    Bảng phím tắt <Kbd>?</Kbd>
                  </TooltipContent>
                </Tooltip>
              </div>
            </CardAction>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <Progress value={100}>
              <ProgressLabel>Hoàn thành 100% phiên ôn tập</ProgressLabel>
              <ProgressValue>{() => '100%'}</ProgressValue>
            </Progress>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {GRADE_ORDER.map((grade) => {
                const meta = GRADE_META[grade]
                const count = gradeCounts[grade]
                return (
                  <div
                    key={grade}
                    className={cn(
                      'flex flex-col gap-1 rounded-2xl border p-4',
                      meta.summaryBoxClassName
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {meta.label}
                      </span>
                      <Kbd>{meta.shortcut}</Kbd>
                    </div>
                    <span
                      className={cn(
                        'text-2xl font-semibold tabular-nums',
                        meta.summaryValueClassName
                      )}
                    >
                      {count}
                    </span>
                    <span className="text-xs text-muted-foreground">{meta.summaryHint}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center gap-3 border-t">
            {forgottenCards.length > 0 && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      onClick={handleRetryForgotten}
                      aria-label={`Ôn lại ${forgottenCards.length} thẻ Quên (Phím R)`}
                    />
                  }
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  Ôn lại thẻ Quên ({forgottenCards.length})
                  <Kbd className="bg-primary-foreground/20 text-primary-foreground">R</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  Ôn riêng các thẻ vừa đánh dấu Quên <Kbd>R</Kbd>
                </TooltipContent>
              </Tooltip>
            )}

            {onRestartNewRound && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant={forgottenCards.length > 0 ? 'outline' : 'default'}
                      onClick={onRestartNewRound}
                      aria-label={`${restartLabel} (Phím Enter)`}
                    />
                  }
                >
                  {restartLabel}
                  <Kbd
                    className={
                      forgottenCards.length === 0
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : undefined
                    }
                  >
                    Enter
                  </Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  {restartLabel} <Kbd>Enter</Kbd>
                </TooltipContent>
              </Tooltip>
            )}

            {onExit && (
              <Button type="button" variant="ghost" onClick={onExit}>
                {exitLabel}
              </Button>
            )}

            <Button variant="outline" render={<Link href="/mistakes" />} nativeButton={false}>
              <BookmarkXIcon data-icon="inline-start" />
              Xem Sổ từ sai
            </Button>
          </CardFooter>
        </Card>

        {forgottenCards.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Các thẻ bạn đã đánh dấu Quên trong phiên</CardTitle>
              <CardDescription>
                Các thẻ này đã được tự động ghi nhận vào Sổ từ sai và hẹn ôn lại ngắn hạn theo SRS.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {forgottenCards.map((card) => (
                <div key={card.key} className="flex flex-col gap-2 rounded-2xl border p-4">
                  {card.itemType === 'KANJI' ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-3xl font-semibold">{card.kanji.character}</span>
                        <Badge variant="secondary">{card.kanji.hanViet}</Badge>
                      </div>
                      <p className="text-sm font-medium">{card.kanji.meaningVi}</p>
                      <p className="text-xs text-muted-foreground">{card.kanji.mnemonic}</p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-2xl font-semibold">{card.compound.word}</span>
                        <Badge variant="secondary">{card.compound.hanViet}</Badge>
                      </div>
                      <p className="text-sm font-medium">{card.compound.meaningVi}</p>
                      {card.compound.note && (
                        <p className="text-xs text-muted-foreground">{card.compound.note}</p>
                      )}
                    </>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Alert>
            <CheckCircle2Icon />
            <AlertTitle>Tuyệt vời! Bạn không quên thẻ nào trong phiên này</AlertTitle>
            <AlertDescription>
              Lịch ôn tập SRS đã được cập nhật cho từng thẻ. Bạn có thể bấm <Kbd>Enter</Kbd> để bắt
              đầu vòng mới hoặc đổi cấu hình ôn tập.
            </AlertDescription>
          </Alert>
        )}

        <FlashcardShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      </div>
    )
  }

  if (!displayedCard) {
    return null
  }

  const totalCount = queue.length
  const requeuedTotal = queue.filter((q) => q.isRequeued).length
  const progressValue =
    ((currentIndex + (!isReviewingHistory && isFlipped ? 0.5 : 0)) / totalCount) * 100
  const progressPercent = Math.round(((currentIndex + 1) / totalCount) * 100)

  const intervals = previewIntervals(displayedCard.srs ?? null, DETERMINISTIC_PREVIEW_DATE)

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {displayedCard.itemType === 'KANJI' ? 'Chữ Hán' : 'Từ ghép'}
            </Badge>
            {displayedCard.srs ? (
              <Badge variant="outline">
                Chu kỳ hiện tại: {formatInterval(displayedCard.srs.intervalDays)}
              </Badge>
            ) : (
              <Badge variant="outline">Thẻ mới</Badge>
            )}
            {!isReviewingHistory && activeSlot?.isRequeued && (
              <Badge variant="outline">Ôn lại cuối phiên</Badge>
            )}
            {isRetryRound && <Badge variant="outline">Lượt ôn lại thẻ Quên</Badge>}
          </div>
          <CardTitle>{title}</CardTitle>
          {subtitle && <CardDescription>{subtitle}</CardDescription>}
          <CardAction>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setIsHelpOpen(true)}
                      aria-label="Mở bảng phím tắt (Phím ?)"
                    />
                  }
                >
                  <CircleHelpIcon />
                </TooltipTrigger>
                <TooltipContent>
                  Bảng phím tắt <Kbd>?</Kbd>
                </TooltipContent>
              </Tooltip>

              {onExit && (
                <Button type="button" variant="ghost" size="sm" onClick={onExit}>
                  {exitLabel}
                </Button>
              )}
            </div>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <Progress value={progressValue}>
            <ProgressLabel>
              Thẻ {currentIndex + 1} / {totalCount}
              {requeuedTotal > 0 ? ` (gồm ${requeuedTotal} lượt học lại)` : ''}
            </ProgressLabel>
            <ProgressValue>{() => `${progressPercent}%`}</ProgressValue>
          </Progress>

          {/* Thanh điều khiển chuột/cảm ứng tương đương 100% với phím tắt */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePrevHistory}
                      disabled={!canGoPrev}
                      aria-label="Xem lại thẻ đã chấm trước đó (Phím mũi tên trái)"
                    />
                  }
                >
                  <ChevronLeftIcon data-icon="inline-start" />
                  Trước
                  <Kbd>←</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  Xem lại thẻ trước đã chấm <Kbd>←</Kbd>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleNextHistory}
                      disabled={!canGoNext}
                      aria-label="Xem thẻ kế tiếp hoặc về thẻ hiện tại (Phím mũi tên phải)"
                    />
                  }
                >
                  Sau
                  <ChevronRightIcon data-icon="inline-end" />
                  <Kbd>→</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  Thẻ kế tiếp / Về thẻ hiện tại <Kbd>→</Kbd>
                </TooltipContent>
              </Tooltip>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-flashcard-flip=""
                      onClick={handleFlip}
                      aria-label={
                        displayedFlipped
                          ? 'Lật lại mặt trước (Phím Space hoặc Enter)'
                          : 'Lật thẻ xem đáp án (Phím Space hoặc Enter)'
                      }
                    />
                  }
                >
                  {displayedFlipped ? (
                    <>
                      <EyeOffIcon data-icon="inline-start" />
                      Úp thẻ
                    </>
                  ) : (
                    <>
                      <EyeIcon data-icon="inline-start" />
                      Lật thẻ
                    </>
                  )}
                  <Kbd>Space</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  {displayedFlipped ? 'Xem lại mặt trước' : 'Lật xem đáp án'} <Kbd>Space</Kbd> /{' '}
                  <Kbd>Enter</Kbd>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleUndo}
                      disabled={!canUndo}
                      aria-label="Hoàn tác lần chấm gần nhất (Phím Z hoặc Ctrl+Z)"
                    />
                  }
                >
                  <Undo2Icon data-icon="inline-start" />
                  Hoàn tác
                  <Kbd>Z</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  Hoàn tác lần chấm gần nhất <Kbd>Z</Kbd> / <Kbd>Ctrl + Z</Kbd>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          {historyEntry && historyViewIndex !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  Xem lại {historyViewIndex + 1} / {history.length}
                </Badge>
                <span className="font-medium text-foreground">
                  Đã chấm: {GRADE_META[historyEntry.grade].label} ({historyEntry.intervalLabel}) —
                  Chế độ chỉ xem, không chấm lại
                </span>
              </div>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={handleExitHistory}
                      aria-label="Thoát chế độ xem lại, quay về thẻ hiện tại (Phím Esc)"
                    />
                  }
                >
                  <CornerUpLeftIcon data-icon="inline-start" />
                  Quay về thẻ hiện tại
                  <Kbd>Esc</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  Thoát chế độ xem lại <Kbd>Esc</Kbd>
                </TooltipContent>
              </Tooltip>
            </div>
          )}

          <Separator />

          {/* Bề mặt thẻ: click/chạm để lật và lật lại, có hiệu ứng chuyển nhẹ tôn trọng prefers-reduced-motion */}
          <div
            role="button"
            tabIndex={0}
            data-flashcard-flip=""
            aria-pressed={displayedFlipped}
            aria-label={
              displayedFlipped
                ? `Thẻ ${getCardPrimaryText(displayedCard)} đang mở đáp án. Bấm hoặc nhấn Space để úp lại mặt trước.`
                : `Thẻ ${getCardPrimaryText(displayedCard)} mặt trước. Bấm hoặc nhấn Space để lật xem đáp án.`
            }
            onClick={handleFlip}
            className={cn(
              'group flex min-h-72 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border bg-muted/30 p-6 text-center transition-all duration-200 ease-out outline-none select-none hover:border-ring/40 hover:bg-muted/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 motion-reduce:transition-none sm:p-8',
              displayedFlipped && 'bg-muted/20'
            )}
          >
            <span
              className={cn(
                'font-semibold tracking-wide transition-transform duration-200 ease-out motion-reduce:transition-none',
                displayedCard.itemType === 'KANJI' ? 'text-6xl sm:text-7xl' : 'text-5xl sm:text-6xl'
              )}
            >
              {getCardPrimaryText(displayedCard)}
            </span>

            {!displayedFlipped ? (
              <div className="flex flex-col items-center gap-2.5">
                <p className="max-w-md text-sm text-muted-foreground">
                  Tự nhớ âm Hán Việt và nghĩa tiếng Việt, sau đó chạm vào thẻ hoặc nhấn{' '}
                  <Kbd>Space</Kbd> để kiểm tra.
                </p>
                <span className="inline-flex items-center gap-1.5 rounded-2xl border bg-background/80 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-xs transition-colors group-hover:bg-background">
                  <EyeIcon className="size-3.5" />
                  Chạm để lật mặt sau
                  <Kbd>Space</Kbd>
                </span>
              </div>
            ) : displayedCard.itemType === 'KANJI' ? (
              <div className="flex w-full max-w-xl animate-in flex-col gap-3 rounded-2xl border bg-card p-5 text-left shadow-xs duration-200 fade-in-0 zoom-in-95 motion-reduce:animate-none">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>{displayedCard.kanji.hanViet}</Badge>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedCard.kanji.radicals.map((rad) => (
                      <Badge key={rad.radicalId} variant={rad.isPrimary ? 'secondary' : 'outline'}>
                        {rad.symbol} · {rad.nameVi} ({rad.meaningVi})
                        {rad.isPrimary ? ' · Chính' : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
                <p className="text-base font-semibold">Nghĩa: {displayedCard.kanji.meaningVi}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Chiết tự: {displayedCard.kanji.mnemonic}
                </p>
              </div>
            ) : (
              <div className="flex w-full max-w-xl animate-in flex-col gap-3 rounded-2xl border bg-card p-5 text-left shadow-xs duration-200 fade-in-0 zoom-in-95 motion-reduce:animate-none">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{displayedCard.compound.hanViet}</Badge>
                  <Badge variant="outline">Từ ghép</Badge>
                </div>
                <p className="text-base font-semibold">Nghĩa: {displayedCard.compound.meaningVi}</p>
                {displayedCard.compound.note && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Giải thích: {displayedCard.compound.note}
                  </p>
                )}
              </div>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col items-stretch gap-3 border-t">
          {isReviewingHistory ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Bạn đang xem lại thẻ cũ. Dùng <Kbd>←</Kbd> / <Kbd>→</Kbd> để di chuyển hoặc{' '}
                <Kbd>Esc</Kbd> để quay về thẻ đang học.
              </span>
              <Button
                type="button"
                size="lg"
                onClick={handleExitHistory}
                aria-label="Quay về thẻ hiện tại để tiếp tục chấm (Phím Esc)"
              >
                <CornerUpLeftIcon data-icon="inline-start" />
                Quay về thẻ hiện tại
                <Kbd className="bg-primary-foreground/20 text-primary-foreground">Esc</Kbd>
              </Button>
            </div>
          ) : !isFlipped ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-muted-foreground">
                Lật thẻ trước khi tự chấm mức nhớ (<Kbd>1</Kbd>–<Kbd>4</Kbd> chỉ kích hoạt sau khi
                đã lật).
              </span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      size="lg"
                      data-flashcard-flip=""
                      onClick={handleFlip}
                      className="min-h-11 sm:min-w-48"
                      aria-label="Lật thẻ xem đáp án (Phím Space hoặc Enter)"
                    />
                  }
                >
                  <EyeIcon data-icon="inline-start" />
                  Lật thẻ xem đáp án
                  <Kbd className="bg-primary-foreground/20 text-primary-foreground">Space</Kbd>
                </TooltipTrigger>
                <TooltipContent>
                  Lật thẻ xem đáp án <Kbd>Space</Kbd> hoặc <Kbd>Enter</Kbd>
                </TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {GRADE_ORDER.map((grade) => {
                  const meta = GRADE_META[grade]
                  const nextInterval = intervals[grade]
                  return (
                    <Tooltip key={grade}>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleGrade(grade)}
                            aria-label={`Chấm ${meta.label} — ôn lại sau ${nextInterval} (Phím ${meta.shortcut})`}
                            className={cn(
                              'h-auto min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5',
                              meta.buttonClassName
                            )}
                          />
                        }
                      >
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                          {renderGradeIcon(grade)}
                          {meta.label}
                          <Kbd className="bg-background/70 text-current">{meta.shortcut}</Kbd>
                        </span>
                        <span className="text-xs font-normal opacity-85">{nextInterval}</span>
                      </TooltipTrigger>
                      <TooltipContent>
                        Chấm {meta.label} · Ôn tiếp sau {nextInterval} <Kbd>{meta.shortcut}</Kbd>
                      </TooltipContent>
                    </Tooltip>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Chọn <strong>Quên</strong> (<Kbd>1</Kbd>) sẽ lặp lại thẻ ở cuối phiên và lưu vào
                  Sổ từ sai.
                </span>

                {showRequeueHardToggle && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id={requeueSwitchId}
                      size="sm"
                      checked={requeueHardEnabled}
                      onCheckedChange={setRequeueHardEnabled}
                    />
                    <Label
                      htmlFor={requeueSwitchId}
                      className="cursor-pointer text-xs font-normal text-muted-foreground"
                    >
                      Lặp lại cả thẻ Khó trong phiên
                    </Label>
                  </div>
                )}
              </div>
            </div>
          )}
        </CardFooter>
      </Card>

      <FlashcardShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
    </>
  )
}
