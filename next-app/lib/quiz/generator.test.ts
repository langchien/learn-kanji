import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type {
  GeminiQuizSetInput,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizRadicalCatalogItem,
} from './types'

import { buildCompoundToMeaningQuestion } from '@/features/quiz/generators/compound-to-meaning'
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from '@/features/quiz/generators/eligibility'
import { buildFillBlankCompoundQuestion } from '@/features/quiz/generators/fill-blank-compound'
import { adaptGeminiQuizSet } from '@/features/quiz/generators/gemini-adapter'
import { generateDbQuizQuestions } from '@/features/quiz/generators/generate-db-quiz'
import { buildIdentifyRadicalQuestion } from '@/features/quiz/generators/identify-radical'
import { buildKanjiToHanVietQuestion } from '@/features/quiz/generators/kanji-to-han-viet'
import { buildMatchingPairsQuestion } from '@/features/quiz/generators/matching-pairs'
import { buildMeaningToKanjiQuestion } from '@/features/quiz/generators/meaning-to-kanji'

function makeSeededRng(seed = 42): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

const SAMPLE_KANJIS: QuizKanjiInput[] = [
  {
    id: 'k-den',
    character: '電',
    hanViet: 'ĐIỆN',
    meaningVi: 'Điện, tia chớp',
    mnemonic: 'Mưa (雨) rơi xuống cánh đồng (田) kéo theo tia chớp lóe đuôi dài bên dưới → Điện.',
    similarKanjis: ['雷', '雪', '雲'],
    lessonIds: ['lesson-n5-01'],
    radicals: [
      {
        radicalId: 'rad-vu',
        symbol: '雨',
        nameVi: 'Vũ',
        meaningVi: 'Mưa',
        isPrimary: true,
        baseRadicalId: 'rad-vu',
      },
    ],
  },
  {
    id: 'k-xa',
    character: '車',
    hanViet: 'XA',
    meaningVi: 'Xe cộ',
    mnemonic: 'Hình ảnh chiếc xe nhìn từ trên xuống → Xa.',
    similarKanjis: [],
    lessonIds: ['lesson-n5-01'],
    radicals: [
      {
        radicalId: 'rad-xa',
        symbol: '車',
        nameVi: 'Xa',
        meaningVi: 'Xe',
        isPrimary: true,
        baseRadicalId: 'rad-xa',
      },
    ],
  },
  {
    id: 'k-thoai',
    character: '話',
    hanViet: 'THOẠI',
    meaningVi: 'Nói chuyện',
    mnemonic: 'Dùng lời nói (言) và cái lưỡi (舌) để trò chuyện → Thoại.',
    similarKanjis: [],
    lessonIds: ['lesson-n5-01'],
    radicals: [
      {
        radicalId: 'rad-ngon',
        symbol: '言',
        nameVi: 'Ngôn',
        meaningVi: 'Lời nói',
        isPrimary: true,
        baseRadicalId: 'rad-ngon',
      },
    ],
  },
  {
    id: 'k-hai',
    character: '海',
    hanViet: 'HẢI',
    meaningVi: 'Biển',
    mnemonic: 'Nơi nước (氵) lúc nào cũng (毎) dâng đầy → Biển.',
    similarKanjis: [],
    lessonIds: ['lesson-n5-01'],
    radicals: [
      {
        radicalId: 'rad-cham-thuy',
        symbol: '氵',
        nameVi: 'Thủy',
        meaningVi: 'Nước',
        isPrimary: true,
        baseRadicalId: 'rad-thuy-root',
      },
    ],
  },
  {
    id: 'k-ha',
    character: '河',
    hanViet: 'HÀ',
    meaningVi: 'Sông',
    mnemonic: 'Dòng nước (氵) chảy có thể (可) đi thuyền → Hà.',
    similarKanjis: [],
    lessonIds: ['lesson-n5-02'],
    radicals: [
      {
        radicalId: 'rad-thuy-root',
        symbol: '水',
        nameVi: 'Thủy',
        meaningVi: 'Nước',
        isPrimary: true,
        baseRadicalId: 'rad-thuy-root',
      },
    ],
  },
  {
    id: 'k-sanh',
    character: '生',
    hanViet: 'SINH',
    meaningVi: 'Sinh sống, sinh ra',
    mnemonic: 'Cây non mọc lên từ mặt đất → Sinh.',
    similarKanjis: [],
    lessonIds: ['lesson-n5-03'],
    radicals: [
      {
        radicalId: 'rad-sanh',
        symbol: '生',
        nameVi: 'Sinh',
        meaningVi: 'Sinh sống',
        isPrimary: true,
        baseRadicalId: 'rad-sanh',
      },
    ],
  },
]

