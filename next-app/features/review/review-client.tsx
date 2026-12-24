'use client'

import * as React from 'react'
import Link from 'next/link'
import { BookOpenIcon, PlayIcon, RotateCcwIcon } from 'lucide-react'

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
import { Separator } from '@/components/ui/separator'
import {
  FlashcardPlayer,
  type FlashcardItem,
  type FlashcardSrsState,
} from '@/features/flashcards/player/flashcard-player'
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from '@/features/quiz/generators/eligibility'
import { generateDbQuizQuestions } from '@/features/quiz/generators/generate-db-quiz'
import { QuizPlayer } from '@/features/quiz/player/quiz-player'
import {
  ReviewModeTabs,
  type FlashcardFilter,
  type ReviewMode,
} from '@/features/review/review-mode-tabs'
import {
  LearnedScopePicker,
  ScopePickerProvider,
  ScopeSummaryBadges,
} from '@/features/scope/scope-picker'
import { useScopeSelection } from '@/features/scope/use-scope-selection'
import { ALL_DB_QUESTION_TYPES } from '@/lib/quiz/constants'
import type { QuizWorkspaceData } from '@/lib/quiz/scope'
import type { DbQuizQuestionType, NormalizedQuizQuestion } from '@/lib/quiz/types'

type ReviewScope = 'all' | 'lessons' | 'radical' | 'topic'

