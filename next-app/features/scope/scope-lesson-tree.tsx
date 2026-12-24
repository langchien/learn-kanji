'use client'

import * as React from 'react'
import { ChevronDownIcon, ChevronRightIcon, FolderIcon, FolderOpenIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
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
import {
  getAncestorFolderIds,
  getFolderCheckboxState,
  type LessonFolderNode,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'
import type { QuizLessonOption } from '@/lib/quiz/scope'

import { useScopePickerContext } from './use-scope-selection'

type SelectItemOption = { value: string; label: string }

const fmtLessonLabel = (l: QuizLessonOption, u: string) =>
  `${l.code} — ${l.title} (${l.kanjiCount} ${u})`
const fmtFolderLabel = (node: LessonFolderNode<QuizLessonOption>, u: string) =>
  `Thư mục: ${node.pathNames.join(' / ')} (${node.descendantLessonIds.length} bài · ${node.totalKanjiCount} ${u})`

function buildInitialExpandedIds(
  folders: readonly LessonFolderRecord[],
  lessons: readonly QuizLessonOption[],
  selectedLessonIds: readonly string[],
  roots: readonly LessonFolderNode<QuizLessonOption>[]
): Set<string> {
  const expanded = new Set<string>(roots.map((r) => r.id))
  const recordById = new Map(folders.map((f) => [f.id, f]))
  const selectedSet = new Set(selectedLessonIds)

  for (const lesson of lessons) {
    if (!selectedSet.has(lesson.id) || !lesson.folderId) continue
    expanded.add(lesson.folderId)
    for (const ancestorId of getAncestorFolderIds(lesson.folderId, recordById)) {
      expanded.add(ancestorId)
    }
  }
  return expanded
}

function LessonCheckboxRow({
  lesson,
  checked,
  unitNoun,
  paddingLeftPx = 0,
  onCheckedChange,
}: {
  lesson: QuizLessonOption
  checked: boolean
  unitNoun: string
  paddingLeftPx?: number
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div style={paddingLeftPx > 0 ? { paddingLeft: paddingLeftPx } : undefined}>
      <FieldLabel>
        <Field orientation="horizontal">
          <Checkbox checked={checked} onCheckedChange={(val) => onCheckedChange(Boolean(val))} />
          <FieldContent>
            <FieldTitle>
              {lesson.code} — {lesson.title}
            </FieldTitle>
            <FieldDescription>
              {lesson.kanjiCount} {unitNoun}
            </FieldDescription>
          </FieldContent>
        </Field>
      </FieldLabel>
    </div>
  )
}

function FolderTreeBranch({
  node,
  expandedIds,
  selectedSet,
  unitNoun,
  onToggleExpand,
  onToggleFolderLessons,
  onToggleLessonId,
}: {
  node: LessonFolderNode<QuizLessonOption>
  expandedIds: ReadonlySet<string>
  selectedSet: ReadonlySet<string>
  unitNoun: string
  onToggleExpand: (folderId: string, open: boolean) => void
  onToggleFolderLessons: (descendantLessonIds: readonly string[], checked: boolean) => void
  onToggleLessonId: (lessonId: string, checked: boolean) => void
}) {
  const isOpen = expandedIds.has(node.id)
  const checkboxState = getFolderCheckboxState(node, selectedSet)
  const hasContent = node.children.length > 0 || node.directLessons.length > 0

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={(open) => onToggleExpand(node.id, open)}
      className="flex flex-col gap-1"
    >
      <div
        className="flex items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:bg-muted/60"
        style={{ paddingLeft: (node.depth - 1) * 16 + 8 }}
      >
        {hasContent ? (
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={
                  isOpen ? `Thu gọn thư mục ${node.name}` : `Mở rộng thư mục ${node.name}`
                }
              />
            }
          >
            {isOpen ? <ChevronDownIcon /> : <ChevronRightIcon />}
          </CollapsibleTrigger>
        ) : (
          <span className="size-6 shrink-0" aria-hidden="true" />
        )}

        <Checkbox
          checked={checkboxState === 'checked'}
          indeterminate={checkboxState === 'indeterminate'}
          disabled={node.descendantLessonIds.length === 0}
          aria-label={`Chọn tất cả bài học trong thư mục ${node.name}`}
          onCheckedChange={() =>
            onToggleFolderLessons(node.descendantLessonIds, checkboxState !== 'checked')
          }
        />

        <span className="shrink-0 text-muted-foreground" aria-hidden="true">
          {isOpen ? <FolderOpenIcon className="size-4" /> : <FolderIcon className="size-4" />}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{node.name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {node.descendantLessonIds.length} bài · {node.totalKanjiCount} {unitNoun}
        </span>
      </div>

      {hasContent && (
        <CollapsibleContent className="flex flex-col gap-1.5">
          {node.children.map((child) => (
            <FolderTreeBranch
              key={child.id}
              node={child}
              expandedIds={expandedIds}
              selectedSet={selectedSet}
              unitNoun={unitNoun}
              onToggleExpand={onToggleExpand}
              onToggleFolderLessons={onToggleFolderLessons}
              onToggleLessonId={onToggleLessonId}
            />
          ))}
          {node.directLessons.length > 0 && (
            <div className="flex flex-col gap-2">
              {node.directLessons.map((lesson) => (
                <LessonCheckboxRow
                  key={lesson.id}
                  lesson={lesson}
                  checked={selectedSet.has(lesson.id)}
                  unitNoun={unitNoun}
                  paddingLeftPx={node.depth * 16 + 16}
                  onCheckedChange={(checked) => onToggleLessonId(lesson.id, checked)}
                />
              ))}
            </div>
          )}
        </CollapsibleContent>
      )}
    </Collapsible>
  )
}

export function ScopeMultiLessonTree() {
  const { state, actions, meta } = useScopePickerContext()
  const { lessonTree } = state
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() =>
    buildInitialExpandedIds(meta.lessonFolders, meta.lessons, state.lessonIds, lessonTree.roots)
  )
  const selectedSet = React.useMemo(() => new Set(state.lessonIds), [state.lessonIds])

  const handleToggleExpand = React.useCallback((folderId: string, open: boolean) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (open) next.add(folderId)
      else next.delete(folderId)
      return next
    })
  }, [])

  if (meta.lessonFolders.length === 0) {
    return (
      <FieldSet>
        <FieldLegend variant="label">Chọn 1 hoặc nhiều bài học</FieldLegend>
        <FieldGroup className="grid gap-3 md:grid-cols-2">
          {meta.lessons.map((lesson) => (
            <LessonCheckboxRow
              key={lesson.id}
              lesson={lesson}
              checked={selectedSet.has(lesson.id)}
              unitNoun={meta.unitNoun}
              onCheckedChange={(checked) => actions.toggleLessonId(lesson.id, checked)}
            />
          ))}
        </FieldGroup>
      </FieldSet>
    )
  }

  return (
    <FieldSet>
      <FieldLegend variant="label">Chọn thư mục hoặc từng bài học</FieldLegend>
      <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
        {lessonTree.roots.map((rootNode) => (
          <FolderTreeBranch
            key={rootNode.id}
            node={rootNode}
            expandedIds={expandedIds}
            selectedSet={selectedSet}
            unitNoun={meta.unitNoun}
            onToggleExpand={handleToggleExpand}
            onToggleFolderLessons={actions.toggleFolderLessons}
            onToggleLessonId={actions.toggleLessonId}
          />
        ))}

        {lessonTree.rootLessons.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <span className="px-2 text-xs font-medium text-muted-foreground">Chưa phân loại</span>
            <FieldGroup className="grid gap-2 md:grid-cols-2">
              {lessonTree.rootLessons.map((lesson) => (
                <LessonCheckboxRow
                  key={lesson.id}
                  lesson={lesson}
                  checked={selectedSet.has(lesson.id)}
                  unitNoun={meta.unitNoun}
                  onCheckedChange={(checked) => actions.toggleLessonId(lesson.id, checked)}
                />
              ))}
            </FieldGroup>
          </div>
        )}
      </div>
    </FieldSet>
  )
}

