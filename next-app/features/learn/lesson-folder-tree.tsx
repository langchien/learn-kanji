'use client'

import * as React from 'react'
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderOpenIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Progress } from '@/components/ui/progress'
import type { LearnLessonGroup } from '@/lib/learn/types'
import {
  buildLessonFolderTree,
  getAncestorFolderIds,
  type LessonFolderNode,
  type LessonFolderRecord,
} from '@/lib/lesson-folders/tree'

const UNCATEGORIZED_ID = '__uncategorized__'

export interface FolderExpandSignal {
  version: number
  mode: 'expand' | 'collapse'
}

export interface LessonFolderTreeProps {
  lessons: LearnLessonGroup[]
  lessonFolders: LessonFolderRecord[]
  activeGroupId: string | null
  expandSignal?: FolderExpandSignal | null
  getGroupLearnedCount: (kanjiIds: string[]) => number
  isKanjiLearned: (kanjiId: string) => boolean
  onSelectLesson: (lessonId: string) => void
}

function getProgressPercent(learned: number, total: number): number {
  return total > 0 ? Math.round((learned / total) * 100) : 0
}

function collectAllFolderIds(nodes: readonly LessonFolderNode<LearnLessonGroup>[]): string[] {
  const ids: string[] = []
  const visit = (list: readonly LessonFolderNode<LearnLessonGroup>[]) => {
    for (const node of list) {
      ids.push(node.id)
      if (node.children.length > 0) visit(node.children)
    }
  }
  visit(nodes)
  return ids
}

function getLessonAncestors(
  activeGroupId: string | null,
  lessons: readonly LearnLessonGroup[],
  folderRecordById: ReadonlyMap<string, LessonFolderRecord>
): string[] {
  if (!activeGroupId) return []
  const activeLesson = lessons.find((lesson) => lesson.id === activeGroupId)
  if (!activeLesson) return []
  if (!activeLesson.folderId || !folderRecordById.has(activeLesson.folderId)) {
    return [UNCATEGORIZED_ID]
  }
  return [
    ...getAncestorFolderIds(activeLesson.folderId, folderRecordById),
    activeLesson.folderId,
  ]
}

interface LessonRowProps {
  lesson: LearnLessonGroup
  isSelected: boolean
  learned: number
  indentPx: number
  onSelectLesson: (lessonId: string) => void
}

function LessonRow({ lesson, isSelected, learned, indentPx, onSelectLesson }: LessonRowProps) {
  const pct = getProgressPercent(learned, lesson.totalCount)
  return (
    <div style={indentPx > 0 ? { paddingLeft: indentPx } : undefined}>
      <Button
        type="button"
        variant={isSelected ? 'secondary' : 'ghost'}
        className="cv-auto h-auto w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left"
        onClick={() => onSelectLesson(lesson.id)}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge variant="outline">{lesson.code}</Badge>
            {lesson.jlptLevel && (
              <span className="text-xs text-muted-foreground">{lesson.jlptLevel}</span>
            )}
          </div>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            Đã học {learned}/{lesson.totalCount}
          </span>
        </div>
        <span className="truncate text-xs font-medium text-foreground">{lesson.title}</span>
        <Progress value={pct} className="gap-0" />
      </Button>
    </div>
  )
}

interface FolderBranchProps {
  node: LessonFolderNode<LearnLessonGroup>
  activeGroupId: string | null
  expandedIds: ReadonlySet<string>
  onToggleFolder: (folderId: string, open: boolean) => void
  getGroupLearnedCount: (kanjiIds: string[]) => number
  onSelectLesson: (lessonId: string) => void
}

