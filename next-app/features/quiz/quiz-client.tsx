'use client'

import * as React from 'react'
import Link from 'next/link'
import { ClipboardCheckIcon, FileJsonIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from '@/features/quiz/generators/eligibility'
import { adaptGeminiQuizSet } from '@/features/quiz/generators/gemini-adapter'
import { generateDbQuizQuestions } from '@/features/quiz/generators/generate-db-quiz'
import type { QuizMode } from '@/features/quiz/player/quiz-context'
import { QuizPlayer } from '@/features/quiz/player/quiz-player'
import { QuizSetup } from '@/features/quiz/quiz-setup'
import type { QuizSourceMode } from '@/features/quiz/resolve-quiz-search-params'
import {
  useScopeSelection,
  type MistakeScopePreselection,
} from '@/features/scope/use-scope-selection'
import { ALL_DB_QUESTION_TYPES } from '@/lib/quiz/constants'
import type { QuizWorkspaceData } from '@/lib/quiz/scope'
import type { DbQuizQuestionType, NormalizedQuizQuestion } from '@/lib/quiz/types'

export type { QuizSourceMode }
export type MistakePreselection = MistakeScopePreselection

interface QuizClientProps {
  workspace: QuizWorkspaceData
  initialSource: QuizSourceMode
  initialTargetId?: string
  initialMistakeSelection?: MistakePreselection | null
}

export function QuizClient({
  workspace,
  initialSource,
  initialTargetId,
  initialMistakeSelection,
}: QuizClientProps) {
  const {
    state: scopeState,
    actions: scopeActions,
    getScopeTitle,
  } = useScopeSelection<QuizSourceMode>({
    workspace,
    initialSource,
    initialTargetId,
    mistakeSelection: initialMistakeSelection,
  })
  const sourceMode = scopeState.source
  const { scopedData } = scopeState

  const [selectedQuizSetId, setSelectedQuizSetId] = React.useState<string>(() => {
    if (initialSource === 'gemini' && initialTargetId) return initialTargetId
    return workspace.quizSets[0]?.id ?? ''
  })
  const [geminiOrderMode, setGeminiOrderMode] = React.useState<'keep' | 'shuffle'>('keep')
  const [questionCount, setQuestionCount] = React.useState<string>('10')
  const [selectedTypes, setSelectedTypes] = React.useState<DbQuizQuestionType[]>(() => [
    ...ALL_DB_QUESTION_TYPES,
  ])

  const [activeSession, setActiveSession] = React.useState<{
    questions: NormalizedQuizQuestion[]
    title: string
    subtitle: string
    mode: QuizMode
    onGenerateMore?: (nextBatchIndex: number) => NormalizedQuizQuestion[]
    sessionKey: number
  } | null>(null)

  const eligibility = React.useMemo(
    () =>
      getQuizEligibility(
        buildQuizEligibilityInput({
          scopeKanjis: scopedData.kanjis,
          scopeCompounds: scopedData.compounds,
          allKanjis: workspace.kanjis,
          allCompounds: workspace.compounds,
          allRadicals: workspace.allRadicals,
          isMistakeDrill: sourceMode === 'mistakes',
        })
      ),
    [
      sourceMode,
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

  const selectedQuizSet = React.useMemo(
    () => workspace.quizSets.find((qs) => qs.id === selectedQuizSetId) ?? null,
    [workspace.quizSets, selectedQuizSetId]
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

  const buildSession = React.useCallback(() => {
    if (sourceMode === 'gemini') {
      if (!selectedQuizSet) return null
      const questions = adaptGeminiQuizSet(selectedQuizSet, {
        shuffleQuestions: geminiOrderMode === 'shuffle',
        shuffleOptions: false,
      })
      return {
        questions,
        title: selectedQuizSet.title,
        subtitle:
          geminiOrderMode === 'shuffle'
            ? `Bộ đề Gemini (${questions.length} câu · Xáo trộn ngẫu nhiên)`
            : `Bộ đề Gemini (${questions.length} câu · Giữ nguyên thứ tự gốc)`,
        mode: 'standard' as const,
      }
    }

    const enabledTypes =
      activeAvailableTypes.length > 0 ? activeAvailableTypes : eligibility.availableTypes
    if (enabledTypes.length === 0) return null

    const isEndless = questionCount === 'endless'
    const requestedCount = isEndless ? 10 : Number.parseInt(questionCount, 10) || 10

    const makeBatch = (batchIndex: number) =>
      generateDbQuizQuestions({
        targetKanjis: scopedData.kanjis,
        targetCompounds: scopedData.compounds,
        distractorKanjis: workspace.kanjis,
        distractorCompounds: workspace.compounds,
        allRadicals: workspace.allRadicals,
        enabledTypes,
        count: requestedCount,
        idPrefix: `b${batchIndex}-`,
      })

    const questions = makeBatch(0)

    return {
      questions,
      title: `Trắc nghiệm · ${getScopeTitle('Toàn bộ kho chữ')}`,
      subtitle: isEndless
        ? 'Chế độ Luyện vô hạn · Tự động ghi nhận lần sai đầu tiên vào Sổ từ sai'
        : `${questions.length} câu hỏi · Tự động ghi nhận lần sai đầu tiên vào Sổ từ sai`,
      mode: (isEndless ? 'endless' : 'standard') as QuizMode,
      onGenerateMore: isEndless ? makeBatch : undefined,
    }
  }, [
    sourceMode,
    selectedQuizSet,
    geminiOrderMode,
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

  const handleStartQuiz = () => {
    const built = buildSession()
    if (!built || built.questions.length === 0) return
    setActiveSession({ ...built, sessionKey: Date.now() })
  }

  if (activeSession) {
    return (
      <QuizPlayer
        key={activeSession.sessionKey}
        questions={activeSession.questions}
        title={activeSession.title}
        subtitle={activeSession.subtitle}
        mode={activeSession.mode}
        onGenerateMore={activeSession.onGenerateMore}
        onRestartNewQuiz={handleStartQuiz}
        restartNewQuizLabel="Tạo đề mới cùng cấu hình"
        onExit={() => setActiveSession(null)}
        exitLabel="Đổi cấu hình bài thi"
      />
    )
  }

  if (workspace.kanjis.length === 0 && workspace.quizSets.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Kiểm tra &amp; Luyện tập Trắc nghiệm</CardTitle>
          <CardDescription>
            Hỗ trợ câu hỏi tự sinh từ kho chữ Hán và các Bộ đề Gemini đã import.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardCheckIcon />
              </EmptyMedia>
              <EmptyTitle>Kho dữ liệu đang trống</EmptyTitle>
              <EmptyDescription>
                Hãy import ít nhất 4 chữ Hán hoặc một Bộ đề Gemini để bắt đầu luyện tập trắc nghiệm.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button render={<Link href="/import" />} nativeButton={false}>
                <FileJsonIcon data-icon="inline-start" />
                Đi tới Import dữ liệu AI
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    )
  }

  const canStart =
    sourceMode === 'gemini'
      ? Boolean(selectedQuizSet && selectedQuizSet.questions.length > 0)
      : activeAvailableTypes.length > 0

  return (
    <div className="flex flex-col gap-6">
      <QuizSetup
        workspace={workspace}
        scopeState={scopeState}
        scopeActions={scopeActions}
        initialMistakeSelection={initialMistakeSelection}
        selectedQuizSetId={selectedQuizSetId}
        onSelectedQuizSetIdChange={setSelectedQuizSetId}
        geminiOrderMode={geminiOrderMode}
        onGeminiOrderModeChange={setGeminiOrderMode}
        questionCount={questionCount}
        onQuestionCountChange={setQuestionCount}
        selectedTypes={selectedTypes}
        onToggleQuestionType={toggleQuestionType}
        eligibility={eligibility}
        canStart={canStart}
        onStartQuiz={handleStartQuiz}
      />
    </div>
  )
}
