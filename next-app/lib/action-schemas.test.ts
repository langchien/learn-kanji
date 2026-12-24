import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  gradeInputSchema,
  loadDeckSchema,
  mistakeIdsSchema,
  recordMistakeSchema,
  scopeFilterSchema,
  snapshotSchema,
  srsStateSchema,
} from './action-schemas'

const VALID_SRS = {
  ease: 2.5,
  intervalDays: 6,
  repetitions: 2,
  lapses: 0,
  dueAt: '2026-12-24T08:00:00.000Z',
  lastReviewedAt: '2026-12-18T08:00:00.000Z',
}

describe('srsStateSchema', () => {
  it('accepts valid SRS state with ISO date or null lastReviewedAt', () => {
    assert.equal(srsStateSchema.safeParse(VALID_SRS).success, true)
    assert.equal(
      srsStateSchema.safeParse({ ...VALID_SRS, lastReviewedAt: null, intervalDays: 0 }).success,
      true
    )
  })

  it('rejects invalid dates, negative intervals/counts, non-integer counts, and non-finite ease', () => {
    const badDue = srsStateSchema.safeParse({ ...VALID_SRS, dueAt: 'not-a-date' })
    assert.equal(badDue.success, false)
    assert.equal(badDue.error.issues[0]?.message, 'Ngày đến hạn không hợp lệ.')

    const badLastReviewed = srsStateSchema.safeParse({
      ...VALID_SRS,
      lastReviewedAt: 'invalid-iso',
    })
    assert.equal(badLastReviewed.success, false)
    assert.equal(badLastReviewed.error.issues[0]?.message, 'Ngày ôn gần nhất không hợp lệ.')

    assert.equal(srsStateSchema.safeParse({ ...VALID_SRS, ease: Number.NaN }).success, false)
    assert.equal(
      srsStateSchema.safeParse({ ...VALID_SRS, ease: Number.POSITIVE_INFINITY }).success,
      false
    )
    assert.equal(srsStateSchema.safeParse({ ...VALID_SRS, intervalDays: -1 }).success, false)
    assert.equal(srsStateSchema.safeParse({ ...VALID_SRS, repetitions: 1.5 }).success, false)
    assert.equal(srsStateSchema.safeParse({ ...VALID_SRS, lapses: -1 }).success, false)
  })

  it('enforces MIN_EASE (1.3) boundary', () => {
    const belowMin = srsStateSchema.safeParse({ ...VALID_SRS, ease: 1.29 })
    assert.equal(belowMin.success, false)
    assert.equal(belowMin.error.issues[0]?.message, 'Hệ số dễ (ease) tối thiểu là 1.3.')

    assert.equal(srsStateSchema.safeParse({ ...VALID_SRS, ease: 1.3 }).success, true)
  })
})

describe('gradeInputSchema', () => {
  it('accepts valid KANJI and COMPOUND grades and trims itemId', () => {
    const kanji = gradeInputSchema.safeParse({
      itemType: 'KANJI',
      itemId: '  k-123  ',
      grade: 'GOOD',
    })
    assert.equal(kanji.success, true)
    if (kanji.success) {
      assert.equal(kanji.data.itemId, 'k-123')
    }

    assert.equal(
      gradeInputSchema.safeParse({
        itemType: 'COMPOUND',
        itemId: 'c-456',
        grade: 'AGAIN',
      }).success,
      true
    )
  })

  it('rejects blank itemId, invalid itemType, and invalid grade', () => {
    const blankId = gradeInputSchema.safeParse({
      itemType: 'KANJI',
      itemId: '   ',
      grade: 'EASY',
    })
    assert.equal(blankId.success, false)
    assert.equal(blankId.error.issues[0]?.message, 'Thiếu mã định danh thẻ.')

    assert.equal(
      gradeInputSchema.safeParse({ itemType: 'RADICAL', itemId: 'r-1', grade: 'GOOD' }).success,
      false
    )
    assert.equal(
      gradeInputSchema.safeParse({ itemType: 'KANJI', itemId: 'k-1', grade: 'PERFECT' }).success,
      false
    )
  })
})

