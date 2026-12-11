import assert from "node:assert/strict"
import { describe, it } from "node:test"

const srsUrl = new URL("./srs.ts", import.meta.url).href
const {
  scheduleNext,
  previewIntervals,
  formatInterval,
  isDue,
  DEFAULT_EASE,
  MIN_EASE,
  MAX_INTERVAL_DAYS,
} = (await import(srsUrl)) as typeof import("./srs")

const NOW = new Date("2026-01-01T00:00:00.000Z")
const DAY = 24 * 60 * 60 * 1000

describe("flashcard SRS scheduleNext", () => {
  it("schedules a new card for every grade", () => {
    const again = scheduleNext(null, "AGAIN", NOW)
    assert.equal(again.repetitions, 0)
    assert.equal(again.lapses, 0)
    assert.equal(again.ease, 2.3)
    assert.equal(
      new Date(again.dueAt).getTime() - NOW.getTime(),
      10 * 60 * 1000
    )
    assert.equal(again.lastReviewedAt, NOW.toISOString())

    const hard = scheduleNext(null, "HARD", NOW)
    assert.equal(hard.intervalDays, 0.5)
    assert.equal(hard.repetitions, 0)
    assert.equal(hard.ease, 2.35)

    const good = scheduleNext(null, "GOOD", NOW)
    assert.equal(good.intervalDays, 1)
    assert.equal(good.repetitions, 1)
    assert.equal(good.ease, DEFAULT_EASE)
    assert.equal(new Date(good.dueAt).getTime(), NOW.getTime() + DAY)

    const easy = scheduleNext(null, "EASY", NOW)
    assert.equal(easy.intervalDays, 4)
    assert.equal(easy.repetitions, 1)
    assert.equal(easy.ease, 2.65)
  })

  it("follows SM-2 growth on consecutive GOOD answers", () => {
    let s = scheduleNext(null, "GOOD", NOW)
    s = scheduleNext(s, "GOOD", NOW)
    assert.equal(s.intervalDays, 6)
    assert.equal(s.repetitions, 2)
    s = scheduleNext(s, "GOOD", NOW)
    assert.equal(s.intervalDays, 15)
    s = scheduleNext(s, "GOOD", NOW)
    assert.equal(s.intervalDays, 38)
  })

  it("orders intervals AGAIN < HARD < GOOD < EASY for a review card", () => {
    const prev = scheduleNext(scheduleNext(null, "GOOD", NOW), "GOOD", NOW)
    const [a, h, g, e] = (["AGAIN", "HARD", "GOOD", "EASY"] as const).map(
      (grade) => scheduleNext(prev, grade, NOW).intervalDays
    )
    assert.ok(a < h && h < g && g < e, `${a} < ${h} < ${g} < ${e}`)
  })

  it("counts lapses on review cards, resets repetitions, and does not double-count consecutive AGAINs while relearning", () => {
    const prev = scheduleNext(scheduleNext(null, "GOOD", NOW), "GOOD", NOW)
    const lapsed = scheduleNext(prev, "AGAIN", NOW)
    assert.equal(lapsed.repetitions, 0)
    assert.equal(lapsed.lapses, 1)
    assert.equal(lapsed.ease, 2.3)

    // Consecutive AGAIN while repetitions === 0 lowers ease further without inflating lapses
    const lapsedAgain = scheduleNext(lapsed, "AGAIN", NOW)
    assert.equal(lapsedAgain.repetitions, 0)
    assert.equal(lapsedAgain.lapses, 1)
    assert.equal(lapsedAgain.ease, 2.1)

    const relearn = scheduleNext(lapsedAgain, "GOOD", NOW)
    assert.equal(relearn.intervalDays, 1)
    assert.equal(relearn.repetitions, 1)
    assert.equal(relearn.lapses, 1)
  })

  it("clamps ease at MIN_EASE (1.3) on repeated AGAIN/HARD grades", () => {
    let s = scheduleNext(null, "GOOD", NOW)
    for (let i = 0; i < 20; i++) {
      s = scheduleNext(s, i % 2 === 0 ? "AGAIN" : "HARD", NOW)
    }
    assert.equal(s.ease, MIN_EASE)
  })

  it("caps interval at MAX_INTERVAL_DAYS for very mature cards", () => {
    let s = scheduleNext(null, "EASY", NOW)
    for (let i = 0; i < 30; i++) {
      s = scheduleNext(s, "EASY", NOW)
    }
    assert.equal(s.intervalDays, MAX_INTERVAL_DAYS)
  })
})

describe("flashcard SRS labels and due detection", () => {
  it("formats intervals in short Vietnamese", () => {
    assert.equal(formatInterval(10 / 1440), "<10 phút")
    assert.equal(formatInterval(30 / 1440), "30 phút")
    assert.equal(formatInterval(0.5), "12 giờ")
    assert.equal(formatInterval(1), "1 ngày")
    assert.equal(formatInterval(60), "2 tháng")
    assert.equal(formatInterval(548), "1,5 năm")
  })

  it("previews labels for both new and review cards", () => {
    assert.deepEqual(previewIntervals(null, NOW), {
      AGAIN: "<10 phút",
      HARD: "12 giờ",
      GOOD: "1 ngày",
      EASY: "4 ngày",
    })

    const afterFirstGood = scheduleNext(null, "GOOD", NOW)
    assert.deepEqual(previewIntervals(afterFirstGood, NOW), {
      AGAIN: "<10 phút",
      HARD: "2 ngày",
      GOOD: "6 ngày",
      EASY: "8 ngày",
    })
  })

  it("detects due cards accurately at exact boundary", () => {
    assert.equal(isDue(null, NOW), true)
    assert.equal(isDue(undefined, NOW), true)
    const s = scheduleNext(null, "GOOD", NOW)
    assert.equal(isDue(s, NOW), false)
    assert.equal(isDue(s, new Date(NOW.getTime() + DAY - 1)), false)
    assert.equal(isDue(s, new Date(NOW.getTime() + DAY)), true)
  })
})
