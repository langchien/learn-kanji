export interface BulkLearnedActionState {
  totalCount: number
  learnedCount: number
  isAllLearned: boolean
  nextLearned: boolean
  changedKanjiIds: string[]
}

export function dedupeNonEmptyKanjiIds(kanjiIds: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const rawId of kanjiIds) {
    const trimmed = rawId.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }

  return result
}

/**
 * Tính trạng thái nút đánh dấu đã học hàng loạt cho một nhóm chữ Hán.
 * Nếu chưa đạt 100% đã học -> chuyển sang đánh dấu các chữ còn lại là đã học.
 * Nếu đã đạt 100% -> chuyển tất cả về trạng thái chưa học.
 */
export function getBulkLearnedActionState(
  kanjiIds: readonly string[],
  isKanjiLearned: (kanjiId: string) => boolean
): BulkLearnedActionState {
  const uniqueIds = dedupeNonEmptyKanjiIds(kanjiIds)
  let learnedCount = 0

  for (const id of uniqueIds) {
    if (isKanjiLearned(id)) {
      learnedCount += 1
    }
  }

  const totalCount = uniqueIds.length
  const isAllLearned = totalCount > 0 && learnedCount === totalCount
  const nextLearned = !isAllLearned
  const changedKanjiIds = uniqueIds.filter((id) => isKanjiLearned(id) !== nextLearned)

  return {
    totalCount,
    learnedCount,
    isAllLearned,
    nextLearned,
    changedKanjiIds,
  }
}