function shuffleItems<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function ReviewClient({
  workspace,
  initialSrsByKey = {},
}: {
  workspace: QuizWorkspaceData
  initialSrsByKey?: Record<string, FlashcardSrsState>
}) {
  const [srsByKey, setSrsByKey] = React.useState<Record<string, FlashcardSrsState>>(initialSrsByKey)
  const {
    state: scopeState,
    actions: scopeActions,
    getScopeTitle,
  } = useScopeSelection<ReviewScope>({ workspace, initialSource: 'all' })
  const [mode, setMode] = React.useState<ReviewMode>('quiz')
  const [questionCount, setQuestionCount] = React.useState<string>('10')
  const [selectedTypes, setSelectedTypes] = React.useState<DbQuizQuestionType[]>(() => [
    ...ALL_DB_QUESTION_TYPES,
  ])
  const [flashcardFilter, setFlashcardFilter] = React.useState<FlashcardFilter>('all')

  const [activeQuizSession, setActiveQuizSession] = React.useState<{
    questions: NormalizedQuizQuestion[]
    title: string
    subtitle: string
    sessionKey: number
  } | null>(null)
  const [activeFlashcardSession, setActiveFlashcardSession] = React.useState<{
    cards: FlashcardItem[]
    title: string
    subtitle: string
    sessionKey: number
  } | null>(null)

  const { scopedData } = scopeState

  const eligibility = React.useMemo(
    () =>
      getQuizEligibility(
        buildQuizEligibilityInput({
          scopeKanjis: scopedData.kanjis,
          scopeCompounds: scopedData.compounds,
          allKanjis: workspace.kanjis,
          allCompounds: workspace.compounds,
          allRadicals: workspace.allRadicals,
        })
      ),
    [
      scopedData.kanjis,
      scopedData.compounds,
      workspace.kanjis,
      workspace.compounds,
      workspace.allRadicals,
    ]
  )

  const activeAvailableTypes = React.useMemo(
    () => selectedTypes.filter((t) => eligibility.availableTypes.includes(t)),
    [selectedTypes, eligibility.availableTypes]
  )

  const toggleQuestionType = (type: DbQuizQuestionType, checked: boolean) => {
    setSelectedTypes((prev) =>
      checked
        ? prev.includes(type)
          ? prev
          : [...prev, type]
        : prev.filter((item) => item !== type)
    )
  }

  const startQuizReview = React.useCallback(() => {
    const enabledTypes =
      activeAvailableTypes.length > 0 ? activeAvailableTypes : eligibility.availableTypes
    if (enabledTypes.length === 0) return

    const questions = generateDbQuizQuestions({
      targetKanjis: scopedData.kanjis,
      targetCompounds: scopedData.compounds,
      distractorKanjis: workspace.kanjis,
      distractorCompounds: workspace.compounds,
      allRadicals: workspace.allRadicals,
      enabledTypes,
      count: Number.parseInt(questionCount, 10) || 10,
    })
    if (questions.length === 0) return

    setActiveQuizSession({
      questions,
      title: `Ôn bài (Trắc nghiệm) · ${getScopeTitle()}`,
      subtitle: `${questions.length} câu hỏi từ nguồn chữ đã học`,
      sessionKey: Date.now(),
    })
  }, [
    activeAvailableTypes,
    eligibility.availableTypes,
    questionCount,
    scopedData.kanjis,
    scopedData.compounds,
    workspace.kanjis,
    workspace.compounds,
    workspace.allRadicals,
    getScopeTitle,
  ])

  const startFlashcardReview = React.useCallback(() => {
    const cards: FlashcardItem[] = []
    if (flashcardFilter === 'all' || flashcardFilter === 'kanji') {
      for (const kanji of scopedData.kanjis) {
        const key = `kanji-${kanji.id}`
        cards.push({ key, itemType: 'KANJI', kanji, srs: srsByKey[key] ?? null })
      }
    }
    if (flashcardFilter === 'all' || flashcardFilter === 'compound') {
      for (const compound of scopedData.compounds) {
        const key = `compound-${compound.id}`
        cards.push({ key, itemType: 'COMPOUND', compound, srs: srsByKey[key] ?? null })
      }
    }
    const shuffled = shuffleItems(cards)
    if (shuffled.length === 0) return
    setActiveFlashcardSession({
      cards: shuffled,
      title: `Ôn bài (Lật thẻ) · ${getScopeTitle()}`,
      subtitle: `${shuffled.length} thẻ đã xáo trộn ngẫu nhiên`,
      sessionKey: Date.now(),
    })
  }, [flashcardFilter, scopedData.kanjis, scopedData.compounds, srsByKey, getScopeTitle])

  if (workspace.kanjis.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Chế độ Ôn bài tự do</CardTitle>
          <CardDescription>
            Chỉ lấy nguồn từ các chữ Hán đã đánh dấu Đã học và những từ ghép có chứa ít nhất một chữ
            đã học.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <RotateCcwIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có chữ Hán nào được đánh dấu Đã học</EmptyTitle>
              <EmptyDescription>
                Hãy vào mục Học chữ mới để học và đánh dấu Đã học cho các chữ Hán trước khi bắt đầu
                ôn bài.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button render={<Link href="/learn" />} nativeButton={false}>
                <BookOpenIcon data-icon="inline-start" />
                Đi tới Học chữ mới
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    )
  }

  if (activeQuizSession) {
    return (
      <QuizPlayer
        key={activeQuizSession.sessionKey}
        questions={activeQuizSession.questions}
        title={activeQuizSession.title}
        subtitle={activeQuizSession.subtitle}
        onRestartNewQuiz={startQuizReview}
        restartNewQuizLabel="Tạo lượt ôn trắc nghiệm mới"
        onExit={() => setActiveQuizSession(null)}
        exitLabel="Quay lại cấu hình Ôn bài"
      />
    )
  }

  if (activeFlashcardSession) {
    return (
      <FlashcardPlayer
        key={activeFlashcardSession.sessionKey}
        cards={activeFlashcardSession.cards}
        title={activeFlashcardSession.title}
        subtitle={activeFlashcardSession.subtitle}
        onRestartNewRound={startFlashcardReview}
        onExit={() => setActiveFlashcardSession(null)}
        onCardGraded={({ card, nextSrs }) =>
          setSrsByKey((prev) => ({ ...prev, [card.key]: nextSrs }))
        }
        onCardUndone={({ card, restoredSrs }) =>
          setSrsByKey((prev) => {
            if (restoredSrs) return { ...prev, [card.key]: restoredSrs }
            const next = { ...prev }
            delete next[card.key]
            return next
          })
        }
      />
    )
  }

  const flashcardPreviewCount =
    flashcardFilter === 'all'
      ? scopedData.kanjis.length + scopedData.compounds.length
      : flashcardFilter === 'kanji'
        ? scopedData.kanjis.length
        : scopedData.compounds.length

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chế độ Ôn bài tự do</CardTitle>
        <CardDescription>
          Chỉ lấy các chữ Hán đã đánh dấu Đã học và những từ ghép liên kết với ít nhất 1 chữ đã học.
        </CardDescription>
        <CardAction>
          <Badge variant="outline">
            Đã học: {workspace.kanjis.length} chữ · {workspace.compounds.length} từ ghép
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <ScopePickerProvider
          state={scopeState}
          actions={scopeActions}
          meta={{
            lessons: workspace.lessons,
            lessonFolders: workspace.lessonFolders,
            radicals: workspace.radicals,
            topics: workspace.topics,
            unitNoun: 'chữ đã học',
          }}
        >
          <LearnedScopePicker label="Phạm vi ôn tập" />
          <ScopeSummaryBadges />
        </ScopePickerProvider>

        <Separator />

        <ReviewModeTabs
          mode={mode}
          onModeChange={setMode}
          questionCount={questionCount}
          onQuestionCountChange={setQuestionCount}
          selectedTypes={selectedTypes}
          onToggleQuestionType={toggleQuestionType}
          eligibility={eligibility}
          scopeKanjiCount={scopedData.kanjis.length}
          scopeCompoundCount={scopedData.compounds.length}
          flashcardFilter={flashcardFilter}
          onFlashcardFilterChange={setFlashcardFilter}
        />
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
        <span className="text-xs text-muted-foreground">
          Ôn bài tự do không áp đặt lịch SRS cố định.
        </span>
        {mode === 'quiz' ? (
          <Button
            type="button"
            disabled={activeAvailableTypes.length === 0}
            onClick={startQuizReview}
          >
            <PlayIcon data-icon="inline-start" />
            Bắt đầu Ôn trắc nghiệm
          </Button>
        ) : (
          <Button
            type="button"
            disabled={flashcardPreviewCount === 0}
            onClick={startFlashcardReview}
          >
            <PlayIcon data-icon="inline-start" />
            Bắt đầu Lật thẻ ({flashcardPreviewCount} thẻ)
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
