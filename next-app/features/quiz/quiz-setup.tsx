'use client'

import { AlertCircleIcon, PlayIcon } from 'lucide-react'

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
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  QuizSourceScopePicker,
  ScopePickerProvider,
  ScopeSummaryBadges,
} from '@/features/scope/scope-picker'
import type {
  MistakeScopePreselection,
  ScopeSelectionActions,
  ScopeSelectionState,
} from '@/features/scope/use-scope-selection'
import { DB_QUESTION_TYPE_OPTIONS } from '@/lib/quiz/constants'
import type { QuizWorkspaceData } from '@/lib/quiz/scope'
import type { DbQuizQuestionType, QuizEligibility } from '@/lib/quiz/types'

import { GeminiQuizPanel } from './gemini-quiz-panel'
import type { QuizSourceMode } from './resolve-quiz-search-params'

const QUESTION_COUNT_OPTIONS = [
  { value: '10', label: '10 câu' },
  { value: '20', label: '20 câu' },
  { value: '30', label: '30 câu' },
  { value: 'endless', label: 'Luyện vô hạn' },
] as const

export interface QuizSetupProps {
  workspace: QuizWorkspaceData
  scopeState: ScopeSelectionState<QuizSourceMode>
  scopeActions: ScopeSelectionActions<QuizSourceMode>
  initialMistakeSelection?: MistakeScopePreselection | null
  selectedQuizSetId: string
  onSelectedQuizSetIdChange: (id: string) => void
  geminiOrderMode: 'keep' | 'shuffle'
  onGeminiOrderModeChange: (mode: 'keep' | 'shuffle') => void
  questionCount: string
  onQuestionCountChange: (count: string) => void
  selectedTypes: DbQuizQuestionType[]
  onToggleQuestionType: (type: DbQuizQuestionType, checked: boolean) => void
  eligibility: QuizEligibility
  canStart: boolean
  onStartQuiz: () => void
}

export function QuizSetup({
  workspace,
  scopeState,
  scopeActions,
  initialMistakeSelection,
  selectedQuizSetId,
  onSelectedQuizSetIdChange,
  geminiOrderMode,
  onGeminiOrderModeChange,
  questionCount,
  onQuestionCountChange,
  selectedTypes,
  onToggleQuestionType,
  eligibility,
  canStart,
  onStartQuiz,
}: QuizSetupProps) {
  const { source: sourceMode, scopedData } = scopeState
  const isMistakes = sourceMode === 'mistakes'
  const hasHiddenTypes =
    !eligibility.canGenerateKanjiTypes ||
    !eligibility.canGenerateCompoundType ||
    !eligibility.canGenerateFillBlankType ||
    !eligibility.canGenerateIdentifyRadicalType ||
    !eligibility.canGenerateMatchingType

  return (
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
            lessonFolders: workspace.lessonFolders,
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
            {isMistakes && initialMistakeSelection && (
              <Alert>
                <AlertCircleIcon />
                <AlertTitle>
                  Luyện tập từ {initialMistakeSelection.mistakeIds.length} mục đã chọn trong Sổ từ
                  sai
                </AlertTitle>
                <AlertDescription>
                  Các mục đang chọn: {initialMistakeSelection.labels.join(', ')}. Khi số mục chọn ít
                  hơn 4, hệ thống tự dùng toàn kho làm phương án nhiễu.
                </AlertDescription>
              </Alert>
            )}

            {sourceMode === 'gemini' && (
              <GeminiQuizPanel
                quizSets={workspace.quizSets}
                selectedQuizSetId={selectedQuizSetId}
                onSelectedQuizSetIdChange={onSelectedQuizSetIdChange}
                orderMode={geminiOrderMode}
                onOrderModeChange={onGeminiOrderModeChange}
              />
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
                    if (values[0]) onQuestionCountChange(values[0])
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

              {hasHiddenTypes && (
                <Alert>
                  <AlertCircleIcon />
                  <AlertTitle>Một số dạng đề đang tạm ẩn</AlertTitle>
                  <AlertDescription>
                    {!eligibility.canGenerateKanjiTypes && (
                      <p>
                        Dạng câu hỏi chữ Hán (Chữ → Hán Việt, Nghĩa → Chữ) yêu cầu tối thiểu 4 chữ
                        Hán hợp lệ (hiện có {scopedData.kanjis.length} chữ trong phạm vi
                        {isMistakes ? ` / ${workspace.kanjis.length} chữ toàn kho` : ''}).
                      </p>
                    )}
                    {!eligibility.canGenerateCompoundType && (
                      <p>
                        Dạng Từ ghép → Nghĩa yêu cầu tối thiểu 4 từ ghép hợp lệ (hiện có{' '}
                        {scopedData.compounds.length} từ trong phạm vi
                        {isMistakes ? ` / ${workspace.compounds.length} từ toàn kho` : ''}).
                      </p>
                    )}
                    {!eligibility.canGenerateFillBlankType && (
                      <p>
                        Dạng Điền chữ khuyết cần tối thiểu {isMistakes ? '1' : '4'} từ ghép có chữ
                        Hán đã liên kết trong kho và ít nhất 4 chữ Hán toàn kho.
                      </p>
                    )}
                    {!eligibility.canGenerateIdentifyRadicalType && (
                      <p>
                        Dạng Soi bộ thủ cần tối thiểu {isMistakes ? '1' : '4'} chữ Hán có bộ thủ
                        chính và ít nhất 4 bộ thủ gốc khác nhau trong kho.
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
                    ).map((opt) => (
                      <FieldLabel key={opt.id}>
                        <Field orientation="horizontal">
                          <Checkbox
                            checked={selectedTypes.includes(opt.id)}
                            onCheckedChange={(checked) =>
                              onToggleQuestionType(opt.id, Boolean(checked))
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
        <Button type="button" disabled={!canStart} onClick={onStartQuiz}>
          <PlayIcon data-icon="inline-start" />
          Bắt đầu làm bài
        </Button>
      </CardFooter>
    </Card>
  )
}
