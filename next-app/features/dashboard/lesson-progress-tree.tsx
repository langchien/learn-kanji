'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  BookOpenIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  ClipboardCheckIcon,
  FolderIcon,
  FolderOpenIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Progress } from '@/components/ui/progress'
import type { DashboardLessonProgress } from '@/lib/dashboard/queries'
import {
  buildLessonFolderTree,
  type LessonFolderNode,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'

interface LessonProgressRowProps {
  lesson: DashboardLessonProgress
}

export function LessonProgressRow({ lesson }: LessonProgressRowProps) {
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border bg-muted/30 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="secondary">{lesson.code}</Badge>
          {lesson.jlptLevel ? <Badge variant="outline">{lesson.jlptLevel}</Badge> : null}
          <span className="truncate text-sm font-medium">{lesson.title}</span>
        </div>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          Đã học {lesson.learnedKanjis}/{lesson.totalKanjis}
        </span>
      </div>

      <Progress value={lesson.percentage} className="gap-0" aria-label={`Tiến độ ${lesson.code}`} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">
          Hoàn thành {lesson.percentage}%
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant="outline"
            render={<Link href={`/learn?tab=lesson&group=${lesson.id}`} />}
            nativeButton={false}
          >
            <BookOpenIcon data-icon="inline-start" />
            Học chữ
          </Button>
          <Button
            size="xs"
            variant="secondary"
            render={<Link href={`/quiz?source=lesson&id=${lesson.id}`} />}
            nativeButton={false}
          >
            <ClipboardCheckIcon data-icon="inline-start" />
            Trắc nghiệm
          </Button>
        </div>
      </div>
    </div>
  )
}

interface FolderNodeItemProps {
  node: LessonFolderNode<DashboardLessonProgress>
  openIds: ReadonlySet<string>
  onToggle: (folderId: string, nextOpen: boolean) => void
}

function FolderNodeItem({ node, openIds, onToggle }: FolderNodeItemProps) {
  const isOpen = openIds.has(node.id)
  const hasChildren = node.children.length > 0 || node.directLessons.length > 0

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={(nextOpen) => onToggle(node.id, nextOpen)}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-col gap-2.5 rounded-2xl border bg-card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CollapsibleTrigger
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
            aria-label={isOpen ? `Thu gọn thư mục ${node.name}` : `Mở thư mục ${node.name}`}
          >
            {isOpen ? (
              <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
            )}
            {isOpen ? (
              <FolderOpenIcon className="size-4 shrink-0 text-primary" />
            ) : (
              <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
            )}
            <span className="truncate text-sm font-semibold">{node.name}</span>
            <Badge variant="secondary" className="shrink-0">
              {node.descendantLessonIds.length} bài
            </Badge>
          </CollapsibleTrigger>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            Đã học {node.learnedKanjiCount}/{node.totalKanjiCount}
          </span>
        </div>

        <Progress
          value={node.percentage}
          className="gap-0"
          aria-label={`Tiến độ thư mục ${node.name}`}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground tabular-nums">
            Hoàn thành {node.percentage}%
          </span>
          <Button
            size="xs"
            variant="secondary"
            render={<Link href={`/quiz?source=folder&id=${node.id}`} />}
            nativeButton={false}
          >
            <ClipboardCheckIcon data-icon="inline-start" />
            Trắc nghiệm
          </Button>
        </div>
      </div>

      <CollapsibleContent>
        <div className="flex flex-col gap-2 border-l pl-4">
          {!hasChildren ? (
            <p className="rounded-xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Thư mục chưa có bài học nào.
            </p>
          ) : (
            <>
              {node.children.map((child) => (
                <FolderNodeItem
                  key={child.id}
                  node={child}
                  openIds={openIds}
                  onToggle={onToggle}
                />
              ))}
              {node.directLessons.map((lesson) => (
                <LessonProgressRow key={lesson.id} lesson={lesson} />
              ))}
            </>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

interface LessonProgressTreeProps {
  lessons: DashboardLessonProgress[]
  lessonFolders: LessonFolderRecord[]
}

export function LessonProgressTree({ lessons, lessonFolders }: LessonProgressTreeProps) {
  const tree = useMemo(
    () =>
      buildLessonFolderTree(lessonFolders, lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => lesson.kanjiIds,
        getLearnedKanjiIds: (lesson) => lesson.learnedKanjiIds,
      }),
    [lessonFolders, lessons]
  )

  const allFolderIds = useMemo(() => Array.from(tree.folderById.keys()), [tree.folderById])
  const [openIds, setOpenIds] = useState<Set<string>>(
    () => new Set(tree.roots.map((node) => node.id))
  )

  const allExpanded =
    allFolderIds.length > 0 && allFolderIds.every((folderId) => openIds.has(folderId))
  const allCollapsed = allFolderIds.every((folderId) => !openIds.has(folderId))

  function handleToggle(folderId: string, nextOpen: boolean) {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (nextOpen) {
        next.add(folderId)
      } else {
        next.delete(folderId)
      }
      return next
    })
  }

  function handleExpandAll() {
    setOpenIds(new Set(allFolderIds))
  }

  function handleCollapseAll() {
    setOpenIds(new Set())
  }

  return (
    <div className="flex flex-col gap-3">
      {tree.roots.length > 0 ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            size="xs"
            variant="ghost"
            onClick={handleExpandAll}
            disabled={allExpanded}
          >
            <ChevronsUpDownIcon data-icon="inline-start" />
            Mở tất cả
          </Button>
          <Button
            size="xs"
            variant="ghost"
            onClick={handleCollapseAll}
            disabled={allCollapsed}
          >
            <ChevronsDownUpIcon data-icon="inline-start" />
            Thu gọn tất cả
          </Button>
        </div>
      ) : null}

      {tree.roots.map((node) => (
        <FolderNodeItem
          key={node.id}
          node={node}
          openIds={openIds}
          onToggle={handleToggle}
        />
      ))}

      {tree.rootLessons.length > 0 ? (
        tree.roots.length > 0 ? (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs font-semibold text-muted-foreground">Chưa phân loại</span>
              <Badge variant="outline">{tree.rootLessons.length} bài</Badge>
            </div>
            {tree.rootLessons.map((lesson) => (
              <LessonProgressRow key={lesson.id} lesson={lesson} />
            ))}
          </div>
        ) : (
          tree.rootLessons.map((lesson) => <LessonProgressRow key={lesson.id} lesson={lesson} />)
        )
      ) : null}
    </div>
  )
}
