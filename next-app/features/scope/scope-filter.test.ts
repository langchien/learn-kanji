import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { resolveQuizSearchParams } from '@/features/quiz/resolve-quiz-search-params'
import { buildRadicalGroup } from '@/lib/learn/radical-group'
import type { LessonFolderRecord } from '@/lib/lesson-folders/tree'
import {
  filterQuizScope,
  type QuizLessonOption,
  type QuizWorkspaceData,
  type ScopedCompoundItem,
  type ScopedKanjiItem,
} from '@/lib/quiz/scope'

function makeKanji(overrides: Partial<ScopedKanjiItem> & Pick<ScopedKanjiItem, 'id' | 'character'>): ScopedKanjiItem {
  return {
    hanViet: 'HÁN',
    meaningVi: 'Nghĩa',
    mnemonic: 'Chiết tự',
    similarKanjis: [],
    lessonIds: [],
    isLearned: false,
    topicIds: [],
    baseRadicalIds: [],
    radicals: [],
    ...overrides,
  }
}

function makeCompound(
  id: string,
  word: string,
  kanjiIds: string[]
): ScopedCompoundItem {
  return {
    id,
    word,
    hanViet: word,
    meaningVi: `Nghĩa ${word}`,
    note: null,
    kanjiIds,
  }
}

const KANJIS: ScopedKanjiItem[] = [
  makeKanji({
    id: 'k-hai',
    character: '海',
    hanViet: 'HẢI',
    meaningVi: 'Biển',
    lessonIds: ['l1'],
    topicIds: ['t-nature'],
    baseRadicalIds: ['rad-water'],
    isLearned: true,
  }),
  makeKanji({
    id: 'k-thuy',
    character: '水',
    hanViet: 'THỦY',
    meaningVi: 'Nước',
    lessonIds: ['l1', 'l2'],
    topicIds: ['t-nature'],
    baseRadicalIds: ['rad-water'],
    isLearned: false,
  }),
  makeKanji({
    id: 'k-dien',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện',
    lessonIds: ['l2'],
    topicIds: ['t-tech'],
    baseRadicalIds: ['rad-rain'],
    isLearned: true,
  }),
  makeKanji({
    id: 'k-xa',
    character: '車',
    hanViet: 'XA',
    meaningVi: 'Xe',
    lessonIds: ['l3'],
    topicIds: ['t-tech', 't-travel'],
    baseRadicalIds: ['rad-cart'],
    isLearned: false,
  }),
]

const COMPOUNDS: ScopedCompoundItem[] = [
  makeCompound('c-haisan', '海産', ['k-hai']),
  makeCompound('c-haithuy', '海水', ['k-hai', 'k-thuy']),
  makeCompound('c-densha', '電車', ['k-dien', 'k-xa']),
  makeCompound('c-suisha', '水車', ['k-thuy', 'k-xa']),
  makeCompound('c-orphan', '不明', []),
]

const VARIANT_TO_BASE_RADICAL_MAP: Record<string, string> = {
  'rad-water-var': 'rad-water',
  'rad-water-dot': 'rad-water',
}