describe('snapshotSchema', () => {
  it('accepts null previous state and valid previous SRS state', () => {
    assert.equal(
      snapshotSchema.safeParse({
        itemType: 'KANJI',
        itemId: 'k-1',
        previous: null,
      }).success,
      true
    )
    assert.equal(
      snapshotSchema.safeParse({
        itemType: 'COMPOUND',
        itemId: 'c-1',
        previous: VALID_SRS,
      }).success,
      true
    )
  })

  it('rejects missing itemId or malformed previous SRS state', () => {
    assert.equal(
      snapshotSchema.safeParse({
        itemType: 'KANJI',
        itemId: '',
        previous: null,
      }).success,
      false
    )
    assert.equal(
      snapshotSchema.safeParse({
        itemType: 'KANJI',
        itemId: 'k-1',
        previous: { ...VALID_SRS, dueAt: '9999-99-99' },
      }).success,
      false
    )
  })
})

describe('scopeFilterSchema', () => {
  it('accepts all 5 valid sources and optional fields', () => {
    assert.equal(scopeFilterSchema.safeParse({ source: 'all' }).success, true)
    assert.equal(
      scopeFilterSchema.safeParse({ source: 'lesson', lessonId: '  l-1  ' }).success,
      true
    )
    assert.equal(
      scopeFilterSchema.safeParse({ source: 'lessons', lessonIds: ['l-1', ' l-2 '] }).success,
      true
    )
    assert.equal(
      scopeFilterSchema.safeParse({
        source: 'radical',
        radicalId: 'r-1',
        variantToBaseRadicalMap: { v1: 'b1' },
      }).success,
      true
    )
    assert.equal(
      scopeFilterSchema.safeParse({ source: 'topic', topicId: 't-1', onlyLearned: true }).success,
      true
    )
  })

  it('rejects unknown source, empty lessonIds entry, and invalid variantToBaseRadicalMap', () => {
    assert.equal(scopeFilterSchema.safeParse({ source: 'unknown' }).success, false)
    assert.equal(
      scopeFilterSchema.safeParse({ source: 'lessons', lessonIds: ['l-1', '   '] }).success,
      false
    )
    assert.equal(scopeFilterSchema.safeParse({ source: 'lesson', lessonId: '' }).success, false)
    assert.equal(
      scopeFilterSchema.safeParse({
        source: 'radical',
        variantToBaseRadicalMap: { v1: 123 },
      }).success,
      false
    )
    assert.equal(
      scopeFilterSchema.safeParse({
        source: 'radical',
        variantToBaseRadicalMap: ['v1'],
      }).success,
      false
    )
  })
})

describe('loadDeckSchema', () => {
  it('accepts valid modes, optional filter, and boundary limits (1, 500, null, undefined)', () => {
    assert.equal(
      loadDeckSchema.safeParse({
        scope: { source: 'all' },
        mode: 'due',
        filter: 'kanji',
        limit: 1,
      }).success,
      true
    )
    assert.equal(
      loadDeckSchema.safeParse({
        scope: { source: 'lesson', lessonId: 'l1' },
        mode: 'all',
        filter: 'compound',
        limit: 500,
      }).success,
      true
    )
    assert.equal(
      loadDeckSchema.safeParse({
        scope: { source: 'all' },
        mode: 'due',
        limit: null,
      }).success,
      true
    )
    assert.equal(
      loadDeckSchema.safeParse({
        scope: { source: 'all' },
        mode: 'all',
      }).success,
      true
    )
  })

  it('rejects invalid scope, mode, filter, and out-of-range/non-integer limits', () => {
    assert.equal(loadDeckSchema.safeParse({ scope: null, mode: 'due' }).success, false)
    assert.equal(loadDeckSchema.safeParse({ scope: 'all', mode: 'due' }).success, false)
    assert.equal(
      loadDeckSchema.safeParse({ scope: { source: 'all' }, mode: 'random' }).success,
      false
    )
    assert.equal(
      loadDeckSchema.safeParse({ scope: { source: 'all' }, mode: 'due', filter: 'radical' })
        .success,
      false
    )
    assert.equal(
      loadDeckSchema.safeParse({ scope: { source: 'all' }, mode: 'due', limit: 0 }).success,
      false
    )
    assert.equal(
      loadDeckSchema.safeParse({ scope: { source: 'all' }, mode: 'due', limit: 501 }).success,
      false
    )
    assert.equal(
      loadDeckSchema.safeParse({ scope: { source: 'all' }, mode: 'due', limit: 12.5 }).success,
      false
    )
  })
})

