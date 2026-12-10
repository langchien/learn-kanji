import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type {
  GeminiQuizSetInput,
  QuizCompoundInput,
  QuizKanjiInput,
} from "./types"

const generatorModuleUrl = new URL("./generator.ts", import.meta.url).href
const {
  adaptGeminiQuizSet,
  buildCompoundToMeaningQuestion,
  buildKanjiToHanVietQuestion,
  buildMeaningToKanjiQuestion,
  generateDbQuizQuestions,
  getQuizEligibility,
} = (await import(generatorModuleUrl)) as typeof import("./generator")

function makeSeededRng(seed = 42): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

const SAMPLE_KANJIS: QuizKanjiInput[] = [
  {
    id: "k-den",
    character: "電",
    hanViet: "ĐIỆN",
    meaningVi: "Điện, tia chớp",
    mnemonic:
      "Mưa (雨) rơi xuống cánh đồng (田) kéo theo tia chớp lóe đuôi dài bên dưới → Điện.",
    similarKanjis: ["雷", "雪", "雲"],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-vu",
        symbol: "雨",
        nameVi: "Vũ",
        meaningVi: "Mưa",
        isPrimary: true,
        baseRadicalId: "rad-vu",
      },
    ],
  },
  {
    id: "k-xa",
    character: "車",
    hanViet: "XA",
    meaningVi: "Xe cộ",
    mnemonic: "Hình ảnh chiếc xe nhìn từ trên xuống → Xa.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-xa",
        symbol: "車",
        nameVi: "Xa",
        meaningVi: "Xe",
        isPrimary: true,
        baseRadicalId: "rad-xa",
      },
    ],
  },
  {
    id: "k-thoai",
    character: "話",
    hanViet: "THOẠI",
    meaningVi: "Nói chuyện",
    mnemonic: "Dùng lời nói (言) và cái lưỡi (舌) để trò chuyện → Thoại.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-ngon",
        symbol: "言",
        nameVi: "Ngôn",
        meaningVi: "Lời nói",
        isPrimary: true,
        baseRadicalId: "rad-ngon",
      },
    ],
  },
  {
    id: "k-hai",
    character: "海",
    hanViet: "HẢI",
    meaningVi: "Biển",
    mnemonic: "Nơi nước (氵) lúc nào cũng (毎) dâng đầy → Biển.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-cham-thuy",
        symbol: "氵",
        nameVi: "Thủy",
        meaningVi: "Nước",
        isPrimary: true,
        baseRadicalId: "rad-thuy-root",
      },
    ],
  },
  {
    id: "k-ha",
    character: "河",
    hanViet: "HÀ",
    meaningVi: "Sông",
    mnemonic: "Dòng nước (氵) chảy có thể (可) đi thuyền → Hà.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-02"],
    radicals: [
      {
        radicalId: "rad-thuy-root",
        symbol: "水",
        nameVi: "Thủy",
        meaningVi: "Nước",
        isPrimary: true,
        baseRadicalId: "rad-thuy-root",
      },
    ],
  },
  {
    id: "k-sanh",
    character: "生",
    hanViet: "SINH",
    meaningVi: "Sinh sống, sinh ra",
    mnemonic: "Cây non mọc lên từ mặt đất → Sinh.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-03"],
    radicals: [
      {
        radicalId: "rad-sanh",
        symbol: "生",
        nameVi: "Sinh",
        meaningVi: "Sinh sống",
        isPrimary: true,
        baseRadicalId: "rad-sanh",
      },
    ],
  },
]

const SAMPLE_COMPOUNDS: QuizCompoundInput[] = [
  {
    id: "c-1",
    word: "電車",
    hanViet: "Điện xa",
    meaningVi: "Tàu điện",
    note: "Xe chạy bằng điện",
  },
  {
    id: "c-2",
    word: "電話",
    hanViet: "Điện thoại",
    meaningVi: "Điện thoại",
    note: "Lời nói truyền qua đường điện",
  },
  {
    id: "c-3",
    word: "自動車",
    hanViet: "Tự động xa",
    meaningVi: "Xe ô tô",
    note: "Xe tự chuyển động",
  },
  {
    id: "c-4",
    word: "会話",
    hanViet: "Hội thoại",
    meaningVi: "Cuộc trò chuyện",
    note: "Gặp gỡ và nói chuyện cùng nhau",
  },
  {
    id: "c-5",
    word: "海外",
    hanViet: "Hải ngoại",
    meaningVi: "Nước ngoài",
    note: null,
  },
]

