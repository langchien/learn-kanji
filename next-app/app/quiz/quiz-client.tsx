'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertCircleIcon,
  ClipboardCheckIcon,
  FileJsonIcon,
  PlayIcon,
  ShuffleIcon,
  SparklesIcon,
} from 'lucide-react'

import { QuizPlayer } from '@/components/quiz-player'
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
import { Checkbox } from '@/components/ui/checkbox'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from '@/features/quiz/generators/eligibility'
import { adaptGeminiQuizSet } from '@/features/quiz/generators/gemini-adapter'
import { generateDbQuizQuestions } from '@/features/quiz/generators/generate-db-quiz'
import {
  QuizSourceScopePicker,
  ScopePickerProvider,
  ScopeSummaryBadges,
} from '@/features/scope/scope-picker'
import {
  useScopeSelection,
  type MistakeScopePreselection,
} from '@/features/scope/use-scope-selection'
import { ALL_DB_QUESTION_TYPES, DB_QUESTION_TYPE_OPTIONS } from '@/lib/quiz/constants'
import type { QuizWorkspaceData } from '@/lib/quiz/scope'
import type { DbQuizQuestionType, NormalizedQuizQuestion } from '@/lib/quiz/types'

export type QuizSourceMode = 'all' | 'lesson' | 'radical' | 'topic' | 'gemini' | 'mistakes'

export type MistakePreselection = MistakeScopePreselection

interface QuizClientProps {
  workspace: QuizWorkspaceData
  initialSource: QuizSourceMode
  initialTargetId?: string
  initialMistakeSelection?: MistakePreselection | null
}