export function ScopeSingleLessonOrFolderSelect() {
  const { state, actions, meta } = useScopePickerContext()
  const { lessonTree } = state
  const hasFolders = meta.lessonFolders.length > 0

  const items = React.useMemo<SelectItemOption[]>(() => {
    if (!hasFolders) {
      return meta.lessons.map((l) => ({ value: l.id, label: fmtLessonLabel(l, meta.unitNoun) }))
    }
    const result: SelectItemOption[] = []
    const visit = (nodes: readonly LessonFolderNode<QuizLessonOption>[]) => {
      for (const node of nodes) {
        const folderIndent = node.depth > 1 ? `${'\u00A0\u00A0'.repeat(node.depth - 1)}↳ ` : ''
        result.push({
          value: `folder:${node.id}`,
          label: `${folderIndent}${fmtFolderLabel(node, meta.unitNoun)}`,
        })
        if (node.children.length > 0) visit(node.children)
        const lessonIndent = `${'\u00A0\u00A0'.repeat(node.depth)}· `
        for (const lesson of node.directLessons) {
          result.push({
            value: `lesson:${lesson.id}`,
            label: `${lessonIndent}${fmtLessonLabel(lesson, meta.unitNoun)}`,
          })
        }
      }
    }
    visit(lessonTree.roots)
    for (const lesson of lessonTree.rootLessons) {
      result.push({ value: `lesson:${lesson.id}`, label: fmtLessonLabel(lesson, meta.unitNoun) })
    }
    return result
  }, [hasFolders, meta.lessons, meta.unitNoun, lessonTree.roots, lessonTree.rootLessons])

  const label = hasFolders ? 'Chọn bài học hoặc thư mục' : 'Chọn bài học'
  const placeholder = hasFolders ? 'Chọn bài học hoặc thư mục...' : 'Chọn bài học...'
  const value = hasFolders
    ? state.source === 'folder' && state.folderId
      ? `folder:${state.folderId}`
      : state.lessonId
        ? `lesson:${state.lessonId}`
        : ''
    : state.lessonId

  const selectedLabel = hasFolders
    ? state.source === 'folder' && state.selectedFolder
      ? fmtFolderLabel(state.selectedFolder, meta.unitNoun)
      : state.selectedLesson
        ? fmtLessonLabel(state.selectedLesson, meta.unitNoun)
        : undefined
    : state.selectedLesson
      ? fmtLessonLabel(state.selectedLesson, meta.unitNoun)
      : undefined

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      {items.length > 0 ? (
        <Select
          items={items}
          value={value}
          onValueChange={(val) => {
            if (!val) return
            if (!hasFolders) {
              actions.setLessonId(val)
            } else if (val.startsWith('folder:')) {
              actions.setSource('folder')
              actions.setFolderId(val.slice('folder:'.length))
            } else if (val.startsWith('lesson:')) {
              actions.setSource('lesson')
              actions.setLessonId(val.slice('lesson:'.length))
            }
          }}
        >
          <SelectTrigger
            className={hasFolders ? 'w-full max-w-xl' : 'w-full max-w-md'}
            aria-label={label}
          >
            <SelectValue>{() => selectedLabel ?? placeholder}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      ) : (
        <FieldDescription>Chưa có bài học nào được import.</FieldDescription>
      )}
    </Field>
  )
}