const SAMPLE_RADICALS: QuizRadicalCatalogItem[] = [
  {
    id: 'rad-vu',
    symbol: '雨',
    nameVi: 'Vũ',
    meaningVi: 'Mưa',
    baseRadicalId: 'rad-vu',
  },
  {
    id: 'rad-xa',
    symbol: '車',
    nameVi: 'Xa',
    meaningVi: 'Xe',
    baseRadicalId: 'rad-xa',
  },
  {
    id: 'rad-ngon',
    symbol: '言',
    nameVi: 'Ngôn',
    meaningVi: 'Lời nói',
    baseRadicalId: 'rad-ngon',
  },
  {
    id: 'rad-cham-thuy',
    symbol: '氵',
    nameVi: 'Thủy',
    meaningVi: 'Nước',
    baseRadicalId: 'rad-thuy-root',
  },
  {
    id: 'rad-thuy-root',
    symbol: '水',
    nameVi: 'Thủy',
    meaningVi: 'Nước',
    baseRadicalId: 'rad-thuy-root',
  },
  {
    id: 'rad-sanh',
    symbol: '生',
    nameVi: 'Sinh',
    meaningVi: 'Sinh sống',
    baseRadicalId: 'rad-sanh',
  },
]

const SAMPLE_COMPOUNDS: QuizCompoundInput[] = [
  {
    id: 'c-1',
    word: '電車',
    hanViet: 'Điện xa',
    meaningVi: 'Tàu điện',
    note: 'Xe chạy bằng điện',
    kanjiLinks: [
      { position: 0, kanji: SAMPLE_KANJIS[0] },
      { position: 1, kanji: SAMPLE_KANJIS[1] },
    ],
  },
  {
    id: 'c-2',
    word: '電話',
    hanViet: 'Điện thoại',
    meaningVi: 'Điện thoại',
    note: 'Lời nói truyền qua đường điện',
    kanjiLinks: [
      { position: 0, kanji: SAMPLE_KANJIS[0] },
      { position: 1, kanji: SAMPLE_KANJIS[2] },
    ],
  },
  {
    id: 'c-3',
    word: '自動車',
    hanViet: 'Tự động xa',
    meaningVi: 'Xe ô tô',
    note: 'Xe tự chuyển động',
    kanjiLinks: [{ position: 2, kanji: SAMPLE_KANJIS[1] }],
  },
  {
    id: 'c-4',
    word: '会話',
    hanViet: 'Hội thoại',
    meaningVi: 'Cuộc trò chuyện',
    note: 'Gặp gỡ và nói chuyện cùng nhau',
    kanjiLinks: [{ position: 1, kanji: SAMPLE_KANJIS[2] }],
  },
  {
    id: 'c-5',
    word: '海外',
    hanViet: 'Hải ngoại',
    meaningVi: 'Nước ngoài',
    note: null,
    kanjiLinks: [{ position: 0, kanji: SAMPLE_KANJIS[3] }],
  },
]

