'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertCircleIcon,
  BookOpenIcon,
  ClipboardCheckIcon,
  LayersIcon,
  PlayIcon,
  RotateCcwIcon,
} from 'lucide-react'

import {
  FlashcardPlayer,
  type FlashcardItem,
  type FlashcardSrsState,
} from '@/components/flashcard/flashcard-player'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ALL_DB_QUESTION_TYPES, DB_QUESTION_TYPE_OPTIONS } from '@/lib/quiz/constants'
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from '@/features/quiz/generators/eligibility'
import { generateDbQuizQuestions } from '@/features/quiz/generators/generate-db-quiz'
import { filterQuizScope, type QuizWorkspaceData } from '@/lib/quiz/scope'
import type { DbQuizQuestionType, NormalizedQuizQuestion } from '@/lib/quiz/types'

type ReviewScope = 'all' | 'lessons' | 'radical' | 'topic'
type ReviewMode = 'quiz' | 'flashcard'
type FlashcardFilter = 'all' | 'kanji' | 'compound'

const QUESTION_COUNTS = ['10', '20', '30'] as const

function shuffleItems<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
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
  const [scope, setScope] = React.useState<ReviewScope>('all')
  const [selectedLessonIds, setSelectedLessonIds] = React.useState<string[]>(() =>
    workspace.lessons[0] ? [workspace.lessons[0].id] : []
  )
  const [selectedRadicalId, setSelectedRadicalId] = React.useState<string>(
    () => workspace.radicals[0]?.id ?? ''
  )
  const [selectedTopicId, setSelectedTopicId] = React.useState<string>(
    () => workspace.topics[0]?.id ?? ''
  )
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

  const scopedData = React.useMemo(
    () =>
      filterQuizScope(workspace.kanjis, workspace.compounds, {
        source: scope,
        lessonIds: selectedLessonIds,
        radicalId: selectedRadicalId,
        topicId: selectedTopicId,
      }),
    [
      workspace.kanjis,
      workspace.compounds,
      scope,
      selectedLessonIds,
      selectedRadicalId,
      selectedTopicId,
    ]
  )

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

  const selectedRadical = workspace.radicals.find((r) => r.id === selectedRadicalId)
  const selectedTopic = workspace.topics.find((t) => t.id === selectedTopicId)

  const toggleLessonSelection = (lessonId: string, checked: boolean) => {
    setSelectedLessonIds((prev) => {
      if (checked) {
        return prev.includes(lessonId) ? prev : [...prev, lessonId]
      }
      return prev.filter((id) => id !== lessonId)
    })
  }

  const toggleQuestionType = (type: DbQuizQuestionType, checked: boolean) => {
    setSelectedTypes((prev) => {
      if (checked) {
        return prev.includes(type) ? prev : [...prev, type]
      }
      return prev.filter((item) => item !== type)
    })
  }

  const getScopeTitle = React.useCallback(() => {
    if (scope === 'all') return 'Toàn bộ chữ đã học'
    if (scope === 'lessons') {
      const codes = workspace.lessons
        .filter((l) => selectedLessonIds.includes(l.id))
        .map((l) => l.code)
      return codes.length > 0 ? `Bài ${codes.join(', ')}` : 'Theo bài học'
    }
    if (scope === 'radical' && selectedRadical) {
      return `Bộ ${selectedRadical.symbol} (${selectedRadical.nameVi})`
    }
    if (scope === 'topic' && selectedTopic) {
      return `Chủ đề: ${selectedTopic.name}`
    }
    return 'Phạm vi đã chọn'
  }, [scope, workspace.lessons, selectedLessonIds, selectedRadical, selectedTopic])

  const startQuizReview = React.useCallback(() => {
    const enabledTypes =
      activeAvailableTypes.length > 0 ? activeAvailableTypes : eligibility.availableTypes

    if (enabledTypes.length === 0) return

    const requestedCount = Number.parseInt(questionCount, 10) || 10
    const questions = generateDbQuizQuestions({
      targetKanjis: scopedData.kanjis,
      targetCompounds: scopedData.compounds,
      distractorKanjis: workspace.kanjis,
      distractorCompounds: workspace.compounds,
      allRadicals: workspace.allRadicals,
      enabledTypes,
      count: requestedCount,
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

  const buildFlashcards = React.useCallback((): FlashcardItem[] => {
    const cards: FlashcardItem[] = []
    if (flashcardFilter === 'all' || flashcardFilter === 'kanji') {
      for (const kanji of scopedData.kanjis) {
        const key = `kanji-${kanji.id}`
        cards.push({
          key,
          itemType: 'KANJI',
          kanji,
          srs: srsByKey[key] ?? null,
        })
      }
    }
    if (flashcardFilter === 'all' || flashcardFilter === 'compound') {
      for (const compound of scopedData.compounds) {
        const key = `compound-${compound.id}`
        cards.push({
          key,
          itemType: 'COMPOUND',
          compound,
          srs: srsByKey[key] ?? null,
        })
      }
    }
    return shuffleItems(cards)
  }, [flashcardFilter, scopedData.kanjis, scopedData.compounds, srsByKey])

  const startFlashcardReview = React.useCallback(() => {
    const cards = buildFlashcards()
    if (cards.length === 0) return

    setActiveFlashcardSession({
      cards,
      title: `Ôn bài (Lật thẻ) · ${getScopeTitle()}`,
      subtitle: `${cards.length} thẻ đã xáo trộn ngẫu nhiên`,
      sessionKey: Date.now(),
    })
  }, [buildFlashcards, getScopeTitle])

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
        onCardGraded={({ card, nextSrs }) => {
          setSrsByKey((prev) => ({
            ...prev,
            [card.key]: nextSrs,
          }))
        }}
        onCardUndone={({ card, restoredSrs }) => {
          setSrsByKey((prev) => {
            if (restoredSrs) {
              return { ...prev, [card.key]: restoredSrs }
            }
            const next = { ...prev }
            delete next[card.key]
            return next
          })
        }}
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
        <FieldGroup>
          <Field>
            <FieldLabel>Phạm vi ôn tập</FieldLabel>
            <ToggleGroup
              value={[scope]}
              onValueChange={(values) => {
                const next = values[0] as ReviewScope | undefined
                if (next) setScope(next)
              }}
              variant="outline"
              className="flex-wrap"
            >
              <ToggleGroupItem value="all">Toàn bộ đã học</ToggleGroupItem>
              <ToggleGroupItem value="lessons">Một hoặc nhiều bài học</ToggleGroupItem>
              <ToggleGroupItem value="radical">Theo bộ thủ</ToggleGroupItem>
              <ToggleGroupItem value="topic">Theo chủ đề</ToggleGroupItem>
            </ToggleGroup>
          </Field>

          {scope === 'lessons' && (
            <FieldSet>
              <FieldLegend variant="label">Chọn 1 hoặc nhiều bài học</FieldLegend>
              <FieldGroup className="grid gap-3 md:grid-cols-2">
                {workspace.lessons.map((lesson) => {
                  const checked = selectedLessonIds.includes(lesson.id)
                  return (
                    <FieldLabel key={lesson.id}>
                      <Field orientation="horizontal">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(val) => toggleLessonSelection(lesson.id, Boolean(val))}
                        />
                        <FieldContent>
                          <FieldTitle>
                            {lesson.code} — {lesson.title}
                          </FieldTitle>
                          <FieldDescription>{lesson.kanjiCount} chữ đã học</FieldDescription>
                        </FieldContent>
                      </Field>
                    </FieldLabel>
                  )
                })}
              </FieldGroup>
            </FieldSet>
          )}

          {scope === 'radical' && (
            <Field>
              <FieldLabel>Chọn bộ thủ (đã gộp biến thể về bộ gốc)</FieldLabel>
              <Select
                items={workspace.radicals.map((rad) => ({
                  value: rad.id,
                  label: `${rad.symbol} · Bộ ${rad.nameVi} (${rad.meaningVi}) — ${rad.kanjiCount} chữ đã học`,
                }))}
                value={selectedRadicalId}
                onValueChange={(val) => {
                  if (val) setSelectedRadicalId(val)
                }}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue>
                    {() =>
                      selectedRadical
                        ? `${selectedRadical.symbol} · Bộ ${selectedRadical.nameVi} (${selectedRadical.meaningVi}) — ${selectedRadical.kanjiCount} chữ đã học`
                        : 'Chọn bộ thủ...'
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {workspace.radicals.map((rad) => (
                      <SelectItem key={rad.id} value={rad.id}>
                        {rad.symbol} · Bộ {rad.nameVi} ({rad.meaningVi}) — {rad.kanjiCount} chữ đã
                        học
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}

          {scope === 'topic' && (
            <Field>
              <FieldLabel>Chọn chủ đề</FieldLabel>
              <Select
                items={workspace.topics.map((topic) => ({
                  value: topic.id,
                  label: `${topic.name} (${topic.kanjiCount} chữ đã học)`,
                }))}
                value={selectedTopicId}
                onValueChange={(val) => {
                  if (val) setSelectedTopicId(val)
                }}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue>
                    {() =>
                      selectedTopic
                        ? `${selectedTopic.name} (${selectedTopic.kanjiCount} chữ đã học)`
                        : 'Chọn chủ đề...'
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {workspace.topics.map((topic) => (
                      <SelectItem key={topic.id} value={topic.id}>
                        {topic.name} ({topic.kanjiCount} chữ đã học)
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </FieldGroup>

        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Trong phạm vi đang chọn có:</span>
          <Badge variant="secondary">{scopedData.kanjis.length} chữ đã học</Badge>
          <Badge variant="secondary">{scopedData.compounds.length} từ ghép liên kết</Badge>
        </div>

        <Separator />

        <Tabs
          value={mode}
          onValueChange={(val) => {
            if (val === 'quiz' || val === 'flashcard') {
              setMode(val)
            }
          }}
        >
          <TabsList>
            <TabsTrigger value="quiz">
              <ClipboardCheckIcon />
              Trắc nghiệm
            </TabsTrigger>
            <TabsTrigger value="flashcard">
              <LayersIcon />
              Lật thẻ (Flashcard)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="quiz" className="mt-4 flex flex-col gap-5">
            <Field>
              <FieldLabel>Số lượng câu hỏi tối đa</FieldLabel>
              <ToggleGroup
                value={[questionCount]}
                onValueChange={(values) => {
                  const next = values[0]
                  if (next) setQuestionCount(next)
                }}
                variant="outline"
              >
                {QUESTION_COUNTS.map((cnt) => (
                  <ToggleGroupItem key={cnt} value={cnt}>
                    {cnt} câu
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
                <AlertTitle>Một số dạng đề trắc nghiệm chưa đủ điều kiện</AlertTitle>
                <AlertDescription>
                  {!eligibility.canGenerateKanjiTypes && (
                    <p>
                      Dạng trắc nghiệm chữ Hán cần tối thiểu 4 chữ đã học trong phạm vi (hiện có{' '}
                      {scopedData.kanjis.length} chữ).
                    </p>
                  )}
                  {!eligibility.canGenerateCompoundType && (
                    <p>
                      Dạng Từ ghép → Nghĩa cần tối thiểu 4 từ ghép liên kết trong phạm vi (hiện có{' '}
                      {scopedData.compounds.length} từ).
                    </p>
                  )}
                  {!eligibility.canGenerateFillBlankType && (
                    <p>
                      Dạng Điền chữ khuyết cần tối thiểu 4 từ ghép liên kết có chữ Hán trong kho và
                      ít nhất 4 chữ Hán đã học.
                    </p>
                  )}
                  {!eligibility.canGenerateIdentifyRadicalType && (
                    <p>
                      Dạng Soi bộ thủ cần tối thiểu 4 chữ đã học và ít nhất 4 bộ thủ gốc khác nhau
                      trong kho.
                    </p>
                  )}
                  {!eligibility.canGenerateMatchingType && (
                    <p>
                      Dạng Nối cặp nhanh 4×4 cần tối thiểu 4 chữ đã học hoặc 4 từ ghép liên kết
                      trong phạm vi.
                    </p>
                  )}
                  <p>
                    Bạn có thể mở rộng phạm vi ôn, đánh dấu thêm chữ Đã học, hoặc chuyển sang tab
                    Lật thẻ (Flashcard).
                  </p>
                </AlertDescription>
              </Alert>
            )}

            {eligibility.availableTypes.length > 0 && (
              <FieldSet>
                <FieldLegend variant="label">Dạng câu hỏi ôn tập</FieldLegend>
                <FieldGroup className="gap-3">
                  {DB_QUESTION_TYPE_OPTIONS.filter((opt) =>
                    eligibility.availableTypes.includes(opt.id)
                  ).map((opt) => (
                    <FieldLabel key={opt.id}>
                      <Field orientation="horizontal">
                        <Checkbox
                          checked={selectedTypes.includes(opt.id)}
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
                  ))}
                </FieldGroup>
              </FieldSet>
            )}
          </TabsContent>

          <TabsContent value="flashcard" className="mt-4 flex flex-col gap-5">
            <Field>
              <FieldLabel>Loại thẻ muốn ôn</FieldLabel>
              <ToggleGroup
                value={[flashcardFilter]}
                onValueChange={(values) => {
                  const next = values[0] as FlashcardFilter | undefined
                  if (next) setFlashcardFilter(next)
                }}
                variant="outline"
                className="flex-wrap"
              >
                <ToggleGroupItem value="all">
                  Tất cả ({scopedData.kanjis.length + scopedData.compounds.length})
                </ToggleGroupItem>
                <ToggleGroupItem value="kanji">
                  Chỉ chữ Hán ({scopedData.kanjis.length})
                </ToggleGroupItem>
                <ToggleGroupItem value="compound">
                  Chỉ từ ghép ({scopedData.compounds.length})
                </ToggleGroupItem>
              </ToggleGroup>
              <FieldDescription>
                Thẻ được xáo trộn ngẫu nhiên, tự chấm 4 mức theo thuật toán lặp lại ngắt quãng SRS
                (SM-2) với phím tắt đầy đủ. Chọn Quên sẽ tự động ghi vào Sổ từ sai. Bạn cũng có thể
                sang mục{' '}
                <Link
                  href="/flashcards"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Flashcard SRS
                </Link>{' '}
                để chỉ ôn các thẻ đến hạn.
              </FieldDescription>
            </Field>
          </TabsContent>
        </Tabs>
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
