import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  assembleScopedCompounds,
  collectMissingKanjiIds,
  mapKanjiToInput,
  type RawScopedCompoundSelection,
} from './queries'
import type { QuizKanjiInput } from './types'

function makeKanji(id: string, character: string, hanViet: string): QuizKanjiInput {
  return {
    id,
    character,
    hanViet,
    meaningVi: `Nghĩa ${hanViet}`,
    mnemonic: `Mẹo nhớ ${character}`,
    similarKanjis: [],
    lessonIds: ['lesson-1'],
    radicals: [
      {
        radicalId: `rad-${id}`,
        symbol: character,
        nameVi: hanViet,
        meaningVi: `Nghĩa bộ ${hanViet}`,
        isPrimary: true,
        baseRadicalId: `rad-${id}`,
      },
    ],
  }
}

describe('mapKanjiToInput', () => {
  it('maps lessons and resolves baseRadicalId from variantOfId with fallback to radical.id', () => {
    const mapped = mapKanjiToInput({
      id: 'k-1',
      character: '河',
      hanViet: 'HÀ',
      meaningVi: 'Con sông',
      mnemonic: 'Có nước và khả năng chảy',
      similarKanjis: ['何'],
      lessons: [{ lessonId: 'l-1' }, { lessonId: 'l-2' }],
      radicals: [
        {
          isPrimary: true,
          radical: {
            id: 'rad-sanzui',
            symbol: '氵',
            nameVi: 'Chấm thủy',
            meaningVi: 'Nước',
            variantOfId: 'rad-water',
          },
        },
        {
          isPrimary: false,
          radical: {
            id: 'rad-kou',
            symbol: '口',
            nameVi: 'Khẩu',
            meaningVi: 'Miệng',
            variantOfId: null,
          },
        },
      ],
    })

    assert.deepEqual(mapped.lessonIds, ['l-1', 'l-2'])
    assert.deepEqual(
      mapped.radicals.map((r) => ({ radicalId: r.radicalId, baseRadicalId: r.baseRadicalId })),
      [
        { radicalId: 'rad-sanzui', baseRadicalId: 'rad-water' },
        { radicalId: 'rad-kou', baseRadicalId: 'rad-kou' },
      ]
    )
  })
})

describe('collectMissingKanjiIds', () => {
  it('returns empty array when all compound kanjis are already present (onlyLearned = false)', () => {
    const k1 = makeKanji('k-1', '学', 'HỌC')
    const k2 = makeKanji('k-2', '校', 'HIỆU')
    const map = new Map<string, QuizKanjiInput>([
      [k1.id, k1],
      [k2.id, k2],
    ])
    const rawCompounds: RawScopedCompoundSelection[] = [
      {
        id: 'c-1',
        word: '学校',
        hanViet: 'HỌC HIỆU',
        meaningVi: 'Trường học',
        note: null,
        kanjis: [
          { position: 0, kanjiId: 'k-1' },
          { position: 1, kanjiId: 'k-2' },
        ],
      },
    ]

    assert.deepEqual(collectMissingKanjiIds(rawCompounds, map), [])
  })

  it('collects deduplicated missing kanjiIds for mixed learned and unlearned compounds', () => {
    const learned = makeKanji('k-1', '学', 'HỌC')
    const map = new Map<string, QuizKanjiInput>([[learned.id, learned]])
    const rawCompounds: RawScopedCompoundSelection[] = [
      {
        id: 'c-1',
        word: '学校',
        hanViet: 'HỌC HIỆU',
        meaningVi: 'Trường học',
        note: null,
        kanjis: [
          { position: 0, kanjiId: 'k-1' },
          { position: 1, kanjiId: 'k-2' },
        ],
      },
      {
        id: 'c-2',
        word: '校長',
        hanViet: 'HIỆU TRƯỞNG',
        meaningVi: 'Hiệu trưởng',
        note: null,
        kanjis: [
          { position: 0, kanjiId: 'k-2' },
          { position: 1, kanjiId: 'k-3' },
        ],
      },
    ]

    assert.deepEqual(collectMissingKanjiIds(rawCompounds, map), ['k-2', 'k-3'])
  })
})