describe('getQuizEligibility', () => {
  it('requires >= 4 kanjis and >= 4 compounds in normal scope and checks advanced type requirements', () => {
    const underLimit = getQuizEligibility({
      scopeKanjiCount: 3,
      scopeCompoundCount: 3,
      scopeFillBlankCompoundCount: 1,
      distinctBaseRadicalCount: 5,
    })
    assert.equal(underLimit.canGenerateKanjiTypes, false)
    assert.equal(underLimit.canGenerateCompoundType, false)
    assert.equal(underLimit.canGenerateFillBlankType, false)
    assert.equal(underLimit.canGenerateIdentifyRadicalType, false)
    assert.equal(underLimit.canGenerateMatchingType, false)
    assert.deepEqual(underLimit.availableTypes, [])

    const atLimit = getQuizEligibility({
      scopeKanjiCount: 4,
      scopeCompoundCount: 4,
      scopeFillBlankCompoundCount: 1,
      scopeIdentifyRadicalKanjiCount: 4,
      distinctBaseRadicalCount: 4,
    })
    assert.equal(atLimit.canGenerateKanjiTypes, true)
    assert.equal(atLimit.canGenerateCompoundType, true)
    assert.equal(atLimit.canGenerateFillBlankType, true)
    assert.equal(atLimit.canGenerateIdentifyRadicalType, true)
    assert.equal(atLimit.canGenerateMatchingType, true)
    assert.deepEqual(atLimit.availableTypes, [
      'KANJI_TO_HANVIET',
      'MEANING_TO_KANJI',
      'COMPOUND_TO_MEANING',
      'FILL_BLANK_COMPOUND',
      'IDENTIFY_RADICAL',
      'MATCHING_PAIRS',
    ])

    const notEnoughBaseRadicals = getQuizEligibility({
      scopeKanjiCount: 4,
      scopeCompoundCount: 4,
      scopeFillBlankCompoundCount: 0,
      distinctBaseRadicalCount: 3,
    })
    assert.equal(notEnoughBaseRadicals.canGenerateIdentifyRadicalType, false)
    assert.equal(notEnoughBaseRadicals.canGenerateFillBlankType, false)
    assert.equal(notEnoughBaseRadicals.canGenerateMatchingType, true)
  })

  it('allows mistake drill when >= 1 item is selected and total DB has >= 4 distractors', () => {
    const eligibleKanjiOnly = getQuizEligibility({
      scopeKanjiCount: 1,
      scopeCompoundCount: 0,
      totalKanjiCount: 4,
      totalCompoundCount: 4,
      scopeFillBlankCompoundCount: 0,
      scopeIdentifyRadicalKanjiCount: 1,
      distinctBaseRadicalCount: 4,
      isMistakeDrill: true,
    })
    assert.equal(eligibleKanjiOnly.canGenerateKanjiTypes, true)
    assert.equal(eligibleKanjiOnly.canGenerateIdentifyRadicalType, true)
    assert.equal(eligibleKanjiOnly.canGenerateCompoundType, false)
    assert.equal(eligibleKanjiOnly.canGenerateFillBlankType, false)
    assert.equal(eligibleKanjiOnly.canGenerateMatchingType, false)

    const eligibleCompoundOnly = getQuizEligibility({
      scopeKanjiCount: 0,
      scopeCompoundCount: 1,
      totalKanjiCount: 4,
      totalCompoundCount: 4,
      scopeFillBlankCompoundCount: 1,
      distinctBaseRadicalCount: 4,
      isMistakeDrill: true,
    })
    assert.equal(eligibleCompoundOnly.canGenerateCompoundType, true)
    assert.equal(eligibleCompoundOnly.canGenerateFillBlankType, true)
    assert.equal(eligibleCompoundOnly.canGenerateMatchingType, false)

    const notEnoughDb = getQuizEligibility({
      scopeKanjiCount: 1,
      scopeCompoundCount: 1,
      totalKanjiCount: 3,
      totalCompoundCount: 3,
      scopeFillBlankCompoundCount: 1,
      distinctBaseRadicalCount: 3,
      isMistakeDrill: true,
    })
    assert.equal(notEnoughDb.canGenerateKanjiTypes, false)
    assert.equal(notEnoughDb.canGenerateCompoundType, false)
    assert.equal(notEnoughDb.canGenerateFillBlankType, false)
    assert.equal(notEnoughDb.canGenerateIdentifyRadicalType, false)
  })

  it('computes eligibility input accurately via buildQuizEligibilityInput', () => {
    const input = buildQuizEligibilityInput({
      scopeKanjis: SAMPLE_KANJIS,
      scopeCompounds: SAMPLE_COMPOUNDS,
      allKanjis: SAMPLE_KANJIS,
      allCompounds: SAMPLE_COMPOUNDS,
      allRadicals: SAMPLE_RADICALS,
    })
    assert.equal(input.scopeKanjiCount, 6)
    assert.equal(input.scopeCompoundCount, 5)
    assert.equal(input.scopeFillBlankCompoundCount, 5)
    assert.equal(input.scopeIdentifyRadicalKanjiCount, 6)
    // 6 entries in SAMPLE_RADICALS collapse to 5 distinct baseRadicalIds (氵 & 水 share rad-thuy-root)
    assert.equal(input.distinctBaseRadicalCount, 5)
  })
})

