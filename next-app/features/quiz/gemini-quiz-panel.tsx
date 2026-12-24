'use client'

import Link from 'next/link'
import { FileJsonIcon, ShuffleIcon, SparklesIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { QuizSetOption } from '@/lib/quiz/scope'

export interface GeminiQuizPanelProps {
  quizSets: QuizSetOption[]
  selectedQuizSetId: string
  onSelectedQuizSetIdChange: (id: string) => void
  orderMode: 'keep' | 'shuffle'
  onOrderModeChange: (mode: 'keep' | 'shuffle') => void
}

export function GeminiQuizPanel({
  quizSets,
  selectedQuizSetId,
  onSelectedQuizSetIdChange,
  orderMode,
  onOrderModeChange,
}: GeminiQuizPanelProps) {
  const selectedQuizSet = quizSets.find((qs) => qs.id === selectedQuizSetId) ?? null

  if (quizSets.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SparklesIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có Bộ đề Gemini nào</EmptyTitle>
            <EmptyDescription>
              Bạn có thể import Bộ đề Quiz từ Gemini Web tại trang Import để làm bài trực tiếp tại
              đây.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" render={<Link href="/import" />} nativeButton={false}>
              <FileJsonIcon data-icon="inline-start" />
              Đi tới Import Bộ đề Gemini
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  const selectItems = quizSets.map((qs) => ({
    value: qs.id,
    label: `${qs.title} (${qs.questions.length} câu)`,
  }))

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel>Chọn Bộ đề Gemini đã lưu</FieldLabel>
        <Select
          items={selectItems}
          value={selectedQuizSetId}
          onValueChange={(val) => {
            if (val) onSelectedQuizSetIdChange(val)
          }}
        >
          <SelectTrigger className="w-full max-w-lg" aria-label="Chọn Bộ đề Gemini đã lưu">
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
              {quizSets.map((qs) => (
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
            <Badge variant="secondary">{selectedQuizSet.questions.length} câu hỏi</Badge>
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
            <p className="text-sm text-muted-foreground">{selectedQuizSet.description}</p>
          )}
        </div>
      )}

      <Field>
        <FieldLabel>Thứ tự câu hỏi</FieldLabel>
        <ToggleGroup
          value={[orderMode]}
          onValueChange={(values) => {
            const next = values[0] as 'keep' | 'shuffle' | undefined
            if (next) onOrderModeChange(next)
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
    </div>
  )
}
