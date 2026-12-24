'use client'

import * as React from 'react'

import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle,
} from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { QuizLessonOption, QuizRadicalOption, QuizTopicOption } from '@/lib/quiz/scope'
import {
  ScopePickerContext, useScopePickerContext,
  type ScopePickerContextValue, type ScopePickerMeta, type ScopeSelectionActions,
  type ScopeSelectionState, type ScopeSource,
} from './use-scope-selection'

type ScopeOption = { value: ScopeSource; label: string }

const QUIZ_BASE_OPTIONS: readonly ScopeOption[] = [
  { value: 'all', label: 'Tất cả kho' },
  { value: 'lesson', label: 'Theo bài học' },
  { value: 'radical', label: 'Theo bộ thủ' },
  { value: 'topic', label: 'Theo chủ đề' },
  { value: 'gemini', label: 'Bộ đề Gemini' },
]

const fmtLesson = (l: QuizLessonOption, u: string) => `${l.code} — ${l.title} (${l.kanjiCount} ${u})`
const fmtRadical = (r: QuizRadicalOption, u: string) => `${r.symbol} · Bộ ${r.nameVi} (${r.meaningVi}) — ${r.kanjiCount} ${u}`
const fmtTopic = (t: QuizTopicOption, u: string) => `${t.name} (${t.kanjiCount} ${u})`

type SelectFieldProps = {
  label: string; placeholder: string; emptyMessage: string
  items: { value: string; label: string }[]; value: string; selectedLabel?: string; onValueChange: (v: string) => void
}