describe('Question generators', () => {
  it('builds KANJI_TO_HANVIET with 4 options, 1 correct, masked hint, and rich rationales', () => {
    const q = buildKanjiToHanVietQuestion(SAMPLE_KANJIS[0], SAMPLE_KANJIS, makeSeededRng(1))
    assert.ok(q)
    assert.equal(q.source, 'DB_GENERATED')
    assert.equal(q.questionType, 'KANJI_TO_HANVIET')
    assert.equal(q.targetKanjiId, 'k-den')
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1)

    assert.ok(q.hint && q.hint.length > 0)
    assert.equal(
      q.hint.toLowerCase().includes('điện'),
      false,
      'Hint must not reveal target hanViet'
    )

    for (const opt of q.options) {
      assert.ok(opt.label.length > 0)
      assert.ok(opt.rationale.length > 0)
      if (opt.isCorrect) {
        assert.match(opt.rationale, /ĐIỆN/)
      } else {
        assert.match(opt.rationale, /chữ「/)
      }
    }
  })

  it('builds MEANING_TO_KANJI prioritizing unimported similarKanjis first', () => {
    const q = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[0], // similarKanjis: ["雷", "雪", "雲"] (none in DB)
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(2)
    )
    assert.ok(q)
    assert.equal(q.questionType, 'MEANING_TO_KANJI')
    assert.equal(q.targetKanjiId, 'k-den')
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1)

    const optionLabels = new Set(q.options.map((o) => o.label))
    assert.deepEqual(optionLabels, new Set(['電', '雷', '雪', '雲']))

    for (const opt of q.options) {
      assert.ok(opt.rationale.length > 0)
      if (!opt.isCorrect) {
        assert.match(opt.rationale, /chưa có trong kho dữ liệu/)
      }
    }
  })

  it('builds MEANING_TO_KANJI falling back through same radical (with variants), same lesson, then any DB kanji', () => {
    // Target is 海 (氵 -> baseRadicalId "rad-thuy-root", lesson "lesson-n5-01", similarKanjis: [])
    // Expected 3 distractors from 4 other DB kanjis:
    // Priority 2 (same baseRadicalId): 河 (水 -> "rad-thuy-root")
    // Priority 3 (same lesson "lesson-n5-01"): 電, 車, 話 (picks 2 of them)
    // Should NOT pick 生 (lesson-n5-03, different radical) when 3 exist in priorities 2 & 3!
    const q = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[3], // 海
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(3)
    )
    assert.ok(q)
    const distractorLabels = q.options.filter((o) => !o.isCorrect).map((o) => o.label)

    assert.equal(distractorLabels.length, 3)
    assert.ok(
      distractorLabels.includes('河'),
      'Must prioritize same base radical group including variant'
    )
    assert.equal(
      distractorLabels.includes('生'),
      false,
      'Must prefer same-lesson kanjis before unrelated fallback'
    )

    // Also verify hint on 車 does not leak the character 車
    const carQ = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[1],
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(4)
    )
    assert.ok(carQ?.hint)
    assert.equal(carQ.hint.includes('車'), false)
  })

  it('builds COMPOUND_TO_MEANING with 4 options, hanViet hint, and compound rationales', () => {
    const q = buildCompoundToMeaningQuestion(
      SAMPLE_COMPOUNDS[0],
      SAMPLE_COMPOUNDS,
      makeSeededRng(5)
    )
    assert.ok(q)
    assert.equal(q.questionType, 'COMPOUND_TO_MEANING')
    assert.equal(q.targetCompoundId, 'c-1')
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1)
    assert.ok(q.hint?.includes('Điện xa'))

    for (const opt of q.options) {
      assert.ok(opt.rationale.length > 0)
      if (opt.isCorrect) {
        assert.match(opt.rationale, /電車/)
        assert.match(opt.rationale, /Xe chạy bằng điện/)
      } else {
        assert.match(opt.rationale, /từ ghép「/)
      }
    }
  })

  it('builds FILL_BLANK_COMPOUND masking only DB-linked kanji positions with masked hint and compound mistake target', () => {
    const kanjiByChar = new Map(SAMPLE_KANJIS.map((k) => [k.character, k]))

    // 海外 only has position 0 (海) linked in DB; 外 is not in DB so must never be masked
    const overseasQ = buildFillBlankCompoundQuestion(
      SAMPLE_COMPOUNDS[4],
      SAMPLE_KANJIS,
      kanjiByChar,
      makeSeededRng(11)
    )
    assert.ok(overseasQ)
    assert.equal(overseasQ.questionType, 'FILL_BLANK_COMPOUND')
    assert.equal(overseasQ.targetCompoundId, 'c-5')
    assert.equal(overseasQ.targetKanjiId, undefined)
    assert.ok(overseasQ.prompt.includes('[ ? ] 外'))
    assert.ok(overseasQ.prompt.includes('Nước ngoài'))
    assert.equal(overseasQ.options.length, 4)
    assert.equal(overseasQ.options.filter((o) => o.isCorrect).length, 1)
    assert.equal(overseasQ.options.find((o) => o.isCorrect)?.label, '海')
    assert.equal(new Set(overseasQ.options.map((o) => o.label)).size, 4)
    assert.equal(overseasQ.hint?.includes('海'), false)
    assert.ok(overseasQ.hint?.includes('[ ? ] ngoại'))

    // 電車: test unimported look-alike rationale when 電 is masked
    const trainQ = buildFillBlankCompoundQuestion(
      {
        ...SAMPLE_COMPOUNDS[0],
        kanjiLinks: [{ position: 0, kanji: SAMPLE_KANJIS[0] }],
      },
      SAMPLE_KANJIS,
      kanjiByChar,
      makeSeededRng(12)
    )
    assert.ok(trainQ)
    assert.ok(trainQ.prompt.includes('[ ? ] 車'))
    assert.equal(trainQ.hint?.includes('電'), false)
    assert.ok(trainQ.hint?.includes('[ ? ] xa'))
    const correctOpt = trainQ.options.find((o) => o.isCorrect)
    assert.ok(correctOpt?.rationale.includes('電車'))
    assert.ok(correctOpt?.rationale.includes('Xe chạy bằng điện'))
    assert.ok(
      trainQ.options.some((o) => !o.isCorrect && o.rationale.includes('chưa có trong kho dữ liệu'))
    )

    // Compound without any linked kanji returns null
    const unlinkedQ = buildFillBlankCompoundQuestion(
      { id: 'c-none', word: '日本', hanViet: 'Nhật bản', meaningVi: 'Nhật Bản', note: null },
      SAMPLE_KANJIS,
      kanjiByChar
    )
    assert.equal(unlinkedQ, null)
  })

  it('builds IDENTIFY_RADICAL with 4 distinct baseRadicalIds (never placing variant and base together)', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const q = buildIdentifyRadicalQuestion(
        SAMPLE_KANJIS[0], // 電 (primary Vũ/雨)
        SAMPLE_RADICALS,
        makeSeededRng(seed)
      )
      assert.ok(q)
      assert.equal(q.questionType, 'IDENTIFY_RADICAL')
      assert.equal(q.targetKanjiId, 'k-den')
      assert.equal(q.options.length, 4)
      assert.equal(q.options.filter((o) => o.isCorrect).length, 1)
      assert.ok(q.hint?.includes('ĐIỆN'))
      assert.ok(q.hint?.includes('Điện, tia chớp'))

      const labels = q.options.map((o) => o.label)
      const hasChamThuy = labels.some((l) => l.startsWith('氵'))
      const hasThuyRoot = labels.some((l) => l.startsWith('水'))
      assert.equal(
        hasChamThuy && hasThuyRoot,
        false,
        'Variant 氵 and base radical 水 must never appear together'
      )
    }

    // Target with 氵 must also not include 水 as a distractor
    const haiQ = buildIdentifyRadicalQuestion(
      SAMPLE_KANJIS[3], // 海 (primary 氵, base rad-thuy-root)
      SAMPLE_RADICALS,
      makeSeededRng(20)
    )
    assert.ok(haiQ)
    assert.equal(
      haiQ.options.some((o) => !o.isCorrect && o.label.startsWith('水')),
      false
    )

    // Returns null if < 4 distinct base radicals
    const tooFewRadicals = buildIdentifyRadicalQuestion(
      SAMPLE_KANJIS[0],
      SAMPLE_RADICALS.slice(0, 3)
    )
    assert.equal(tooFewRadicals, null)
  })

  it('builds MATCHING_PAIRS for 4 kanjis or 4 compounds with independently shuffled right choices', () => {
    const kanjiMatch = buildMatchingPairsQuestion(
      { kind: 'KANJI', kanjis: SAMPLE_KANJIS },
      makeSeededRng(31)
    )
    assert.ok(kanjiMatch)
    assert.equal(kanjiMatch.questionType, 'MATCHING_PAIRS')
    assert.equal(kanjiMatch.matchingPairs?.length, 4)
    assert.equal(kanjiMatch.matchingRightChoices?.length, 4)
    assert.equal(new Set(kanjiMatch.matchingPairs.map((p) => p.pairId)).size, 4)
    assert.deepEqual(
      new Set(kanjiMatch.matchingPairs.map((p) => p.pairId)),
      new Set(kanjiMatch.matchingRightChoices.map((c) => c.pairId))
    )
    assert.equal(
      kanjiMatch.matchingRightChoices.every(
        (c, idx) => c.pairId === kanjiMatch.matchingPairs?.[idx]?.pairId
      ),
      false,
      'Right column order should differ from left column order'
    )
    for (const pair of kanjiMatch.matchingPairs) {
      assert.equal(pair.itemType, 'KANJI')
      assert.ok(pair.targetKanjiId)
      assert.ok(pair.rationale.length > 0)
    }

    const compoundMatch = buildMatchingPairsQuestion(
      { kind: 'COMPOUND', compounds: SAMPLE_COMPOUNDS },
      makeSeededRng(32)
    )
    assert.ok(compoundMatch)
    assert.equal(compoundMatch.matchingPairs?.length, 4)
    for (const pair of compoundMatch.matchingPairs) {
      assert.equal(pair.itemType, 'COMPOUND')
      assert.ok(pair.targetCompoundId)
    }

    assert.equal(
      buildMatchingPairsQuestion({
        kind: 'KANJI',
        kanjis: SAMPLE_KANJIS.slice(0, 3),
      }),
      null
    )
  })

  it('generates balanced questions across all 6 enabled types without Japanese kana', () => {
    const questions = generateDbQuizQuestions({
      targetKanjis: SAMPLE_KANJIS,
      targetCompounds: SAMPLE_COMPOUNDS,
      allRadicals: SAMPLE_RADICALS,
      enabledTypes: [
        'KANJI_TO_HANVIET',
        'MEANING_TO_KANJI',
        'COMPOUND_TO_MEANING',
        'FILL_BLANK_COMPOUND',
        'IDENTIFY_RADICAL',
        'MATCHING_PAIRS',
      ],
      count: 18,
      idPrefix: 'b0-',
      rng: makeSeededRng(99),
    })

    assert.equal(questions.length, 18)
    const generatedTypes = new Set(questions.map((q) => q.questionType))
    assert.deepEqual(
      generatedTypes,
      new Set([
        'KANJI_TO_HANVIET',
        'MEANING_TO_KANJI',
        'COMPOUND_TO_MEANING',
        'FILL_BLANK_COMPOUND',
        'IDENTIFY_RADICAL',
        'MATCHING_PAIRS',
      ])
    )
    assert.equal(new Set(questions.map((q) => q.id)).size, 18)

    const kanaRegex = /[\u3040-\u309F\u30A0-\u30FF]/
    for (const q of questions) {
      assert.equal(kanaRegex.test(q.prompt), false)
      assert.equal(kanaRegex.test(q.hint ?? ''), false)
      assert.equal(q.options.length, 4)
      for (const opt of q.options) {
        assert.equal(kanaRegex.test(opt.label), false)
        assert.equal(kanaRegex.test(opt.rationale), false)
      }
      for (const pair of q.matchingPairs ?? []) {
        assert.equal(kanaRegex.test(pair.leftLabel), false)
        assert.equal(kanaRegex.test(pair.rightLabel), false)
        assert.equal(kanaRegex.test(pair.rationale), false)
      }
    }
  })
})