function FolderBranch({
  node,
  activeGroupId,
  expandedIds,
  onToggleFolder,
  getGroupLearnedCount,
  onSelectLesson,
}: FolderBranchProps) {
  const isOpen = expandedIds.has(node.id)
  const indentPx = Math.max(0, node.depth - 1) * 12
  const lessonIndentPx = node.depth * 12

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={(open) => onToggleFolder(node.id, open)}
      className="flex flex-col gap-1"
    >
      <div style={indentPx > 0 ? { paddingLeft: indentPx } : undefined}>
        <CollapsibleTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              className="h-auto w-full flex-col items-stretch gap-1 px-2 py-1.5 text-left"
              aria-label={`${isOpen ? 'Thu gọn' : 'Mở rộng'} thư mục ${node.name}`}
            />
          }
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {isOpen ? (
                <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              {isOpen ? (
                <FolderOpenIcon className="size-3.5 shrink-0 text-primary" />
              ) : (
                <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="truncate text-xs font-semibold text-foreground">{node.name}</span>
            </div>
            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
              Đã học {node.learnedKanjiCount}/{node.totalKanjiCount}
            </span>
          </div>
          <Progress value={node.percentage} className="gap-0" />
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent className="flex flex-col gap-1">
        {node.children.map((child) => (
          <FolderBranch
            key={child.id}
            node={child}
            activeGroupId={activeGroupId}
            expandedIds={expandedIds}
            onToggleFolder={onToggleFolder}
            getGroupLearnedCount={getGroupLearnedCount}
            onSelectLesson={onSelectLesson}
          />
        ))}
        {node.directLessons.map((lesson) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            isSelected={activeGroupId === lesson.id}
            learned={getGroupLearnedCount(lesson.kanjiIds)}
            indentPx={lessonIndentPx}
            onSelectLesson={onSelectLesson}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

export function LessonFolderTree({
  lessons,
  lessonFolders,
  activeGroupId,
  expandSignal,
  getGroupLearnedCount,
  isKanjiLearned,
  onSelectLesson,
}: LessonFolderTreeProps) {
  const folderRecordById = React.useMemo(
    () => new Map(lessonFolders.map((folder) => [folder.id, folder])),
    [lessonFolders]
  )

  const tree = React.useMemo(
    () =>
      buildLessonFolderTree(lessonFolders, lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => lesson.kanjiIds,
        getLearnedKanjiIds: (lesson) => lesson.kanjiIds.filter(isKanjiLearned),
      }),
    [lessonFolders, lessons, isKanjiLearned]
  )

  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => {
    const initial = new Set<string>(tree.roots.map((root) => root.id))
    for (const id of getLessonAncestors(activeGroupId, lessons, folderRecordById)) {
      initial.add(id)
    }
    if (tree.rootLessons.length > 0) {
      initial.add(UNCATEGORIZED_ID)
    }
    return initial
  })

  const [prevSignalVersion, setPrevSignalVersion] = React.useState(expandSignal?.version ?? 0)
  const currentSignalVersion = expandSignal?.version ?? 0
  if (expandSignal && currentSignalVersion !== prevSignalVersion) {
    setPrevSignalVersion(currentSignalVersion)
    if (expandSignal.mode === 'expand') {
      const next = new Set(collectAllFolderIds(tree.roots))
      if (tree.rootLessons.length > 0) next.add(UNCATEGORIZED_ID)
      setExpandedIds(next)
    } else {
      setExpandedIds(new Set())
    }
  }

  const [prevActiveGroupId, setPrevActiveGroupId] = React.useState(activeGroupId)
  if (activeGroupId !== prevActiveGroupId) {
    setPrevActiveGroupId(activeGroupId)
    const ancestors = getLessonAncestors(activeGroupId, lessons, folderRecordById)
    if (ancestors.some((id) => !expandedIds.has(id))) {
      const next = new Set(expandedIds)
      for (const id of ancestors) next.add(id)
      setExpandedIds(next)
    }
  }

  const handleToggleFolder = (folderId: string, open: boolean) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (open) next.add(folderId)
      else next.delete(folderId)
      return next
    })
  }

  const uncategorizedStats = React.useMemo(() => {
    const kanjiSet = new Set<string>()
    for (const lesson of tree.rootLessons) {
      for (const id of lesson.kanjiIds) kanjiSet.add(id)
    }
    let learnedCount = 0
    for (const id of kanjiSet) {
      if (isKanjiLearned(id)) learnedCount += 1
    }
    const totalCount = kanjiSet.size
    return {
      learnedCount,
      totalCount,
      percentage: getProgressPercent(learnedCount, totalCount),
    }
  }, [tree.rootLessons, isKanjiLearned])

  if (lessonFolders.length === 0) {
    return (
      <div className="flex flex-col gap-1.5">
        {lessons.map((lesson) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            isSelected={activeGroupId === lesson.id}
            learned={getGroupLearnedCount(lesson.kanjiIds)}
            indentPx={0}
            onSelectLesson={onSelectLesson}
          />
        ))}
      </div>
    )
  }

  const isUncategorizedOpen = expandedIds.has(UNCATEGORIZED_ID)

  return (
    <div className="flex flex-col gap-1.5">
      {tree.roots.map((root) => (
        <FolderBranch
          key={root.id}
          node={root}
          activeGroupId={activeGroupId}
          expandedIds={expandedIds}
          onToggleFolder={handleToggleFolder}
          getGroupLearnedCount={getGroupLearnedCount}
          onSelectLesson={onSelectLesson}
        />
      ))}

      {tree.rootLessons.length > 0 && (
        <Collapsible
          open={isUncategorizedOpen}
          onOpenChange={(open) => handleToggleFolder(UNCATEGORIZED_ID, open)}
          className="flex flex-col gap-1"
        >
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full flex-col items-stretch gap-1 px-2 py-1.5 text-left"
                aria-label={`${isUncategorizedOpen ? 'Thu gọn' : 'Mở rộng'} mục Chưa phân loại`}
              />
            }
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                {isUncategorizedOpen ? (
                  <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                {isUncategorizedOpen ? (
                  <FolderOpenIcon className="size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="truncate text-xs font-semibold text-muted-foreground">
                  Chưa phân loại
                </span>
              </div>
              <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                Đã học {uncategorizedStats.learnedCount}/{uncategorizedStats.totalCount}
              </span>
            </div>
            <Progress value={uncategorizedStats.percentage} className="gap-0" />
          </CollapsibleTrigger>

          <CollapsibleContent className="flex flex-col gap-1">
            {tree.rootLessons.map((lesson) => (
              <LessonRow
                key={lesson.id}
                lesson={lesson}
                isSelected={activeGroupId === lesson.id}
                learned={getGroupLearnedCount(lesson.kanjiIds)}
                indentPx={12}
                onSelectLesson={onSelectLesson}
              />
            ))}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}
