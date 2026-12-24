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

const treeUrl = new URL('../lesson-folders/tree.ts', import.meta.url).href
const { buildLessonFolderTree } = (await import(treeUrl)) as typeof import('../lesson-folders/tree')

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
        folderId: null,
        kanjiIds: ['l-1:0', 'l-1:1', 'l-1:2', 'l-1:3'],
        learnedKanjiIds: ['l-1:0', 'l-1:1'],
        totalKanjis: 4,
        learnedKanjis: 2,
        percentage: 50,
      },
      {
        id: 'l-2',
        code: 'N5-02',
        title: 'Bài 2: Trống',
        jlptLevel: null,
        folderId: null,
        kanjiIds: [],
        learnedKanjiIds: [],
        totalKanjis: 0,
        learnedKanjis: 0,
        percentage: 0,
      },
    ])
  })

  it('populates folderId and kanjiIds for deduplicated folder tree progress', () => {
    const lessons = aggregateLessonProgress([
      {
        id: 'l-1',
        code: 'N5-01',
        title: 'Bài 1',
        jlptLevel: 'N5',
        folderId: 'f-root',
        kanjis: [
          { kanjiId: 'k-1', isLearned: true },
          { kanjiId: 'k-2', isLearned: false },
        ],
      },
      {
        id: 'l-2',
        code: 'N5-02',
        title: 'Bài 2',
        jlptLevel: 'N5',
        folderId: 'f-child',
        kanjis: [
          { kanjiId: 'k-2', isLearned: false },
          { kanjiId: 'k-3', isLearned: true },
          { kanjiId: 'k-4', isLearned: true },
        ],
      },
      {
        id: 'l-3',
        code: 'N5-03',
        title: 'Bài gốc',
        jlptLevel: null,
        folderId: null,
        kanjis: [{ kanjiId: 'k-5', isLearned: false }],
      },
    ])

    assert.equal(lessons[0].folderId, 'f-root')
    assert.deepEqual(lessons[0].kanjiIds, ['k-1', 'k-2'])
    assert.deepEqual(lessons[0].learnedKanjiIds, ['k-1'])

    const tree = buildLessonFolderTree(
      [
        { id: 'f-root', name: 'N5', parentId: null, orderIndex: 0 },
        { id: 'f-child', name: 'Tuần 1', parentId: 'f-root', orderIndex: 0 },
      ],
      lessons,
      {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => lesson.kanjiIds,
        getLearnedKanjiIds: (lesson) => lesson.learnedKanjiIds,
      }
    )

    assert.equal(tree.roots.length, 1)
    assert.equal(tree.rootLessons.length, 1)
    assert.equal(tree.rootLessons[0].id, 'l-3')

    const rootNode = tree.roots[0]
    assert.equal(rootNode.totalKanjiCount, 4) // k-1, k-2, k-3, k-4 (k-2 deduplicated)
    assert.equal(rootNode.learnedKanjiCount, 3) // k-1, k-3, k-4
    assert.equal(rootNode.percentage, 75)
    assert.deepEqual(rootNode.descendantLessonIds, ['l-1', 'l-2'])

    const childNode = rootNode.children[0]
    assert.equal(childNode.totalKanjiCount, 3)
    assert.equal(childNode.learnedKanjiCount, 2)
    assert.equal(childNode.percentage, 67)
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