describe("getQuizEligibility", () => {
  it("requires >= 4 kanjis and >= 4 compounds in normal scope", () => {
    const underLimit = getQuizEligibility({
      scopeKanjiCount: 3,
      scopeCompoundCount: 3,
    })
    assert.equal(underLimit.canGenerateKanjiTypes, false)
    assert.equal(underLimit.canGenerateCompoundType, false)
    assert.deepEqual(underLimit.availableTypes, [])

    const atLimit = getQuizEligibility({
      scopeKanjiCount: 4,
      scopeCompoundCount: 4,
    })
    assert.equal(atLimit.canGenerateKanjiTypes, true)
    assert.equal(atLimit.canGenerateCompoundType, true)
    assert.deepEqual(atLimit.availableTypes, [
      "KANJI_TO_HANVIET",
      "MEANING_TO_KANJI",
      "COMPOUND_TO_MEANING",
    ])
  })

  it("allows mistake drill when >= 1 item is selected and total DB has >= 4 distractors", () => {
    const eligible = getQuizEligibility({
      scopeKanjiCount: 1,
      scopeCompoundCount: 1,
      totalKanjiCount: 4,
      totalCompoundCount: 4,
      isMistakeDrill: true,
    })
    assert.equal(eligible.canGenerateKanjiTypes, true)
    assert.equal(eligible.canGenerateCompoundType, true)

    const notEnoughDb = getQuizEligibility({
      scopeKanjiCount: 1,
      scopeCompoundCount: 1,
      totalKanjiCount: 3,
      totalCompoundCount: 3,
      isMistakeDrill: true,
    })
    assert.equal(notEnoughDb.canGenerateKanjiTypes, false)
    assert.equal(notEnoughDb.canGenerateCompoundType, false)
  })
})

describe("Question generators", () => {
  it("builds KANJI_TO_HANVIET with 4 options, 1 correct, masked hint, and rich rationales", () => {
    const q = buildKanjiToHanVietQuestion(
      SAMPLE_KANJIS[0],
      SAMPLE_KANJIS,
      makeSeededRng(1)
    )
    assert.ok(q)
    assert.equal(q.source, "DB_GENERATED")
    assert.equal(q.questionType, "KANJI_TO_HANVIET")
    assert.equal(q.targetKanjiId, "k-den")
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1)

    assert.ok(q.hint && q.hint.length > 0)
    assert.equal(
      q.hint.toLowerCase().includes("điện"),
      false,
      "Hint must not reveal target hanViet"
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

  it("builds MEANING_TO_KANJI prioritizing unimported similarKanjis first", () => {
    const q = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[0], // similarKanjis: ["雷", "雪", "雲"] (none in DB)
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(2)
    )
    assert.ok(q)
    assert.equal(q.questionType, "MEANING_TO_KANJI")
    assert.equal(q.targetKanjiId, "k-den")
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1)

    const optionLabels = new Set(q.options.map((o) => o.label))
    assert.deepEqual(optionLabels, new Set(["電", "雷", "雪", "雲"]))

    for (const opt of q.options) {
      assert.ok(opt.rationale.length > 0)
      if (!opt.isCorrect) {
        assert.match(opt.rationale, /chưa có trong kho dữ liệu/)
      }
    }
  })

  it("builds MEANING_TO_KANJI falling back through same radical (with variants), same lesson, then any DB kanji", () => {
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
    const distractorLabels = q.options
      .filter((o) => !o.isCorrect)
      .map((o) => o.label)

    assert.equal(distractorLabels.length, 3)
    assert.ok(
      distractorLabels.includes("河"),
      "Must prioritize same base radical group including variant"
    )
    assert.equal(
      distractorLabels.includes("生"),
      false,
      "Must prefer same-lesson kanjis before unrelated fallback"
    )

    // Also verify hint on 車 does not leak the character 車
    const carQ = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[1],
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(4)
    )
    assert.ok(carQ?.hint)
    assert.equal(carQ.hint.includes("車"), false)
  })

  it("builds COMPOUND_TO_MEANING with 4 options, hanViet hint, and compound rationales", () => {
    const q = buildCompoundToMeaningQuestion(
      SAMPLE_COMPOUNDS[0],
      SAMPLE_COMPOUNDS,
      makeSeededRng(5)
    )
    assert.ok(q)
    assert.equal(q.questionType, "COMPOUND_TO_MEANING")
    assert.equal(q.targetCompoundId, "c-1")
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1)
    assert.ok(q.hint?.includes("Điện xa"))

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

  it("generates balanced questions across enabled types without Japanese kana", () => {
    const questions = generateDbQuizQuestions({
      targetKanjis: SAMPLE_KANJIS,
      targetCompounds: SAMPLE_COMPOUNDS,
      enabledTypes: [
        "KANJI_TO_HANVIET",
        "MEANING_TO_KANJI",
        "COMPOUND_TO_MEANING",
      ],
      count: 9,
      rng: makeSeededRng(99),
    })

    assert.equal(questions.length, 9)
    const kanaRegex = /[\u3040-\u309F\u30A0-\u30FF]/
    for (const q of questions) {
      assert.equal(kanaRegex.test(q.prompt), false)
      assert.equal(kanaRegex.test(q.hint ?? ""), false)
      assert.equal(q.options.length, 4)
      for (const opt of q.options) {
        assert.equal(kanaRegex.test(opt.label), false)
        assert.equal(kanaRegex.test(opt.rationale), false)
      }
    }
  })
})