describe('recordMistakeSchema', () => {
  it('accepts matching itemType and ID and trims whitespace', () => {
    const kanji = recordMistakeSchema.safeParse({ itemType: 'KANJI', kanjiId: '  k-1  ' })
    assert.equal(kanji.success, true)
    if (kanji.success) {
      assert.equal(kanji.data.kanjiId, 'k-1')
    }

    const compound = recordMistakeSchema.safeParse({
      itemType: 'COMPOUND',
      compoundId: '  c-1  ',
    })
    assert.equal(compound.success, true)
    if (compound.success) {
      assert.equal(compound.data.compoundId, 'c-1')
    }
  })

  it('rejects mismatched or missing/duplicate IDs via superRefine with exact Vietnamese messages', () => {
    const kanjiMissing = recordMistakeSchema.safeParse({ itemType: 'KANJI' })
    assert.equal(kanjiMissing.success, false)
    assert.equal(
      kanjiMissing.error.issues[0]?.message,
      'Mục lỗi KANJI phải có đúng kanjiId và không có compoundId.'
    )

    const kanjiWithCompound = recordMistakeSchema.safeParse({
      itemType: 'KANJI',
      kanjiId: 'k-1',
      compoundId: 'c-1',
    })
    assert.equal(kanjiWithCompound.success, false)
    assert.equal(
      kanjiWithCompound.error.issues[0]?.message,
      'Mục lỗi KANJI phải có đúng kanjiId và không có compoundId.'
    )

    const kanjiWrongKey = recordMistakeSchema.safeParse({
      itemType: 'KANJI',
      compoundId: 'c-1',
    })
    assert.equal(kanjiWrongKey.success, false)

    const compoundMissing = recordMistakeSchema.safeParse({ itemType: 'COMPOUND' })
    assert.equal(compoundMissing.success, false)
    assert.equal(
      compoundMissing.error.issues[0]?.message,
      'Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId.'
    )

    const compoundWithKanji = recordMistakeSchema.safeParse({
      itemType: 'COMPOUND',
      kanjiId: 'k-1',
      compoundId: 'c-1',
    })
    assert.equal(compoundWithKanji.success, false)
    assert.equal(
      compoundWithKanji.error.issues[0]?.message,
      'Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId.'
    )

    assert.equal(
      recordMistakeSchema.safeParse({ itemType: 'KANJI', kanjiId: '   ' }).success,
      false
    )
    assert.equal(
      recordMistakeSchema.safeParse({ itemType: 'OTHER', kanjiId: 'k-1' }).success,
      false
    )
  })
})

describe('mistakeIdsSchema', () => {
  it('accepts empty array and trims non-empty string IDs', () => {
    assert.equal(mistakeIdsSchema.safeParse([]).success, true)
    const res = mistakeIdsSchema.safeParse(['  m-1 ', 'm-2'])
    assert.equal(res.success, true)
    if (res.success) {
      assert.deepEqual(res.data, ['m-1', 'm-2'])
    }
  })

  it('rejects blank strings or non-string entries', () => {
    assert.equal(mistakeIdsSchema.safeParse(['m-1', '   ']).success, false)
    assert.equal(mistakeIdsSchema.safeParse([123]).success, false)
    assert.equal(mistakeIdsSchema.safeParse('m-1').success, false)
  })
})