describe('filterQuizScope', () => {
  it('returns all kanjis and all compounds (including unlinked) when source is all without onlyLearned', () => {
    const result = filterQuizScope(KANJIS, COMPOUNDS, { source: 'all' })
    assert.deepEqual(
      result.kanjis.map((k) => k.id),
      ['k-hai', 'k-thuy', 'k-dien', 'k-xa']
    )
    assert.deepEqual(
      result.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-densha', 'c-suisha', 'c-orphan']
    )
  })

  it('filters learned kanjis and linked compounds when source is all with onlyLearned: true', () => {
    const result = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'all',
      onlyLearned: true,
    })
    assert.deepEqual(
      result.kanjis.map((k) => k.id),
      ['k-hai', 'k-dien']
    )
    // c-suisha (k-thuy, k-xa) và c-orphan ([]) đều không gắn với chữ đã học nào
    assert.deepEqual(
      result.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-densha']
    )
  })

  it('filters by single lesson and combines with onlyLearned', () => {
    const allInL1 = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'lesson',
      lessonId: 'l1',
    })
    assert.deepEqual(
      allInL1.kanjis.map((k) => k.id),
      ['k-hai', 'k-thuy']
    )
    assert.deepEqual(
      allInL1.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-suisha']
    )

    const learnedInL1 = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'lesson',
      lessonId: 'l1',
      onlyLearned: true,
    })
    assert.deepEqual(
      learnedInL1.kanjis.map((k) => k.id),
      ['k-hai']
    )
    assert.deepEqual(
      learnedInL1.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy']
    )

    const missingLesson = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'lesson',
      lessonId: '',
    })
    assert.deepEqual(missingLesson.kanjis, [])
    assert.deepEqual(missingLesson.compounds, [])
  })

  it('filters by multiple lessons, deduplicates shared kanjis, and handles empty selection', () => {
    const res = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'lessons',
      lessonIds: ['l1', 'l2'],
    })
    // k-thuy nằm trong cả l1 & l2 nhưng chỉ xuất hiện 1 lần
    assert.deepEqual(
      res.kanjis.map((k) => k.id),
      ['k-hai', 'k-thuy', 'k-dien']
    )
    assert.deepEqual(
      res.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-densha', 'c-suisha']
    )

    const learnedRes = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'lessons',
      lessonIds: ['l1', 'l2'],
      onlyLearned: true,
    })
    assert.deepEqual(
      learnedRes.kanjis.map((k) => k.id),
      ['k-hai', 'k-dien']
    )

    const empty = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'lessons',
      lessonIds: [],
    })
    assert.deepEqual(empty.kanjis, [])
    assert.deepEqual(empty.compounds, [])
  })

  it('filters by radical and normalizes variant radicalId via variantToBaseRadicalMap', () => {
    const viaVariant = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'radical',
      radicalId: 'rad-water-var',
      variantToBaseRadicalMap: VARIANT_TO_BASE_RADICAL_MAP,
    })
    assert.deepEqual(
      viaVariant.kanjis.map((k) => k.id),
      ['k-hai', 'k-thuy']
    )
    assert.deepEqual(
      viaVariant.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-suisha']
    )

    const viaBase = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'radical',
      radicalId: 'rad-water',
      variantToBaseRadicalMap: VARIANT_TO_BASE_RADICAL_MAP,
      onlyLearned: true,
    })
    assert.deepEqual(
      viaBase.kanjis.map((k) => k.id),
      ['k-hai']
    )
    assert.deepEqual(
      viaBase.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy']
    )

    // Không có map thì variantId không khớp baseRadicalIds
    const withoutMap = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'radical',
      radicalId: 'rad-water-var',
    })
    assert.deepEqual(withoutMap.kanjis, [])
    assert.deepEqual(withoutMap.compounds, [])

    const missingRadical = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'radical',
      radicalId: undefined,
    })
    assert.deepEqual(missingRadical.kanjis, [])
  })

  it('filters by topic and combines with onlyLearned', () => {
    const tech = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'topic',
      topicId: 't-tech',
    })
    assert.deepEqual(
      tech.kanjis.map((k) => k.id),
      ['k-dien', 'k-xa']
    )
    assert.deepEqual(
      tech.compounds.map((c) => c.id),
      ['c-densha', 'c-suisha']
    )

    const learnedTravel = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'topic',
      topicId: 't-travel',
      onlyLearned: true,
    })
    assert.deepEqual(learnedTravel.kanjis, [])
    assert.deepEqual(learnedTravel.compounds, [])

    const emptyTopic = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'topic',
      topicId: '',
    })
    assert.deepEqual(emptyTopic.kanjis, [])
    assert.deepEqual(emptyTopic.compounds, [])
  })

  it('filters by folder using descendantLessonIds or computing from lessonFolders + lessons', () => {
    const folders: LessonFolderRecord[] = [
      { id: 'f-root', name: 'JLPT N5', parentId: null, orderIndex: 0 },
      { id: 'f-sub', name: 'Thiên nhiên', parentId: 'f-root', orderIndex: 0 },
      { id: 'f-empty', name: 'Trống', parentId: null, orderIndex: 1 },
    ]
    const lessons: Pick<QuizLessonOption, 'id' | 'folderId'>[] = [
      { id: 'l1', folderId: 'f-sub' },
      { id: 'l2', folderId: 'f-root' },
      { id: 'l3', folderId: null },
    ]

    // Cây nhiều cấp: f-root chứa l2 trực tiếp và l1 qua f-sub -> khử trùng lặp k-thuy
    const viaTree = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'folder',
      folderId: 'f-root',
      lessonFolders: folders,
      lessons,
    })
    assert.deepEqual(
      viaTree.kanjis.map((k) => k.id),
      ['k-hai', 'k-thuy', 'k-dien']
    )
    assert.deepEqual(
      viaTree.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-densha', 'c-suisha']
    )

    // Kết hợp onlyLearned: true
    const viaTreeLearned = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'folder',
      folderId: 'f-root',
      lessonFolders: folders,
      lessons,
      onlyLearned: true,
    })
    assert.deepEqual(
      viaTreeLearned.kanjis.map((k) => k.id),
      ['k-hai', 'k-dien']
    )
    assert.deepEqual(
      viaTreeLearned.compounds.map((c) => c.id),
      ['c-haisan', 'c-haithuy', 'c-densha']
    )

    // Ưu tiên descendantLessonIds khi được truyền trực tiếp
    const viaExplicit = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'folder',
      folderId: 'f-root',
      descendantLessonIds: ['l1'],
      lessonFolders: folders,
      lessons,
    })
    assert.deepEqual(
      viaExplicit.kanjis.map((k) => k.id),
      ['k-hai', 'k-thuy']
    )

    // Thư mục rỗng hoặc thiếu thông tin -> trả rỗng
    const emptyFolder = filterQuizScope(KANJIS, COMPOUNDS, {
      source: 'folder',
      folderId: 'f-empty',
      lessonFolders: folders,
      lessons,
    })
    assert.deepEqual(emptyFolder.kanjis, [])
    assert.deepEqual(emptyFolder.compounds, [])
  })
})

