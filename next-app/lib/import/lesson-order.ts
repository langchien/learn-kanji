const JLPT_RANK: Record<string, number> = {
  N5: 0,
  N4: 1,
  N3: 2,
  N2: 3,
  N1: 4,
}

/**
 * Compute natural sort index for a lesson based on JLPT level and lesson code.
 * Formula: rank * 10000 + number (N5=0..N1=4, other=9; last digit group in code or 9999).
 */
export function computeLessonOrderIndex(
  code: string,
  jlptLevel?: string | null
): number {
  const normalizedLevel = jlptLevel?.trim().toUpperCase() ?? ""
  const rank =
    normalizedLevel in JLPT_RANK ? JLPT_RANK[normalizedLevel] : 9

  const digitGroups = code.match(/\d+/g)
  const lastGroup = digitGroups?.[digitGroups.length - 1]
  const lessonNumber = lastGroup ? Number.parseInt(lastGroup, 10) : 9999

  return rank * 10000 + (Number.isFinite(lessonNumber) ? lessonNumber : 9999)
}
