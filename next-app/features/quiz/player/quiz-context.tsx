'use client'

import * as React from 'react'
import { toast } from 'sonner'

import { recordMistake } from '@/lib/mistakes/actions'
import type {
  MatchingPairItem,
  NormalizedQuizQuestion,
  QuizOption,
  QuizQuestionType,
} from '@/lib/quiz/types'

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const

export const QUESTION_TYPE_LABELS: Record<QuizQuestionType, string> = {
  KANJI_TO_HANVIET: 'Chữ Hán → Hán Việt',
  MEANING_TO_KANJI: 'Nghĩa → Chữ Hán',
  COMPOUND_TO_MEANING: 'Từ ghép → Nghĩa',
  FILL_BLANK_COMPOUND: 'Điền chữ khuyết',
  IDENTIFY_RADICAL: 'Soi bộ thủ',
  MATCHING_PAIRS: 'Nối cặp nhanh 4×4',
  GEMINI_CUSTOM: 'Bộ đề Gemini',
}

export type QuizMode = 'standard' | 'endless'

export interface AnswerRecord {
  question: NormalizedQuizQuestion
  selectedOptionId: string
  isCorrect: boolean
  mismatchedPairIds?: string[]
}

export function isQuestionLinkedToDb(question: NormalizedQuizQuestion): boolean {
  if (question.targetKanjiId || question.targetCompoundId) return true
  return Boolean(question.matchingPairs?.some((p) => p.targetKanjiId || p.targetCompoundId))
}

export interface QuizPlayerState {
  activeQuestions: NormalizedQuizQuestion[]
  currentQuestion: NormalizedQuizQuestion | null
  currentIndex: number
  totalCount: number
  isMatchingQuestion: boolean
  isReviewed: boolean
  selectedOptionId: string | null
  matchingCompleted: boolean
  hintOpen: boolean
  inspectedOptionIds: Set<string>
  answers: AnswerRecord[]
  isFinished: boolean
  isRetryRound: boolean
  isEndlessActive: boolean
  isExhausted: boolean
}

export interface QuizPlayerActions {
  handleOptionClick: (option: QuizOption) => void
  handleMatchingComplete: (mismatchedPairIds: string[]) => void
  syncMatchingItemMistake: (questionId: string, pair: MatchingPairItem) => Promise<void>
  handleNext: () => void
  handleStopEndless: () => void
  handleRetryMissed: () => void
  setHintOpen: (open: boolean) => void
}

export interface QuizPlayerMeta {
  title?: string
  subtitle?: string
  mode: QuizMode
  onRestartNewQuiz?: () => void
  restartNewQuizLabel: string
  onExit?: () => void
  exitLabel: string
}

export interface QuizContextValue {
  state: QuizPlayerState
  actions: QuizPlayerActions
  meta: QuizPlayerMeta
}

export const QuizContext = React.createContext<QuizContextValue | null>(null)

export function useQuizPlayer(): QuizContextValue {
  const ctx = React.use(QuizContext)
  if (!ctx) throw new Error('useQuizPlayer must be used inside <QuizPlayerProvider>.')
  return ctx
}

export interface QuizPlayerProviderProps {
  questions: NormalizedQuizQuestion[]
  title?: string
  subtitle?: string
  mode?: QuizMode
  onGenerateMore?: (nextBatchIndex: number) => NormalizedQuizQuestion[]
  onRestartNewQuiz?: () => void
  restartNewQuizLabel?: string
  onExit?: () => void
  exitLabel?: string
  children: React.ReactNode
}

