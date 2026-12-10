import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const aggregationUrl = new URL('./aggregation.ts', import.meta.url).href
const {
  aggregateLessonProgress,
  calculatePercentage,
  mapTopMistakeItems,
  summarizeKanjiProgress,
  summarizeMistakeGroups,
} = (await import(aggregationUrl)) as typeof import('./aggregation')

describe('dashboard aggregation helpers', () => {
  it('calculates percentages safely across zero, partial, and full totals', () => {
    assert.equal(calculatePercentage(0, 0), 0)
    assert.equal(calculatePercentage(3, 0), 0)
    assert.equal(calculatePercentage(-2, 10), 0)
    assert.equal(calculatePercentage(1, 3), 33)
    assert.equal(calculatePercentage(2, 3), 67)
    assert.equal(calculatePercentage(5, 10), 50)
    assert.equal(calculatePercentage(12, 10), 100)
  })

  it('summarizes overall Kanji progress and clamps learned counts', () => {
    assert.deepEqual(summarizeKanjiProgress(0, 0), {
      totalKanjis: 0,
      learnedKanjis: 0,
      unlearnedKanjis: 0,
      learnedPercentage: 0,
    })

    assert.deepEqual(summarizeKanjiProgress(20, 7), {
      totalKanjis: 20,
      learnedKanjis: 7,
      unlearnedKanjis: 13,
      learnedPercentage: 35,
    })

    assert.deepEqual(summarizeKanjiProgress(8, 15), {
      totalKanjis: 8,
      learnedKanjis: 8,
      unlearnedKanjis: 0,
      learnedPercentage: 100,
    })
  })

  it('aggregates per-lesson progress while preserving order', () => {
    const lessons = aggregateLessonProgress([
      {
        id: 'l-1',
        code: 'N5-01',
        title: 'Bài 1: Thiên nhiên',
        jlptLevel: 'N5',
        kanjis: [
          { isLearned: true },
          { isLearned: true },
          { isLearned: false },
          { isLearned: false },
        ],
      },
      {
        id: 'l-2',
        code: 'N5-02',
        title: 'Bài 2: Trống',
        jlptLevel: null,
        kanjis: [],
      },
    ])

    assert.deepEqual(lessons, [
      {
        id: 'l-1',
        code: 'N5-01',
        title: 'Bài 1: Thiên nhiên',
        jlptLevel: 'N5',
        totalKanjis: 4,
        learnedKanjis: 2,
        percentage: 50,
      },
      {
        id: 'l-2',
        code: 'N5-02',
        title: 'Bài 2: Trống',
        jlptLevel: null,
        totalKanjis: 0,
        learnedKanjis: 0,
        percentage: 0,
      },
    ])
  })

  it('rolls up grouped mistake counts across ACTIVE and MASTERED statuses', () => {
    assert.deepEqual(summarizeMistakeGroups([]), {
      activeMistakesCount: 0,
      activeKanjiMistakes: 0,
      activeCompoundMistakes: 0,
      masteredMistakesCount: 0,
    })

    assert.deepEqual(
      summarizeMistakeGroups([
        { status: 'ACTIVE', itemType: 'KANJI', _count: { _all: 4 } },
        { status: 'ACTIVE', itemType: 'COMPOUND', _count: { _all: 3 } },
        { status: 'MASTERED', itemType: 'KANJI', _count: { _all: 5 } },
        { status: 'MASTERED', itemType: 'COMPOUND', _count: { _all: 2 } },
      ]),
      {
        activeMistakesCount: 7,
        activeKanjiMistakes: 4,
        activeCompoundMistakes: 3,
        masteredMistakesCount: 7,
      }
    )
  })

  it('maps top active mistake items and skips orphaned rows', () => {
    const date1 = new Date('2026-12-10T10:00:00Z')
    const date2 = new Date('2026-12-10T09:00:00Z')

    const mapped = mapTopMistakeItems([
      {
        id: 'm-1',
        itemType: 'KANJI',
        wrongCount: 5,
        lastWrongAt: date1,
        kanji: {
          character: '電',
          hanViet: 'ĐIỆN',
          meaningVi: 'Điện, tia chớp',
        },
        compound: null,
      },
      {
        id: 'm-2',
        itemType: 'COMPOUND',
        wrongCount: 3,
        lastWrongAt: date2,
        kanji: null,
        compound: {
          word: '電車',
          hanViet: 'Điện xa',
          meaningVi: 'Tàu điện',
        },
      },
      {
        id: 'm-orphan',
        itemType: 'KANJI',
        wrongCount: 2,
        lastWrongAt: date2,
        kanji: null,
        compound: null,
      },
    ])

    assert.deepEqual(mapped, [
      {
        id: 'm-1',
        itemType: 'KANJI',
        surface: '電',
        hanViet: 'ĐIỆN',
        meaningVi: 'Điện, tia chớp',
        wrongCount: 5,
        lastWrongAt: date1,
      },
      {
        id: 'm-2',
        itemType: 'COMPOUND',
        surface: '電車',
        hanViet: 'Điện xa',
        meaningVi: 'Tàu điện',
        wrongCount: 3,
        lastWrongAt: date2,
      },
    ])
  })
})
