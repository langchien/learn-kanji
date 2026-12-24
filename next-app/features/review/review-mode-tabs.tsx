'use client'

import Link from 'next/link'
import { AlertCircleIcon, ClipboardCheckIcon, LayersIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DB_QUESTION_TYPE_OPTIONS } from '@/lib/quiz/constants'
import type { DbQuizQuestionType, QuizEligibility } from '@/lib/quiz/types'

export type ReviewMode = 'quiz' | 'flashcard'
export type FlashcardFilter = 'all' | 'kanji' | 'compound'

const QUESTION_COUNTS = ['10', '20', '30'] as const

export interface ReviewModeTabsProps {
  mode: ReviewMode
  onModeChange: (mode: ReviewMode) => void
  questionCount: string
  onQuestionCountChange: (count: string) => void
  selectedTypes: DbQuizQuestionType[]
  onToggleQuestionType: (type: DbQuizQuestionType, checked: boolean) => void
  eligibility: QuizEligibility
  scopeKanjiCount: number
  scopeCompoundCount: number
  flashcardFilter: FlashcardFilter
  onFlashcardFilterChange: (filter: FlashcardFilter) => void
}

export function ReviewModeTabs({
  mode,
  onModeChange,
  questionCount,
  onQuestionCountChange,
  selectedTypes,
  onToggleQuestionType,
  eligibility,
  scopeKanjiCount,
  scopeCompoundCount,
  flashcardFilter,
  onFlashcardFilterChange,
}: ReviewModeTabsProps) {
  const hasMissingEligibility =
    !eligibility.canGenerateKanjiTypes ||
    !eligibility.canGenerateCompoundType ||
    !eligibility.canGenerateFillBlankType ||
    !eligibility.canGenerateIdentifyRadicalType ||
    !eligibility.canGenerateMatchingType

  return (
    <Tabs
      value={mode}
      onValueChange={(val) => {
        if (val === 'quiz' || val === 'flashcard') {
          onModeChange(val)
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
              if (next) onQuestionCountChange(next)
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

        {hasMissingEligibility && (
          <Alert>
            <AlertCircleIcon />
            <AlertTitle>Một số dạng đề trắc nghiệm chưa đủ điều kiện</AlertTitle>
            <AlertDescription>
              {!eligibility.canGenerateKanjiTypes && (
                <p>
                  Dạng trắc nghiệm chữ Hán cần tối thiểu 4 chữ đã học trong phạm vi (hiện có{' '}
                  {scopeKanjiCount} chữ).
                </p>
              )}
              {!eligibility.canGenerateCompoundType && (
                <p>
                  Dạng Từ ghép → Nghĩa cần tối thiểu 4 từ ghép liên kết trong phạm vi (hiện có{' '}
                  {scopeCompoundCount} từ).
                </p>
              )}
              {!eligibility.canGenerateFillBlankType && (
                <p>
                  Dạng Điền chữ khuyết cần tối thiểu 4 từ ghép liên kết có chữ Hán trong kho và ít
                  nhất 4 chữ Hán đã học.
                </p>
              )}
              {!eligibility.canGenerateIdentifyRadicalType && (
                <p>
                  Dạng Soi bộ thủ cần tối thiểu 4 chữ đã học và ít nhất 4 bộ thủ gốc khác nhau trong
                  kho.
                </p>
              )}
              {!eligibility.canGenerateMatchingType && (
                <p>
                  Dạng Nối cặp nhanh 4×4 cần tối thiểu 4 chữ đã học hoặc 4 từ ghép liên kết trong
                  phạm vi.
                </p>
              )}
              <p>
                Bạn có thể mở rộng phạm vi ôn, đánh dấu thêm chữ Đã học, hoặc chuyển sang tab Lật
                thẻ (Flashcard).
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
                      onCheckedChange={(checked) => onToggleQuestionType(opt.id, Boolean(checked))}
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
              if (next) onFlashcardFilterChange(next)
            }}
            variant="outline"
            className="flex-wrap"
          >
            <ToggleGroupItem value="all">
              Tất cả ({scopeKanjiCount + scopeCompoundCount})
            </ToggleGroupItem>
            <ToggleGroupItem value="kanji">Chỉ chữ Hán ({scopeKanjiCount})</ToggleGroupItem>
            <ToggleGroupItem value="compound">Chỉ từ ghép ({scopeCompoundCount})</ToggleGroupItem>
          </ToggleGroup>
          <FieldDescription>
            Thẻ được xáo trộn ngẫu nhiên, tự chấm 4 mức theo thuật toán lặp lại ngắt quãng SRS
            (SM-2) với phím tắt đầy đủ. Chọn Quên sẽ tự động ghi vào Sổ từ sai. Bạn cũng có thể sang
            mục{' '}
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
  )
}