describe('assembleScopedCompounds', () => {
  it('assembles compounds when all kanjis are in map (onlyLearned = false)', () => {
    const k1 = makeKanji('k-1', '学', 'HỌC')
    const k2 = makeKanji('k-2', '校', 'HIỆU')
    const map = new Map<string, QuizKanjiInput>([
      [k1.id, k1],
      [k2.id, k2],
    ])

    const result = assembleScopedCompounds(
      [
        {
          id: 'c-1',
          word: '学校',
          hanViet: 'HỌC HIỆU',
          meaningVi: 'Trường học',
          note: 'Cơ bản',
          kanjis: [
            { position: 0, kanjiId: 'k-1' },
            { position: 1, kanjiId: 'k-2' },
          ],
        },
      ],
      map
    )

    assert.equal(result.length, 1)
    assert.deepEqual(result[0], {
      id: 'c-1',
      word: '学校',
      hanViet: 'HỌC HIỆU',
      meaningVi: 'Trường học',
      note: 'Cơ bản',
      kanjiIds: ['k-1', 'k-2'],
      kanjiLinks: [
        { position: 0, kanji: k1 },
        { position: 1, kanji: k2 },
      ],
    })
  })

  it('assembles mixed learned and additionally fetched unlearned kanjis', () => {
    const kLearned = makeKanji('k-1', '学', 'HỌC')
    const kFetched = makeKanji('k-2', '生', 'SINH')
    const map = new Map<string, QuizKanjiInput>([[kLearned.id, kLearned]])

    const rawCompounds: RawScopedCompoundSelection[] = [
      {
        id: 'c-1',
        word: '学生',
        hanViet: 'HỌC SINH',
        meaningVi: 'Học sinh',
        note: null,
        kanjis: [
          { position: 0, kanjiId: 'k-1' },
          { position: 1, kanjiId: 'k-2' },
        ],
      },
    ]

    const missing = collectMissingKanjiIds(rawCompounds, map)
    assert.deepEqual(missing, ['k-2'])

    map.set(kFetched.id, kFetched)
    const result = assembleScopedCompounds(rawCompounds, map)

    assert.deepEqual(result[0]?.kanjiIds, ['k-1', 'k-2'])
    assert.deepEqual(
      result[0]?.kanjiLinks?.map((link) => ({ position: link.position, id: link.kanji.id })),
      [
        { position: 0, id: 'k-1' },
        { position: 1, id: 'k-2' },
      ]
    )
  })

  it('preserves position order and deduplicates kanjiIds', () => {
    const k1 = makeKanji('k-1', '日', 'NHẬT')
    const k2 = makeKanji('k-2', '本', 'BẢN')
    const map = new Map<string, QuizKanjiInput>([
      [k1.id, k1],
      [k2.id, k2],
    ])

    const result = assembleScopedCompounds(
      [
        {
          id: 'c-repeat',
          word: '日毎日',
          hanViet: 'NHẬT BẢN NHẬT',
          meaningVi: 'Thử nghiệm lặp chữ',
          note: null,
          kanjis: [
            { position: 2, kanjiId: 'k-1' },
            { position: 0, kanjiId: 'k-1' },
            { position: 1, kanjiId: 'k-2' },
          ],
        },
      ],
      map
    )

    assert.deepEqual(result[0]?.kanjiIds, ['k-1', 'k-2'])
    assert.deepEqual(
      result[0]?.kanjiLinks?.map((link) => ({ position: link.position, id: link.kanji.id })),
      [
        { position: 0, id: 'k-1' },
        { position: 1, id: 'k-2' },
        { position: 2, id: 'k-1' },
      ]
    )
  })

  it('safely skips kanjiLinks whose kanjiId is missing from the map without crashing', () => {
    const k1 = makeKanji('k-1', '水', 'THỦY')
    const map = new Map<string, QuizKanjiInput>([[k1.id, k1]])

    const result = assembleScopedCompounds(
      [
        {
          id: 'c-missing',
          word: '水道',
          hanViet: 'THỦY ĐẠO',
          meaningVi: 'Đường nước',
          note: null,
          kanjis: [
            { position: 0, kanjiId: 'k-1' },
            { position: 1, kanjiId: 'k-missing' },
          ],
        },
      ],
      map
    )

    assert.deepEqual(result[0]?.kanjiIds, ['k-1', 'k-missing'])
    assert.deepEqual(result[0]?.kanjiLinks, [{ position: 0, kanji: k1 }])
  })
})