describe("adaptGeminiQuizSet", () => {
  const sampleSet: GeminiQuizSetInput = {
    id: "qs-1",
    title: "Bộ đề N5-01",
    questions: [
      {
        id: "qq-2",
        orderIndex: 2,
        prompt: "Từ ghép 海外 có nghĩa là gì?",
        hint: "Hải ngoại",
        options: [
          { label: "Nước ngoài", isCorrect: true, rationale: "Đúng!" },
          { label: "Biển cả", isCorrect: false, rationale: "Sai." },
          { label: "Trong nước", isCorrect: false, rationale: "Sai." },
          { label: "Bờ biển", isCorrect: false, rationale: "Sai." },
        ],
        targetKanjiChar: null,
        targetCompoundWord: "海外",
        targetKanjiId: null,
        targetCompoundId: null,
      },
      {
        id: "qq-1",
        orderIndex: 1,
        prompt: "Chữ 電 thuộc bộ thủ chính nào?",
        hint: null,
        options: [
          { label: "Vũ (雨)", isCorrect: true, rationale: "Đúng!" },
          { label: "Thủy (水)", isCorrect: false, rationale: "Sai." },
          { label: "Hỏa (火)", isCorrect: false, rationale: "Sai." },
          { label: "Mộc (木)", isCorrect: false, rationale: "Sai." },
        ],
        targetKanjiChar: "電",
        targetCompoundWord: null,
        targetKanjiId: "k-den",
        targetCompoundId: null,
      },
    ],
  }

  it("maps questions in orderIndex order and marks unlinked items", () => {
    const adapted = adaptGeminiQuizSet(sampleSet, { shuffleQuestions: false })
    assert.equal(adapted.length, 2)
    assert.equal(adapted[0].id, "qq-1")
    assert.equal(adapted[0].source, "GEMINI_IMPORTED")
    assert.equal(adapted[0].targetKanjiId, "k-den")
    assert.equal(adapted[0].unlinkedLabel, undefined)

    assert.equal(adapted[1].id, "qq-2")
    assert.equal(adapted[1].targetCompoundId, undefined)
    assert.ok(adapted[1].unlinkedLabel?.includes("海外"))
  })

  it("supports shuffling questions when requested", () => {
    const adapted = adaptGeminiQuizSet(sampleSet, {
      shuffleQuestions: true,
      rng: makeSeededRng(7),
    })
    assert.equal(adapted.length, 2)
    assert.deepEqual(
      new Set(adapted.map((q) => q.id)),
      new Set(["qq-1", "qq-2"])
    )
  })
})
