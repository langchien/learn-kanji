'use client'

import * as React from 'react'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  FolderIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { LearnLessonGroup } from '@/lib/learn/types'
import { MAX_LESSON_FOLDER_NAME_LENGTH } from '@/lib/lesson-folders/schema'
import {
  canMoveFolder,
  type FolderOption,
  type LessonFolderNode,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'

export const ROOT_FOLDER_SENTINEL = '__root__'

export interface SelectOptionItem {
  value: string
  label: string
}

export interface FolderManagerLessonRowProps {
  lesson: LearnLessonGroup
  indentPx: number
  currentFolderId: string | null
  lessonTargetItems: SelectOptionItem[]
  isBusy: boolean
  onMoveLesson: (lessonId: string, nextFolderId: string | null) => void
}

export function FolderManagerLessonRow({
  lesson,
  indentPx,
  currentFolderId,
  lessonTargetItems,
  isBusy,
  onMoveLesson,
}: FolderManagerLessonRowProps) {
  const selectValue = currentFolderId ?? ROOT_FOLDER_SENTINEL

  return (
    <div
      style={indentPx > 0 ? { paddingLeft: indentPx } : undefined}
      className="flex flex-col gap-1.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-2.5 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Badge variant="outline" className="shrink-0">
            {lesson.code}
          </Badge>
          {lesson.jlptLevel && (
            <span className="shrink-0 text-[11px] text-muted-foreground">{lesson.jlptLevel}</span>
          )}
          <span className="truncate text-xs font-medium text-foreground">{lesson.title}</span>
        </div>

        <Select
          value={selectValue}
          items={lessonTargetItems}
          disabled={isBusy}
          onValueChange={(value) => {
            if (typeof value !== 'string') return
            const nextFolderId = value === ROOT_FOLDER_SENTINEL ? null : value
            if (nextFolderId === currentFolderId) return
            onMoveLesson(lesson.id, nextFolderId)
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-44 shrink-0 sm:w-48"
            aria-label={`Chuyển thư mục cho bài ${lesson.code}`}
          >
            <SelectValue placeholder="Chọn thư mục" />
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false} className="min-w-52">
            {lessonTargetItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

export interface FolderManagerFolderNodeProps {
  node: LessonFolderNode<LearnLessonGroup>
  siblingIndex: number
  siblingCount: number
  allFolders: readonly LessonFolderRecord[]
  flattenedFolders: readonly FolderOption[]
  lessonTargetItems: SelectOptionItem[]
  isBusy: boolean
  onReorderFolder: (folderId: string, direction: 'up' | 'down') => void
  onRenameFolder: (folderId: string, nextName: string) => Promise<boolean>
  onMoveFolder: (folderId: string, targetParentId: string | null) => void
  onRequestDelete: (node: LessonFolderNode<LearnLessonGroup>) => void
  onMoveLesson: (lessonId: string, nextFolderId: string | null) => void
}

export function FolderManagerFolderNode({
  node,
  siblingIndex,
  siblingCount,
  allFolders,
  flattenedFolders,
  lessonTargetItems,
  isBusy,
  onReorderFolder,
  onRenameFolder,
  onMoveFolder,
  onRequestDelete,
  onMoveLesson,
}: FolderManagerFolderNodeProps) {
  const [isEditing, setIsEditing] = React.useState(false)
  const [draftName, setDraftName] = React.useState(node.name)

  const moveTargetItems = React.useMemo<SelectOptionItem[]>(() => {
    const items: SelectOptionItem[] = []
    if (node.parentId === null || canMoveFolder(node.id, null, allFolders).allowed) {
      items.push({ value: ROOT_FOLDER_SENTINEL, label: 'Thư mục gốc' })
    }
    for (const opt of flattenedFolders) {
      if (opt.id === node.id) continue
      if (opt.id === node.parentId || canMoveFolder(node.id, opt.id, allFolders).allowed) {
        items.push({ value: opt.id, label: opt.pathLabel })
      }
    }
    return items
  }, [node.id, node.parentId, allFolders, flattenedFolders])

  const indentPx = Math.max(0, node.depth - 1) * 14
  const lessonIndentPx = node.depth * 14
  const currentParentValue = node.parentId ?? ROOT_FOLDER_SENTINEL

  const startEditing = () => {
    setDraftName(node.name)
    setIsEditing(true)
  }

  const cancelEditing = () => {
    setDraftName(node.name)
    setIsEditing(false)
  }

  const handleSaveRename = async () => {
    const trimmed = draftName.trim()
    if (!trimmed) return
    if (trimmed === node.name) {
      setIsEditing(false)
      return
    }
    const ok = await onRenameFolder(node.id, trimmed)
    if (ok) {
      setIsEditing(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div style={indentPx > 0 ? { paddingLeft: indentPx } : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-2.5 py-2">
          {isEditing ? (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <Input
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void handleSaveRename()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelEditing()
                  }
                }}
                maxLength={MAX_LESSON_FOLDER_NAME_LENGTH}
                aria-label={`Tên mới cho thư mục ${node.name}`}
                placeholder="Nhập tên thư mục (không dùng /)"
                disabled={isBusy}
                autoFocus
                className="h-7 min-w-0 flex-1 bg-background text-xs"
              />
              <Button
                type="button"
                size="icon-sm"
                variant="default"
                disabled={isBusy || draftName.trim().length === 0}
                aria-label="Lưu tên thư mục"
                onClick={() => void handleSaveRename()}
              >
                <CheckIcon />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                disabled={isBusy}
                aria-label="Hủy đổi tên thư mục"
                onClick={cancelEditing}
              >
                <XIcon />
              </Button>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <FolderIcon className="size-4 shrink-0 text-primary" />
                <span className="truncate text-xs font-semibold text-foreground">{node.name}</span>
                <Badge variant="secondary" className="shrink-0 tabular-nums">
                  {node.descendantLessonIds.length} bài
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  disabled={isBusy || siblingIndex === 0}
                  aria-label={`Di chuyển thư mục ${node.name} lên trên`}
                  onClick={() => onReorderFolder(node.id, 'up')}
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  disabled={isBusy || siblingIndex >= siblingCount - 1}
                  aria-label={`Di chuyển thư mục ${node.name} xuống dưới`}
                  onClick={() => onReorderFolder(node.id, 'down')}
                >
                  <ArrowDownIcon />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  disabled={isBusy}
                  aria-label={`Đổi tên thư mục ${node.name}`}
                  onClick={startEditing}
                >
                  <PencilIcon />
                </Button>

                <Select
                  value={currentParentValue}
                  items={moveTargetItems}
                  disabled={isBusy || moveTargetItems.length <= 1}
                  onValueChange={(value) => {
                    if (typeof value !== 'string') return
                    const nextParentId = value === ROOT_FOLDER_SENTINEL ? null : value
                    if (nextParentId === node.parentId) return
                    onMoveFolder(node.id, nextParentId)
                  }}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-36 sm:w-40"
                    aria-label={`Di chuyển thư mục ${node.name} sang thư mục cha khác`}
                  >
                    <SelectValue placeholder="Di chuyển" />
                  </SelectTrigger>
                  <SelectContent align="end" alignItemWithTrigger={false} className="min-w-52">
                    {moveTargetItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  disabled={isBusy}
                  aria-label={`Xóa thư mục ${node.name}`}
                  className="text-destructive hover:text-destructive"
                  onClick={() => onRequestDelete(node)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {node.children.map((child, idx) => (
        <FolderManagerFolderNode
          key={child.id}
          node={child}
          siblingIndex={idx}
          siblingCount={node.children.length}
          allFolders={allFolders}
          flattenedFolders={flattenedFolders}
          lessonTargetItems={lessonTargetItems}
          isBusy={isBusy}
          onReorderFolder={onReorderFolder}
          onRenameFolder={onRenameFolder}
          onMoveFolder={onMoveFolder}
          onRequestDelete={onRequestDelete}
          onMoveLesson={onMoveLesson}
        />
      ))}

      {node.directLessons.map((lesson) => (
        <FolderManagerLessonRow
          key={lesson.id}
          lesson={lesson}
          indentPx={lessonIndentPx}
          currentFolderId={node.id}
          lessonTargetItems={lessonTargetItems}
          isBusy={isBusy}
          onMoveLesson={onMoveLesson}
        />
      ))}
    </div>
  )
}