describe('adaptGeminiQuizSet', () => {
  const sampleSet: GeminiQuizSetInput = {
    id: 'qs-1',
    title: 'Bộ đề N5-01',
    questions: [
      {
        id: 'qq-2',
        orderIndex: 2,
        prompt: 'Từ ghép 海外 có nghĩa là gì?',
        hint: 'Hải ngoại',
        options: [
          { label: 'Nước ngoài', isCorrect: true, rationale: 'Đúng!' },
          { label: 'Biển cả', isCorrect: false, rationale: 'Sai.' },
          { label: 'Trong nước', isCorrect: false, rationale: 'Sai.' },
          { label: 'Bờ biển', isCorrect: false, rationale: 'Sai.' },
        ],
        targetKanjiChar: null,
        targetCompoundWord: '海外',
        targetKanjiId: null,
        targetCompoundId: null,
      },
      {
        id: 'qq-1',
        orderIndex: 1,
        prompt: 'Chữ 電 thuộc bộ thủ chính nào?',
        hint: null,
        options: [
          { label: 'Vũ (雨)', isCorrect: true, rationale: 'Đúng!' },
          { label: 'Thủy (水)', isCorrect: false, rationale: 'Sai.' },
          { label: 'Hỏa (火)', isCorrect: false, rationale: 'Sai.' },
          { label: 'Mộc (木)', isCorrect: false, rationale: 'Sai.' },
        ],
        targetKanjiChar: '電',
        targetCompoundWord: null,
        targetKanjiId: 'k-den',
        targetCompoundId: null,
      },
    ],
  }

  it('maps questions in orderIndex order and marks unlinked items', () => {
    const adapted = adaptGeminiQuizSet(sampleSet, { shuffleQuestions: false })
    assert.equal(adapted.length, 2)
    assert.equal(adapted[0].id, 'qq-1')
    assert.equal(adapted[0].source, 'GEMINI_IMPORTED')
    assert.equal(adapted[0].targetKanjiId, 'k-den')
    assert.equal(adapted[0].unlinkedLabel, undefined)

    assert.equal(adapted[1].id, 'qq-2')
    assert.equal(adapted[1].targetCompoundId, undefined)
    assert.ok(adapted[1].unlinkedLabel?.includes('海外'))
  })

  it('supports shuffling questions when requested', () => {
    const adapted = adaptGeminiQuizSet(sampleSet, {
      shuffleQuestions: true,
      rng: makeSeededRng(7),
    })
    assert.equal(adapted.length, 2)
    assert.deepEqual(new Set(adapted.map((q) => q.id)), new Set(['qq-1', 'qq-2']))
  })
})
