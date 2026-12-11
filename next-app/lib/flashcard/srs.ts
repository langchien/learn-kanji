import type { FlashcardGrade, FlashcardSrsState } from "./types"

/**
 * Lặp lại ngắt quãng kiểu SM-2 (biến thể gần Anki), thuần TS để test được.
 *
 * - Thẻ mới / vừa quên (repetitions = 0):
 *   AGAIN 10 phút · HARD 12 giờ · GOOD 1 ngày · EASY 4 ngày
 * - Thẻ đang ôn (repetitions >= 1):
 *   AGAIN → quên: 10 phút, repetitions = 0, lapses + 1, ease − 0.2
 *   HARD  → max(interval × 1.2, interval + 1), ease − 0.15
 *   GOOD  → lần 2: 6 ngày (SM-2 cổ điển), sau đó interval × ease
 *   EASY  → GOOD × 1.3 (tối thiểu GOOD + 1), ease + 0.15
 */

export const DEFAULT_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_INTERVAL_DAYS = 36500

const MINUTE_IN_DAYS = 1 / (24 * 60)
const AGAIN_INTERVAL_DAYS = 10 * MINUTE_IN_DAYS
const NEW_HARD_INTERVAL_DAYS = 0.5
const NEW_GOOD_INTERVAL_DAYS = 1
const NEW_EASY_INTERVAL_DAYS = 4
const SECOND_GOOD_INTERVAL_DAYS = 6
const DAY_MS = 24 * 60 * 60 * 1000

function clampEase(ease: number): number {
  return Math.max(MIN_EASE, Math.round(ease * 100) / 100)
}

function clampInterval(days: number): number {
  if (days >= 1) {
    return Math.min(MAX_INTERVAL_DAYS, Math.round(days))
  }
  return days
}

interface NextCore {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
}

function computeNext(
  prev: FlashcardSrsState | null,
  grade: FlashcardGrade
): NextCore {
  const ease = prev?.ease ?? DEFAULT_EASE
  const repetitions = prev?.repetitions ?? 0
  const lapses = prev?.lapses ?? 0
  const interval = prev?.intervalDays ?? 0

  if (grade === "AGAIN") {
    return {
      ease: clampEase(ease - 0.2),
      intervalDays: AGAIN_INTERVAL_DAYS,
      repetitions: 0,
      lapses: repetitions > 0 ? lapses + 1 : lapses,
    }
  }

  if (repetitions === 0) {
    const intervalDays =
      grade === "HARD"
        ? NEW_HARD_INTERVAL_DAYS
        : grade === "GOOD"
          ? NEW_GOOD_INTERVAL_DAYS
          : NEW_EASY_INTERVAL_DAYS
    return {
      ease: clampEase(
        grade === "HARD" ? ease - 0.15 : grade === "EASY" ? ease + 0.15 : ease
      ),
      intervalDays,
      // HARD với thẻ mới vẫn xem như chưa thuộc hẳn
      repetitions: grade === "HARD" ? 0 : 1,
      lapses,
    }
  }

  const base = Math.max(interval, 1)
  const goodInterval = Math.max(
    repetitions === 1 ? SECOND_GOOD_INTERVAL_DAYS : base * ease,
    base + 1
  )

  if (grade === "HARD") {
    return {
      ease: clampEase(ease - 0.15),
      intervalDays: clampInterval(Math.max(base * 1.2, base + 1)),
      repetitions: repetitions + 1,
      lapses,
    }
  }

  if (grade === "GOOD") {
    return {
      ease: clampEase(ease),
      intervalDays: clampInterval(goodInterval),
      repetitions: repetitions + 1,
      lapses,
    }
  }

  return {
    ease: clampEase(ease + 0.15),
    intervalDays: clampInterval(
      Math.max(goodInterval * 1.3, Math.round(goodInterval) + 1)
    ),
    repetitions: repetitions + 1,
    lapses,
  }
}

export function scheduleNext(
  prev: FlashcardSrsState | null,
  grade: FlashcardGrade,
  now: Date
): FlashcardSrsState {
  const next = computeNext(prev, grade)
  return {
    ...next,
    dueAt: new Date(now.getTime() + next.intervalDays * DAY_MS).toISOString(),
    lastReviewedAt: now.toISOString(),
  }
}

/** Nhãn tiếng Việt ngắn cho một khoảng thời gian tính bằng ngày. */
export function formatInterval(days: number): string {
  const minutes = Math.round(days * 24 * 60)
  if (minutes <= 10) return "<10 phút"
  if (minutes < 60) return `${minutes} phút`
  const hours = minutes / 60
  if (hours < 24) return `${Math.round(hours)} giờ`
  if (days < 30) return `${Math.round(days)} ngày`
  if (days < 365) return `${Math.round(days / 30)} tháng`
  const years = Math.round((days / 365) * 10) / 10
  return `${String(years).replace(".", ",")} năm`
}

export function previewIntervals(
  prev: FlashcardSrsState | null,
  _now: Date
): Record<FlashcardGrade, string> {
  void _now
  return {
    AGAIN: formatInterval(computeNext(prev, "AGAIN").intervalDays),
    HARD: formatInterval(computeNext(prev, "HARD").intervalDays),
    GOOD: formatInterval(computeNext(prev, "GOOD").intervalDays),
    EASY: formatInterval(computeNext(prev, "EASY").intervalDays),
  }
}

/** Thẻ đến hạn khi chưa có trạng thái SRS (thẻ mới) hoặc dueAt <= now. */
export function isDue(state: FlashcardSrsState | null | undefined, now: Date) {
  if (!state) return true
  return new Date(state.dueAt).getTime() <= now.getTime()
}