export function QuizPlayerProvider({
  questions,
  title,
  subtitle,
  mode = 'standard',
  onGenerateMore,
  onRestartNewQuiz,
  restartNewQuizLabel = 'Tạo phiên luyện tập mới',
  onExit,
  exitLabel = 'Quay lại cấu hình',
  children,
}: QuizPlayerProviderProps) {
  const [prevQuestions, setPrevQuestions] = React.useState(questions)
  const [activeQuestions, setActiveQuestions] = React.useState(questions)
  const [isRetryRound, setIsRetryRound] = React.useState(false)
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [selectedOptionId, setSelectedOptionId] = React.useState<string | null>(null)
  const [matchingCompleted, setMatchingCompleted] = React.useState(false)
  const [hintOpen, setHintOpen] = React.useState(false)
  const [inspectedOptionIds, setInspectedOptionIds] = React.useState<Set<string>>(() => new Set())
  const [answers, setAnswers] = React.useState<AnswerRecord[]>([])
  const [isFinished, setIsFinished] = React.useState(false)
  const [nextBatchIndex, setNextBatchIndex] = React.useState(1)
  const [isExhausted, setIsExhausted] = React.useState(false)

  const recordedMistakeKeysRef = React.useRef<Set<string>>(new Set())

  const resetQuestionState = () => {
    setSelectedOptionId(null)
    setMatchingCompleted(false)
    setHintOpen(false)
    setInspectedOptionIds(new Set())
  }

  if (questions !== prevQuestions) {
    setPrevQuestions(questions)
    setActiveQuestions(questions)
    setIsRetryRound(false)
    setCurrentIndex(0)
    resetQuestionState()
    setAnswers([])
    setIsFinished(false)
    setNextBatchIndex(1)
    setIsExhausted(false)
  }

  React.useEffect(() => {
    recordedMistakeKeysRef.current.clear()
  }, [questions])

  const isEndlessActive = mode === 'endless' && !isRetryRound
  const totalCount = activeQuestions.length
  const currentQuestion = activeQuestions[currentIndex] ?? null
  const isMatchingQuestion = Boolean(
    currentQuestion?.questionType === 'MATCHING_PAIRS' && currentQuestion.matchingPairs?.length
  )
  const isReviewed = isMatchingQuestion ? matchingCompleted : selectedOptionId !== null

  const recordTargetMistake = React.useCallback(
    async (
      key: string,
      target: { kanjiId?: string; compoundId?: string; restrictToType?: 'KANJI' | 'COMPOUND' }
    ) => {
      if (isRetryRound || recordedMistakeKeysRef.current.has(key)) return
      const kanjiId =
        !target.restrictToType || target.restrictToType === 'KANJI' ? target.kanjiId : undefined
      const compoundId =
        !target.restrictToType || target.restrictToType === 'COMPOUND'
          ? target.compoundId
          : undefined
      if (!kanjiId && !compoundId) return

      recordedMistakeKeysRef.current.add(key)
      try {
        const result = await recordMistake(
          kanjiId ? { itemType: 'KANJI', kanjiId } : { itemType: 'COMPOUND', compoundId }
        )
        if (!result.ok) {
          recordedMistakeKeysRef.current.delete(key)
          toast.error(result.error)
        }
      } catch {
        recordedMistakeKeysRef.current.delete(key)
        toast.error(
          kanjiId
            ? 'Không thể cập nhật Sổ từ sai cho chữ Hán này.'
            : 'Không thể cập nhật Sổ từ sai cho từ ghép này.'
        )
      }
    },
    [isRetryRound]
  )

  const syncMatchingItemMistake = React.useCallback(
    (questionId: string, pair: MatchingPairItem) =>
      recordTargetMistake(`${questionId}::${pair.pairId}`, {
        kanjiId: pair.targetKanjiId,
        compoundId: pair.targetCompoundId,
        restrictToType: pair.itemType,
      }),
    [recordTargetMistake]
  )

  const handleMatchingComplete = React.useCallback(
    (mismatchedPairIds: string[]) => {
      if (matchingCompleted || !currentQuestion) return
      setMatchingCompleted(true)
      setAnswers((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedOptionId: 'matching',
          isCorrect: mismatchedPairIds.length === 0,
          mismatchedPairIds,
        },
      ])
    },
    [matchingCompleted, currentQuestion]
  )

  const handleOptionClick = React.useCallback(
    (option: QuizOption) => {
      if (!currentQuestion) return
      if (!isReviewed) {
        setSelectedOptionId(option.id)
        setAnswers((prev) => [
          ...prev,
          { question: currentQuestion, selectedOptionId: option.id, isCorrect: option.isCorrect },
        ])
        if (!option.isCorrect) {
          void recordTargetMistake(currentQuestion.id, {
            kanjiId: currentQuestion.targetKanjiId,
            compoundId: currentQuestion.targetCompoundId,
          })
        }
        return
      }
      if (option.isCorrect || option.id === selectedOptionId) return
      setInspectedOptionIds((prev) => {
        const next = new Set(prev)
        if (next.has(option.id)) next.delete(option.id)
        else next.add(option.id)
        return next
      })
    },
    [currentQuestion, isReviewed, selectedOptionId, recordTargetMistake]
  )

  const handleStopEndless = React.useCallback(() => {
    if (answers.length === 0 && onExit) return onExit()
    setIsFinished(true)
  }, [answers.length, onExit])

  const handleNext = React.useCallback(() => {
    const upcomingIndex = currentIndex + 1
    let replenished = false
    if (
      isEndlessActive &&
      !isExhausted &&
      onGenerateMore &&
      activeQuestions.length - upcomingIndex <= 3
    ) {
      const more = onGenerateMore(nextBatchIndex)
      if (more.length > 0) {
        setActiveQuestions((prev) => [...prev, ...more])
        setNextBatchIndex((prev) => prev + 1)
        replenished = true
      } else {
        setIsExhausted(true)
      }
    }
    if (upcomingIndex >= totalCount && !replenished) return setIsFinished(true)
    setCurrentIndex(upcomingIndex)
    resetQuestionState()
  }, [
    currentIndex,
    totalCount,
    isEndlessActive,
    isExhausted,
    onGenerateMore,
    activeQuestions.length,
    nextBatchIndex,
  ])

  const handleRetryMissed = React.useCallback(() => {
    const missedQuestions = answers.filter((item) => !item.isCorrect).map((item) => item.question)
    if (missedQuestions.length === 0) return
    setActiveQuestions(missedQuestions)
    setIsRetryRound(true)
    setCurrentIndex(0)
    resetQuestionState()
    setAnswers([])
    setIsFinished(false)
  }, [answers])

  const value: QuizContextValue = {
    state: {
      activeQuestions,
      currentQuestion,
      currentIndex,
      totalCount,
      isMatchingQuestion,
      isReviewed,
      selectedOptionId,
      matchingCompleted,
      hintOpen,
      inspectedOptionIds,
      answers,
      isFinished,
      isRetryRound,
      isEndlessActive,
      isExhausted,
    },
    actions: {
      handleOptionClick,
      handleMatchingComplete,
      syncMatchingItemMistake,
      handleNext,
      handleStopEndless,
      handleRetryMissed,
      setHintOpen,
    },
    meta: { title, subtitle, mode, onRestartNewQuiz, restartNewQuizLabel, onExit, exitLabel },
  }

  return <QuizContext value={value}>{children}</QuizContext>
}
