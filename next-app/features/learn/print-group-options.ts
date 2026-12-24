import type { PrintGroupOption } from '@/app/learn/print/print-controls'
import type { LearnPageData, LearnTabKey } from '@/lib/learn/types'

export function buildGroupOptions(data: LearnPageData, tab: LearnTabKey): PrintGroupOption[] {
  const countValid = (kanjiIds: readonly string[]) =>
    kanjiIds.reduce((count, id) => (data.kanjisById[id] ? count + 1 : count), 0)

  if (tab === 'lesson') {
    return data.lessons
      .map((lesson) => ({
        id: lesson.id,
        label: lesson.code ? `${lesson.code} · ${lesson.title}` : lesson.title,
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