const QUESTION_COUNT_OPTIONS = [
  { value: '10', label: '10 câu' },
  { value: '20', label: '20 câu' },
  { value: '30', label: '30 câu' },
  { value: 'endless', label: 'Luyện vô hạn' },
] as const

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
    endlessMode: boolean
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
    setSelectedTypes((prev) => {
      if (checked) {
        return prev.includes(type) ? prev : [...prev, type]
      }
      return prev.filter((item) => item !== type)
    })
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
        endlessMode: false,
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
      endlessMode: isEndless,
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
    setActiveSession({
      ...built,
      sessionKey: Date.now(),
    })
  }

  if (activeSession) {
    return (
      <QuizPlayer
        key={activeSession.sessionKey}
        questions={activeSession.questions}
        title={activeSession.title}
        subtitle={activeSession.subtitle}
        endlessMode={activeSession.endlessMode}
        onGenerateMore={activeSession.onGenerateMore}
        onRestartNewQuiz={handleStartQuiz}
        restartNewQuizLabel="Tạo đề mới cùng cấu hình"
        onExit={() => setActiveSession(null)}
        exitLabel="Đổi cấu hình bài thi"
      />
    )
  }

  const isDbEmpty = workspace.kanjis.length === 0 && workspace.quizSets.length === 0

  if (isDbEmpty) {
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
      <Card>
        <CardHeader>
          <CardTitle>Cấu hình phiên Trắc nghiệm</CardTitle>
          <CardDescription>
            Chọn nguồn câu hỏi từ kho chữ hoặc Bộ đề Gemini, số lượng câu và các dạng đề muốn luyện.
          </CardDescription>
          <CardAction>
            <Badge variant="outline">
              Kho hiện có: {workspace.kanjis.length} chữ · {workspace.compounds.length} từ ghép
            </Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <ScopePickerProvider
            state={scopeState}
            actions={scopeActions}
            meta={{
              lessons: workspace.lessons,
              radicals: workspace.radicals,
              topics: workspace.topics,
              unitNoun: 'chữ',
            }}
          >
            <QuizSourceScopePicker
              label="Nguồn câu hỏi"
              mistakeOption={
                initialMistakeSelection
                  ? { label: `Từ Sổ từ sai (${initialMistakeSelection.mistakeIds.length})` }
                  : undefined
              }
            >
              {sourceMode === 'mistakes' && initialMistakeSelection && (
                <Alert>
                  <AlertCircleIcon />
                  <AlertTitle>
                    Luyện tập từ {initialMistakeSelection.mistakeIds.length} mục đã chọn trong Sổ từ
                    sai
                  </AlertTitle>
                  <AlertDescription>
                    Các mục đang chọn: {initialMistakeSelection.labels.join(', ')}. Khi số mục chọn
                    ít hơn 4, hệ thống tự dùng toàn kho làm phương án nhiễu.
                  </AlertDescription>
                </Alert>
              )}

              {sourceMode === 'gemini' && (
                <div className="flex flex-col gap-4">
                  {workspace.quizSets.length > 0 ? (
                    <>
                      <Field>
                        <FieldLabel>Chọn Bộ đề Gemini đã lưu</FieldLabel>
                        <Select
                          items={workspace.quizSets.map((qs) => ({
                            value: qs.id,
                            label: `${qs.title} (${qs.questions.length} câu)`,
                          }))}
                          value={selectedQuizSetId}
                          onValueChange={(val) => {
                            if (val) setSelectedQuizSetId(val)
                          }}
                        >
                          <SelectTrigger className="w-full max-w-lg">
                            <SelectValue>
                              {() =>
                                selectedQuizSet
                                  ? `${selectedQuizSet.title} (${selectedQuizSet.questions.length} câu)`
                                  : 'Chọn Bộ đề Gemini...'
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {workspace.quizSets.map((qs) => (
                                <SelectItem key={qs.id} value={qs.id}>
                                  {qs.title} ({qs.questions.length} câu)
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>

                      {selectedQuizSet && (
                        <div className="flex flex-col gap-3 rounded-2xl border bg-muted/30 p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">
                              {selectedQuizSet.questions.length} câu hỏi
                            </Badge>
                            {selectedQuizSet.lessonCode && (
                              <Badge variant="outline">Bài {selectedQuizSet.lessonCode}</Badge>
                            )}
                            {selectedQuizSet.tags.map((tag) => (
                              <Badge key={tag} variant="outline">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                          {selectedQuizSet.description && (
                            <p className="text-sm text-muted-foreground">
                              {selectedQuizSet.description}
                            </p>
                          )}
                        </div>
                      )}

                      <Field>
                        <FieldLabel>Thứ tự câu hỏi</FieldLabel>
                        <ToggleGroup
                          value={[geminiOrderMode]}
                          onValueChange={(values) => {
                            const next = values[0] as 'keep' | 'shuffle' | undefined
                            if (next) setGeminiOrderMode(next)
                          }}
                          variant="outline"
                        >
                          <ToggleGroupItem value="keep">Giữ nguyên thứ tự gốc</ToggleGroupItem>
                          <ToggleGroupItem value="shuffle">
                            <ShuffleIcon data-icon="inline-start" />
                            Xáo trộn ngẫu nhiên
                          </ToggleGroupItem>
                        </ToggleGroup>
                      </Field>
                    </>
                  ) : (
                    <Empty className="border">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <SparklesIcon />
                        </EmptyMedia>
                        <EmptyTitle>Chưa có Bộ đề Gemini nào</EmptyTitle>
                        <EmptyDescription>
                          Bạn có thể import Bộ đề Quiz từ Gemini Web tại trang Import để làm bài
                          trực tiếp tại đây.
                        </EmptyDescription>
                      </EmptyHeader>
                      <EmptyContent>
                        <Button
                          variant="outline"
                          render={<Link href="/import" />}
                          nativeButton={false}
                        >
                          <FileJsonIcon data-icon="inline-start" />
                          Đi tới Import Bộ đề Gemini
                        </Button>
                      </EmptyContent>
                    </Empty>
                  )}
                </div>
              )}
            </QuizSourceScopePicker>

            {sourceMode !== 'gemini' && (
              <>
                <Separator />

                <ScopeSummaryBadges
                  label="Phạm vi hiện tại có:"
                  kanjiLabel="chữ Hán"
                  compoundLabel="từ ghép"
                />

              <Field>
                <FieldLabel>Số lượng câu hỏi tối đa</FieldLabel>
                <ToggleGroup
                  value={[questionCount]}
                  onValueChange={(values) => {
                    const next = values[0]
                    if (next) setQuestionCount(next)
                  }}
                  variant="outline"
                  className="flex-wrap"
                >
                  {QUESTION_COUNT_OPTIONS.map((opt) => (
                    <ToggleGroupItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>

              {(!eligibility.canGenerateKanjiTypes ||
                !eligibility.canGenerateCompoundType ||
                !eligibility.canGenerateFillBlankType ||
                !eligibility.canGenerateIdentifyRadicalType ||
                !eligibility.canGenerateMatchingType) && (
                <Alert>
                  <AlertCircleIcon />
                  <AlertTitle>Một số dạng đề đang tạm ẩn</AlertTitle>
                  <AlertDescription>
                    {!eligibility.canGenerateKanjiTypes && (
                      <p>
                        Dạng câu hỏi chữ Hán (Chữ → Hán Việt, Nghĩa → Chữ) yêu cầu tối thiểu 4 chữ
                        Hán hợp lệ (hiện có {scopedData.kanjis.length} chữ trong phạm vi
                        {sourceMode === 'mistakes'
                          ? ` / ${workspace.kanjis.length} chữ toàn kho`
                          : ''}
                        ).
                      </p>
                    )}
                    {!eligibility.canGenerateCompoundType && (
                      <p>
                        Dạng Từ ghép → Nghĩa yêu cầu tối thiểu 4 từ ghép hợp lệ (hiện có{' '}
                        {scopedData.compounds.length} từ trong phạm vi
                        {sourceMode === 'mistakes'
                          ? ` / ${workspace.compounds.length} từ toàn kho`
                          : ''}
                        ).
                      </p>
                    )}
                    {!eligibility.canGenerateFillBlankType && (
                      <p>
                        Dạng Điền chữ khuyết cần tối thiểu {sourceMode === 'mistakes' ? '1' : '4'}{' '}
                        từ ghép có chữ Hán đã liên kết trong kho và ít nhất 4 chữ Hán toàn kho.
                      </p>
                    )}
                    {!eligibility.canGenerateIdentifyRadicalType && (
                      <p>
                        Dạng Soi bộ thủ cần tối thiểu {sourceMode === 'mistakes' ? '1' : '4'} chữ
                        Hán có bộ thủ chính và ít nhất 4 bộ thủ gốc khác nhau trong kho.
                      </p>
                    )}
                    {!eligibility.canGenerateMatchingType && (
                      <p>
                        Dạng Nối cặp nhanh 4×4 cần tối thiểu 4 chữ Hán hoặc 4 từ ghép trong phạm vi
                        đã chọn.
                      </p>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {eligibility.availableTypes.length > 0 && (
                <FieldSet>
                  <FieldLegend variant="label">Chọn dạng câu hỏi muốn luyện</FieldLegend>
                  <FieldGroup className="gap-3">
                    {DB_QUESTION_TYPE_OPTIONS.filter((opt) =>
                      eligibility.availableTypes.includes(opt.id)
                    ).map((opt) => {
                      const isChecked = selectedTypes.includes(opt.id)
                      return (
                        <FieldLabel key={opt.id}>
                          <Field orientation="horizontal">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(checked) =>
                                toggleQuestionType(opt.id, Boolean(checked))
                              }
                            />
                            <FieldContent>
                              <FieldTitle>{opt.title}</FieldTitle>
                              <FieldDescription>{opt.description}</FieldDescription>
                            </FieldContent>
                          </Field>
                        </FieldLabel>
                      )
                    })}
                  </FieldGroup>
                </FieldSet>
              )}
            </>
          )}
          </ScopePickerProvider>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
          <span className="text-xs text-muted-foreground">
            {sourceMode === 'gemini'
              ? 'Mỗi câu sai có liên kết kho sẽ tự động ghi vào Sổ từ sai.'
              : 'Gợi ý (Hint) ẩn mặc định và không trừ điểm khi mở xem.'}
          </span>
          <Button type="button" disabled={!canStart} onClick={handleStartQuiz}>
            <PlayIcon data-icon="inline-start" />
            Bắt đầu làm bài
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
