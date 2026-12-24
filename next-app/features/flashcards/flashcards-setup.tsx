'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertCircleIcon,
  BookOpenIcon,
  CalendarClockIcon,
  LayersIcon,
  PlayIcon,
  SparklesIcon,
} from 'lucide-react'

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
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  LearnedScopePicker,
  ScopePickerProvider,
  ScopeSummaryBadges,
} from '@/features/scope/scope-picker'
import type {
  ScopeSelectionActions,
  ScopeSelectionState,
} from '@/features/scope/use-scope-selection'
import type { FlashcardDeckMode, FlashcardStats } from '@/lib/flashcard/types'
import type { QuizWorkspaceData } from '@/lib/quiz/scope'

export type FlashcardScope = 'all' | 'lessons' | 'radical' | 'topic'

export const FLASHCARD_LIMIT_OPTIONS = [
  { value: '10', label: '10 thẻ' },
  { value: '20', label: '20 thẻ' },
  { value: '50', label: '50 thẻ' },
  { value: '0', label: 'Không giới hạn' },
] as const

export type FlashcardLimitValue = (typeof FLASHCARD_LIMIT_OPTIONS)[number]['value']

export function FlashcardsEmptyWorkspaceCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Flashcard lặp lại ngắt quãng</CardTitle>
        <CardDescription>
          Thẻ được lấy từ các chữ Hán đã đánh dấu Đã học và từ ghép chứa ít nhất một chữ đã học.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayersIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có chữ Hán nào được đánh dấu Đã học</EmptyTitle>
            <EmptyDescription>
              Hãy vào mục Học chữ mới để học và đánh dấu Đã học cho các chữ Hán trước khi lật thẻ.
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

export interface FlashcardsSetupProps {
  mode: FlashcardDeckMode
  onModeChange: (mode: FlashcardDeckMode) => void
  limit: FlashcardLimitValue
  onLimitChange: (limit: FlashcardLimitValue) => void
  stats: FlashcardStats
  workspace: QuizWorkspaceData
  scopeState: ScopeSelectionState<FlashcardScope>
  scopeActions: ScopeSelectionActions<FlashcardScope>
  scopedTotal: number
  limitNumber: number | null
  dueTotal: number
  noDueAnywhere: boolean
  emptyDue: boolean
  hasEmptyResult: boolean
  canStart: boolean
  isLoading: boolean
  startButtonRef: React.RefObject<HTMLButtonElement | null>
  onStart: () => void
  onSwitchToAllMode: () => void
}