function ScopeSelectField(p: SelectFieldProps) {
  return (
    <Field>
      <FieldLabel>{p.label}</FieldLabel>
      {p.items.length > 0 ? (
        <Select items={p.items} value={p.value} onValueChange={(v) => v && p.onValueChange(v)}>
          <SelectTrigger className="w-full max-w-md" aria-label={p.label}>
            <SelectValue>{() => p.selectedLabel ?? p.placeholder}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {p.items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      ) : (
        <FieldDescription>{p.emptyMessage}</FieldDescription>
      )}
    </Field>
  )
}

export function ScopePickerProvider<TSource extends ScopeSource>({
  state, actions, meta, children,
}: {
  state: ScopeSelectionState<TSource>; actions: ScopeSelectionActions<TSource>
  meta: ScopePickerMeta; children: React.ReactNode
}) {
  const setSource = React.useCallback((next: ScopeSource) => actions.setSource(next as TSource), [actions])
  const value = React.useMemo<ScopePickerContextValue>(
    () => ({ state, actions: { ...actions, setSource }, meta }),
    [state, actions, setSource, meta]
  )
  return <ScopePickerContext value={value}>{children}</ScopePickerContext>
}

export function ScopeSourceToggle({
  label,
  labelId,
  options,
}: {
  label: string
  labelId?: string
  options: readonly ScopeOption[]
}) {
  const { state, actions } = useScopePickerContext()
  return (
    <Field>
      <FieldLabel id={labelId}>{label}</FieldLabel>
      <ToggleGroup
        aria-labelledby={labelId}
        value={[state.source]}
        onValueChange={(values) => {
          const next = values[0] as ScopeSource | undefined
          if (next) actions.setSource(next)
        }}
        variant="outline"
        className="flex-wrap"
      >
        {options.map((opt) => (
          <ToggleGroupItem key={opt.value} value={opt.value}>
            {opt.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  )
}

export function ScopeSingleLessonSelect() {
  const { state, actions, meta } = useScopePickerContext()
  const items = React.useMemo(() => meta.lessons.map((l) => ({ value: l.id, label: fmtLesson(l, meta.unitNoun) })), [meta.lessons, meta.unitNoun])
  const selectedLabel = state.selectedLesson ? fmtLesson(state.selectedLesson, meta.unitNoun) : undefined
  return <ScopeSelectField label="Chọn bài học" placeholder="Chọn bài học..." emptyMessage="Chưa có bài học nào được import." items={items} value={state.lessonId} selectedLabel={selectedLabel} onValueChange={actions.setLessonId} />
}

export function ScopeMultiLessonChecklist() {
  const { state, actions, meta } = useScopePickerContext()
  return (
    <FieldSet>
      <FieldLegend variant="label">Chọn 1 hoặc nhiều bài học</FieldLegend>
      <FieldGroup className="grid gap-3 md:grid-cols-2">
        {meta.lessons.map((lesson) => (
          <FieldLabel key={lesson.id}>
            <Field orientation="horizontal">
              <Checkbox
                checked={state.lessonIds.includes(lesson.id)}
                onCheckedChange={(val) => actions.toggleLessonId(lesson.id, Boolean(val))}
              />
              <FieldContent>
                <FieldTitle>{lesson.code} — {lesson.title}</FieldTitle>
                <FieldDescription>{lesson.kanjiCount} {meta.unitNoun}</FieldDescription>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </FieldGroup>
    </FieldSet>
  )
}

export function ScopeRadicalSelect() {
  const { state, actions, meta } = useScopePickerContext()
  const items = React.useMemo(() => meta.radicals.map((r) => ({ value: r.id, label: fmtRadical(r, meta.unitNoun) })), [meta.radicals, meta.unitNoun])
  const selectedLabel = state.selectedRadical ? fmtRadical(state.selectedRadical, meta.unitNoun) : undefined
  return <ScopeSelectField label="Chọn bộ thủ (đã gộp biến thể về bộ gốc)" placeholder="Chọn bộ thủ..." emptyMessage="Chưa có dữ liệu bộ thủ." items={items} value={state.radicalId} selectedLabel={selectedLabel} onValueChange={actions.setRadicalId} />
}

export function ScopeTopicSelect() {
  const { state, actions, meta } = useScopePickerContext()
  const items = React.useMemo(() => meta.topics.map((t) => ({ value: t.id, label: fmtTopic(t, meta.unitNoun) })), [meta.topics, meta.unitNoun])
  const selectedLabel = state.selectedTopic ? fmtTopic(state.selectedTopic, meta.unitNoun) : undefined
  return <ScopeSelectField label="Chọn chủ đề" placeholder="Chọn chủ đề..." emptyMessage="Chưa có dữ liệu chủ đề." items={items} value={state.topicId} selectedLabel={selectedLabel} onValueChange={actions.setTopicId} />
}

export function ScopeSummaryBadges({
  label = 'Trong phạm vi đang chọn có:',
  kanjiLabel,
  compoundLabel = 'từ ghép liên kết',
}: { label?: string; kanjiLabel?: string; compoundLabel?: string }) {
  const { state, meta } = useScopePickerContext()
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>{label}</span>
      <Badge variant="secondary">{state.scopedData.kanjis.length} {kanjiLabel ?? meta.unitNoun}</Badge>
      <Badge variant="secondary">{state.scopedData.compounds.length} {compoundLabel}</Badge>
    </div>
  )
}

export const ScopePicker = {
  Provider: ScopePickerProvider,
  SourceToggle: ScopeSourceToggle,
  SingleLessonSelect: ScopeSingleLessonSelect,
  MultiLessonChecklist: ScopeMultiLessonChecklist,
  RadicalSelect: ScopeRadicalSelect,
  TopicSelect: ScopeTopicSelect,
  SummaryBadges: ScopeSummaryBadges,
}

export function LearnedScopePicker({
  label = 'Phạm vi',
  labelId,
  allOptionLabel = 'Toàn bộ đã học',
  beforeFields,
  children,
}: { label?: string; labelId?: string; allOptionLabel?: string; beforeFields?: React.ReactNode; children?: React.ReactNode }) {
  const { state } = useScopePickerContext()
  const options = React.useMemo<readonly ScopeOption[]>(
    () => [
      { value: 'all', label: allOptionLabel },
      { value: 'lessons', label: 'Một hoặc nhiều bài học' },
      { value: 'radical', label: 'Theo bộ thủ' },
      { value: 'topic', label: 'Theo chủ đề' },
    ],
    [allOptionLabel]
  )
  return (
    <FieldGroup>
      {beforeFields}
      <ScopeSourceToggle label={label} labelId={labelId} options={options} />
      {state.source === 'lessons' && <ScopeMultiLessonChecklist />}
      {state.source === 'radical' && <ScopeRadicalSelect />}
      {state.source === 'topic' && <ScopeTopicSelect />}
      {children}
    </FieldGroup>
  )
}

export function QuizSourceScopePicker({
  label = 'Nguồn câu hỏi',
  labelId,
  mistakeOption,
  children,
}: { label?: string; labelId?: string; mistakeOption?: { label: string }; children?: React.ReactNode }) {
  const { state } = useScopePickerContext()
  const options = React.useMemo<readonly ScopeOption[]>(
    () => (mistakeOption ? [...QUIZ_BASE_OPTIONS, { value: 'mistakes', label: mistakeOption.label }] : QUIZ_BASE_OPTIONS),
    [mistakeOption]
  )
  return (
    <FieldGroup>
      <ScopeSourceToggle label={label} labelId={labelId} options={options} />
      {state.source === 'lesson' && <ScopeSingleLessonSelect />}
      {state.source === 'radical' && <ScopeRadicalSelect />}
      {state.source === 'topic' && <ScopeTopicSelect />}
      {children}
    </FieldGroup>
  )
}
