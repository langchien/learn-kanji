import type { PrintGroupOption } from '@/features/learn/print-controls'
import type { LearnLessonGroup, LearnPageData, LearnTabKey } from '@/lib/learn/types'
import { buildLessonFolderTree, type LessonFolderNode } from '@/lib/lesson-folders/tree'

function formatLessonLabel(lesson: LearnLessonGroup, pathLabel?: string): string {
  const baseLabel = lesson.code ? `${lesson.code} · ${lesson.title}` : lesson.title
  return pathLabel ? `[${pathLabel}] ${baseLabel}` : baseLabel
}

function collectDfsLessons(
  nodes: readonly LessonFolderNode<LearnLessonGroup>[],
  out: LearnLessonGroup[]
) {
  for (const node of nodes) {
    for (const lesson of node.directLessons) {
      out.push(lesson)
    }
    if (node.children.length > 0) {
      collectDfsLessons(node.children, out)
    }
  }
}

export function buildGroupOptions(data: LearnPageData, tab: LearnTabKey): PrintGroupOption[] {
  const countValid = (kanjiIds: readonly string[]) =>
    kanjiIds.reduce((count, id) => (data.kanjisById[id] ? count + 1 : count), 0)

  if (tab === 'lesson') {
    if (data.lessonFolders.length > 0) {
      const tree = buildLessonFolderTree(data.lessonFolders, data.lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => lesson.kanjiIds,
      })
      const orderedLessons: LearnLessonGroup[] = []
      collectDfsLessons(tree.roots, orderedLessons)
      orderedLessons.push(...tree.rootLessons)

      return orderedLessons
        .map((lesson) => {
          const pathLabel = lesson.folderId
            ? tree.pathLabelByFolderId.get(lesson.folderId)
            : undefined
          return {
            id: lesson.id,
            label: formatLessonLabel(lesson, pathLabel),
            count: countValid(lesson.kanjiIds),
          }
        })
        .filter((item) => item.count > 0)
    }

    return data.lessons
      .map((lesson) => ({
        id: lesson.id,
        label: formatLessonLabel(lesson),
        count: countValid(lesson.kanjiIds),
      }))
      .filter((item) => item.count > 0)
  }

  if (tab === 'radical') {
    return data.radicals
      .map((radical) => ({
        id: radical.id,
        label: `${radical.symbol} · ${radical.nameVi}`,
        count: countValid(radical.kanjiIds),
      }))
      .filter((item) => item.count > 0)
  }

  return data.topics
    .map((topic) => ({
      id: topic.id,
      label: topic.name,
      count: countValid(topic.kanjiIds),
    }))
    .filter((item) => item.count > 0)
}