describe('resolveQuizSearchParams', () => {
  it('resolves folder source when folderId exists and falls back to all otherwise', () => {
    const workspace: QuizWorkspaceData = {
      kanjis: [],
      compounds: [],
      lessons: [
        { id: 'l1', code: 'L01', title: 'Bài 1', jlptLevel: 'N5', folderId: 'f-n5', kanjiCount: 0 },
      ],
      lessonFolders: [{ id: 'f-n5', name: 'JLPT N5', parentId: null, orderIndex: 0 }],
      radicals: [],
      allRadicals: [],
      topics: [],
      quizSets: [],
      variantToBaseRadicalMap: {},
    }

    assert.deepEqual(
      resolveQuizSearchParams({
        rawSource: 'folder',
        rawId: 'f-n5',
        workspace,
        mistakeRows: [],
      }),
      { initialSource: 'folder', initialTargetId: 'f-n5', initialMistakeSelection: null }
    )

    assert.deepEqual(
      resolveQuizSearchParams({
        rawSource: 'folder',
        rawId: 'missing-folder',
        workspace,
        mistakeRows: [],
      }),
      { initialSource: 'all', initialMistakeSelection: null }
    )
  })
})

describe('buildRadicalGroup', () => {
  it('merges base radical and variant radical kanji links without duplicates and skips unknown ids', () => {
    const group = buildRadicalGroup(
      {
        id: 'rad-water',
        symbol: '水',
        nameVi: 'Thủy',
        meaningVi: 'Nước',
        kanjis: [{ kanjiId: 'k-thuy' }, { kanjiId: 'k-unknown' }],
        variants: [
          {
            id: 'rad-water-var',
            symbol: '氵',
            nameVi: 'Ba chấm thủy',
            meaningVi: 'Nước',
            kanjis: [{ kanjiId: 'k-hai' }, { kanjiId: 'k-thuy' }],
          },
          {
            id: 'rad-water-dot',
            symbol: '氺',
            nameVi: 'Thủy dưới',
            meaningVi: 'Nước',
            kanjis: [{ kanjiId: 'k-hai' }, { kanjiId: 'k-dien' }],
          },
        ],
      },
      {
        'k-hai': { id: 'k-hai', isLearned: true },
        'k-thuy': { id: 'k-thuy', isLearned: false },
        'k-dien': { id: 'k-dien', isLearned: true },
      }
    )

    assert.equal(group.id, 'rad-water')
    assert.equal(group.symbol, '水')
    assert.equal(group.variants.length, 2)
    assert.deepEqual(group.kanjiIds, ['k-thuy', 'k-hai', 'k-dien'])
    assert.equal(group.totalCount, 3)
    assert.equal(group.learnedCount, 2)
  })
})