export function FlashcardsSetup({
  mode,
  onModeChange,
  limit,
  onLimitChange,
  stats,
  workspace,
  scopeState,
  scopeActions,
  scopedTotal,
  limitNumber,
  dueTotal,
  noDueAnywhere,
  emptyDue,
  hasEmptyResult,
  canStart,
  isLoading,
  startButtonRef,
  onStart,
  onSwitchToAllMode,
}: FlashcardsSetupProps) {
  const modeField = (
    <Field>
      <FieldLabel id="flashcard-mode-label">
        Chế độ
        <span className="ml-auto hidden items-center gap-1 text-xs font-normal text-muted-foreground sm:inline-flex">
          <Kbd>D</Kbd> Đến hạn · <Kbd>A</Kbd> Tất cả
        </span>
      </FieldLabel>
      <ToggleGroup
        aria-labelledby="flashcard-mode-label"
        value={[mode]}
        onValueChange={(values) => {
          const next = values[0]
          if (next === 'due' || next === 'all') onModeChange(next)
        }}
        variant="outline"
        className="flex-wrap"
      >
        <ToggleGroupItem value="due" aria-keyshortcuts="D">
          <CalendarClockIcon />
          Đến hạn (SRS) · {dueTotal}
        </ToggleGroupItem>
        <ToggleGroupItem value="all" aria-keyshortcuts="A">
          <LayersIcon />
          Tất cả · {stats.learnedTotal}
        </ToggleGroupItem>
      </ToggleGroup>
      <FieldDescription>
        {mode === 'due'
          ? `Thẻ đã tới lịch ôn (${stats.dueCount}) cùng thẻ chưa từng ôn (${stats.newCount}) trong toàn bộ kho đã học.`
          : 'Ôn mọi thẻ trong phạm vi, kể cả thẻ chưa tới hạn; kết quả chấm vẫn cập nhật lịch SRS.'}
      </FieldDescription>
    </Field>
  )

  const limitField = (
    <Field>
      <FieldLabel id="flashcard-limit-label">Số thẻ tối đa</FieldLabel>
      <ToggleGroup
        aria-labelledby="flashcard-limit-label"
        value={[limit]}
        onValueChange={(values) => {
          const next = values[0] as FlashcardLimitValue | undefined
          if (next) onLimitChange(next)
        }}
        variant="outline"
        className="flex-wrap"
      >
        {FLASHCARD_LIMIT_OPTIONS.map((opt) => (
          <ToggleGroupItem key={opt.value} value={opt.value}>
            {opt.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Flashcard lặp lại ngắt quãng</CardTitle>
        <CardDescription>
          Lật thẻ, tự chấm Quên / Khó / Được / Dễ; lịch ôn kế tiếp được tính theo SRS (SM-2) và lưu
          lại cho lần sau.
        </CardDescription>
        <CardAction className="flex flex-wrap justify-end gap-2">
          <Badge variant={stats.dueCount > 0 ? 'default' : 'secondary'}>
            {stats.dueCount} đến hạn
          </Badge>
          <Badge variant="outline">{stats.newCount} thẻ mới</Badge>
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
          <LearnedScopePicker
            label="Phạm vi"
            labelId="flashcard-scope-label"
            beforeFields={modeField}
          >
            {limitField}
          </LearnedScopePicker>
          <ScopeSummaryBadges />
        </ScopePickerProvider>

        {scopedTotal === 0 && (
          <Alert>
            <AlertCircleIcon />
            <AlertTitle>Phạm vi đang chọn chưa có thẻ nào</AlertTitle>
            <AlertDescription>
              Hãy chọn thêm bài học, đổi bộ thủ/chủ đề hoặc chọn “Toàn bộ đã học”.
            </AlertDescription>
          </Alert>
        )}

        {scopedTotal > 0 && (emptyDue || hasEmptyResult) && (
          <Empty className="border p-8" aria-live="polite">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SparklesIcon />
              </EmptyMedia>
              <EmptyTitle>
                {emptyDue ? 'Không có thẻ nào đến hạn' : 'Không có thẻ nào phù hợp'}
              </EmptyTitle>
              <EmptyDescription>
                {emptyDue
                  ? noDueAnywhere
                    ? 'Bạn đã ôn xong mọi thẻ tới hạn. Có thể ôn lại “Tất cả” hoặc học thêm chữ mới để có thẻ mới.'
                    : 'Phạm vi này hiện không có thẻ đến hạn hay thẻ mới. Thử ôn “Tất cả” hoặc đổi phạm vi.'
                  : 'Không tìm thấy thẻ trong phạm vi này. Hãy đổi phạm vi hoặc học thêm chữ mới.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center">
              {mode === 'due' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onSwitchToAllMode}
                  aria-keyshortcuts="A"
                >
                  <LayersIcon data-icon="inline-start" />
                  Ôn “Tất cả”
                  <Kbd>A</Kbd>
                </Button>
              )}
              <Button variant="outline" render={<Link href="/learn" />} nativeButton={false}>
                <BookOpenIcon data-icon="inline-start" />
                Học chữ mới
              </Button>
            </EmptyContent>
          </Empty>
        )}

        <Separator />

        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          Trong phiên lật thẻ: <Kbd>Space</Kbd> lật thẻ · <Kbd>1</Kbd>–<Kbd>4</Kbd> chấm ·{' '}
          <Kbd>←</Kbd>/<Kbd>→</Kbd> xem lại · <Kbd>Z</Kbd> hoàn tác · <Kbd>?</Kbd> bảng phím tắt.
        </p>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
        <span className="text-xs text-muted-foreground">
          {mode === 'due'
            ? `Tối đa ${limitNumber ?? 'không giới hạn'} thẻ đến hạn/mới.`
            : `Tối đa ${limitNumber ? Math.min(limitNumber, scopedTotal) : scopedTotal} / ${scopedTotal} thẻ, xáo trộn ngẫu nhiên.`}
        </span>
        <Button
          ref={startButtonRef}
          type="button"
          disabled={!canStart}
          onClick={onStart}
          aria-keyshortcuts="Enter"
        >
          {isLoading ? <Spinner data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
          {isLoading ? 'Đang tải thẻ…' : 'Bắt đầu'}
          <Kbd className="bg-primary-foreground/20 text-primary-foreground">Enter</Kbd>
        </Button>
      </CardFooter>
    </Card>
  )
}
