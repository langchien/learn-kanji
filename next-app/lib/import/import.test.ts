import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const lessonOrderUrl = new URL("./lesson-order.ts", import.meta.url).href
const lessonSchemaUrl = new URL("./lesson-schema.ts", import.meta.url).href
const quizSchemaUrl = new URL("./quiz-set-schema.ts", import.meta.url).href
const promptsUrl = new URL("./prompts.ts", import.meta.url).href

const { computeLessonOrderIndex } = (await import(
  lessonOrderUrl
)) as typeof import("./lesson-order")
const { validateLessonImport } = (await import(
  lessonSchemaUrl
)) as typeof import("./lesson-schema")
const { validateQuizSetImport } = (await import(
  quizSchemaUrl
)) as typeof import("./quiz-set-schema")
const { LESSON_IMPORT_PROMPT, GEMINI_QUIZ_EXPORT_PROMPT } = (await import(
  promptsUrl
)) as typeof import("./prompts")

function makeBaseLesson(): {
  lesson: { code: string; title: string; jlpt_level: string | null }
  kanjis: Array<{
    character: string
    han_viet: string
    meaning_vi: string
    mnemonic: string
    radicals: Array<{
      symbol: string
      name_vi: string
      meaning_vi: string
      is_primary: boolean
      variant_of?: string | null
    }>
    topics: string[]
    similar_kanjis: string[]
    compounds: Array<{
      word: string
      han_viet: string
      meaning_vi: string
      note: string | null
    }>
  }>
} {
  return {
    lesson: {
      code: "N5-01",
      title: "Bài 1: Cơ bản",
      jlpt_level: "N5",
    },
    kanjis: [
      {
        character: "海",
        han_viet: "HẢI",
        meaning_vi: "Biển",
        mnemonic: "Nước (氵) mỗi ngày (毎) dâng đầy tạo nên biển.",
        radicals: [
          {
            symbol: "氵",
            name_vi: "Thủy",
            meaning_vi: "Nước",
            is_primary: true,
            variant_of: "水",
          },
          {
            symbol: "毎",
            name_vi: "Mỗi",
            meaning_vi: "Mỗi",
            is_primary: false,
          },
        ],
        topics: ["Thiên nhiên"],
        similar_kanjis: ["梅", "毎"],
        compounds: [
          {
            word: "海外",
            han_viet: "Hải ngoại",
            meaning_vi: "Nước ngoài",
            note: "Ngoài biển",
          },
        ],
      },
    ],
  }
}

function makeBaseQuizSet(): {
  title: string
  description: string | null
  lesson_code: string | null
  tags: string[]
  questions: Array<{
    prompt: string
    hint: string | null
    target_kanji: string | null
    target_compound: string | null
    options: Array<{ label: string; isCorrect: boolean; rationale: string }>
  }>
} {
  return {
    title: "Bộ đề N5-01",
    description: "Kiểm tra âm Hán Việt",
    lesson_code: "N5-01",
    tags: ["N5"],
    questions: [
      {
        prompt: "Từ ghép 電車 có nghĩa tiếng Việt là gì?",
        hint: "Điện + Xa",
        target_kanji: null,
        target_compound: "電車",
        options: [
          {
            label: "Tàu điện",
            isCorrect: true,
            rationale: "Đúng vì 電 là Điện, 車 là Xa (xe).",
          },
          {
            label: "Ô tô",
            isCorrect: false,
            rationale: "Sai vì ô tô là 自動車.",
          },
          {
            label: "Điện thoại",
            isCorrect: false,
            rationale: "Sai vì điện thoại là 電話.",
          },
          {
            label: "Đèn đường",
            isCorrect: false,
            rationale: "Sai vì 車 mang nghĩa xe cộ.",
          },
        ],
      },
    ],
  }
}

describe("computeLessonOrderIndex", () => {
  it("computes rank * 10000 + last digit group per spec", () => {
    assert.equal(computeLessonOrderIndex("N5-02", "N5"), 2)
    assert.equal(computeLessonOrderIndex("N5-10", "N5"), 10)
    assert.equal(computeLessonOrderIndex("N4-01", "N4"), 10001)
    assert.equal(computeLessonOrderIndex("N3-05", "N3"), 20005)
    assert.equal(computeLessonOrderIndex("N2-12", "N2"), 30012)
    assert.equal(computeLessonOrderIndex("N1-03", "N1"), 40003)
  })

  it("handles missing or non-JLPT levels and codes without digits", () => {
    assert.equal(computeLessonOrderIndex("EXTRA-07", null), 90007)
    assert.equal(computeLessonOrderIndex("EXTRA-07", undefined), 90007)
    assert.equal(computeLessonOrderIndex("INTRO", "N5"), 9999)
    assert.equal(computeLessonOrderIndex("INTRO", null), 99999)
  })
})

describe("validateLessonImport", () => {
  it("validates docs/03-import-contract.json cleanly with zero errors or warnings", async () => {
    const thisDir = path.dirname(fileURLToPath(import.meta.url))
    const contractPath = path.resolve(
      thisDir,
      "..",
      "..",
      "..",
      "docs",
      "03-import-contract.json"
    )
    const raw = await readFile(contractPath, "utf8")
    const result = validateLessonImport(raw)

    assert.equal(result.ok, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
    assert.equal(result.data?.lesson.code, "N5-01")
    assert.equal(result.data?.kanjis.length, 4)
  })

  it("auto-fixes yellow warnings (trim, uppercase han_viet, dedup topics & similar_kanjis, dedup kanjis)", () => {
    const payload = makeBaseLesson()
    payload.lesson.code = " N5-01 "
    payload.kanjis[0].han_viet = " hải "
    payload.kanjis[0].topics = [" Thiên nhiên ", "Thiên nhiên", "Đời sống"]
    payload.kanjis[0].similar_kanjis = ["海", "梅", " 梅 ", "毎"]
    payload.kanjis.push({
      ...structuredClone(payload.kanjis[0]),
      character: "海",
      han_viet: "hải lần 2",
    })

    const result = validateLessonImport(payload)
    assert.equal(result.ok, true)
    assert.equal(result.errors.length, 0)
    assert.ok(result.warnings.length >= 5)

    assert.equal(result.data?.lesson.code, "N5-01")
    assert.equal(result.data?.kanjis.length, 1)
    assert.equal(result.data?.kanjis[0].han_viet, "HẢI")
    assert.deepEqual(result.data?.kanjis[0].topics, [
      "Thiên nhiên",
      "Đời sống",
    ])
    assert.deepEqual(result.data?.kanjis[0].similar_kanjis, ["梅", "毎"])
  })

  it("blocks invalid JSON and Zod schema failures", () => {
    const badJson = validateLessonImport("{ invalid json")
    assert.equal(badJson.ok, false)
    assert.equal(badJson.errors[0].path, "json")

    const missingKanjis = validateLessonImport({
      lesson: { code: "N5-01", title: "Test" },
      kanjis: [],
    })
    assert.equal(missingKanjis.ok, false)
    assert.ok(missingKanjis.errors.some((e) => e.path === "kanjis"))
  })

  it("blocks invalid character, wrong primary radical count, orphan compound, and self variant_of with exact paths", () => {
    const payload = makeBaseLesson()
    payload.kanjis.push({
      character: "電車",
      han_viet: "ĐIỆN XA",
      meaning_vi: "Tàu điện",
      mnemonic: "Test",
      radicals: [
        {
          symbol: "雨",
          name_vi: "Vũ",
          meaning_vi: "Mưa",
          is_primary: false,
          variant_of: "雨",
        },
        {
          symbol: "田",
          name_vi: "Điền",
          meaning_vi: "Ruộng",
          is_primary: false,
        },
      ],
      topics: [],
      similar_kanjis: [],
      compounds: [
        {
          word: "電話",
          han_viet: "Điện thoại",
          meaning_vi: "Điện thoại",
          note: null,
        },
      ],
    })

    const result = validateLessonImport(payload)
    assert.equal(result.ok, false)
    assert.ok(
      result.errors.some((e) => e.path === "kanjis[1].character"),
      "Expected kanjis[1].character error"
    )
    assert.ok(
      result.errors.some((e) => e.path === "kanjis[1].radicals[0].is_primary"),
      "Expected kanjis[1].radicals[0].is_primary error"
    )
    assert.ok(
      result.errors.some((e) => e.path === "kanjis[1].radicals[0].variant_of"),
      "Expected kanjis[1].radicals[0].variant_of error"
    )
    assert.ok(
      result.errors.some((e) => e.path === "kanjis[1].compounds[0].word"),
      "Expected kanjis[1].compounds[0].word error"
    )

    // Also verify multiple primary radicals error
    const multiPrimary = makeBaseLesson()
    multiPrimary.kanjis[0].radicals[1].is_primary = true
    const multiRes = validateLessonImport(multiPrimary)
    assert.equal(multiRes.ok, false)
    assert.ok(
      multiRes.errors.some((e) => e.path === "kanjis[0].radicals[1].is_primary")
    )

    // Verify surrogate-pair CJK character is accepted as 1 Han char
    const surrogatePayload = makeBaseLesson()
    surrogatePayload.kanjis[0].character = "𠮷"
    surrogatePayload.kanjis[0].compounds = []
    const surrogateRes = validateLessonImport(surrogatePayload)
    assert.equal(surrogateRes.ok, true)
  })
})

describe("validateQuizSetImport", () => {
  it("accepts a valid 4-option quiz set without errors or warnings", () => {
    const result = validateQuizSetImport(makeBaseQuizSet())
    assert.equal(result.ok, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
  })

  it("blocks missing title, non-4 options, wrong isCorrect count, empty rationale, and invalid target_kanji", () => {
    const bad = makeBaseQuizSet()
    bad.title = "   "
    bad.questions[0].target_kanji = "電車"
    bad.questions[0].options[1].isCorrect = true
    bad.questions[0].options[2].rationale = ""

    const res = validateQuizSetImport(bad)
    assert.equal(res.ok, false)
    assert.ok(res.errors.some((e) => e.path === "title"))
    assert.ok(res.errors.some((e) => e.path === "questions[0].target_kanji"))
    assert.ok(
      res.errors.some((e) => e.path === "questions[0].options[1].isCorrect")
    )
    assert.ok(
      res.errors.some((e) => e.path === "questions[0].options[2].rationale")
    )

    const wrongLen = makeBaseQuizSet()
    wrongLen.questions[0].options.pop()
    const lenRes = validateQuizSetImport(wrongLen)
    assert.equal(lenRes.ok, false)
    assert.ok(lenRes.errors.some((e) => e.path === "questions[0].options"))
  })

  it("emits yellow warnings for Hiragana/Katakana, missing hint, and dual targets without blocking", () => {
    const warnPayload = makeBaseQuizSet()
    warnPayload.questions[0].prompt = "Chữ 電 (でんしゃ) nghĩa là gì?"
    warnPayload.questions[0].hint = null
    warnPayload.questions[0].target_kanji = "電"
    warnPayload.questions[0].target_compound = "電車"
    warnPayload.questions[0].options[0].label = "デンシャ"

    const res = validateQuizSetImport(warnPayload)
    assert.equal(res.ok, true)
    assert.equal(res.errors.length, 0)
    assert.ok(res.warnings.some((w) => w.path === "questions[0].prompt"))
    assert.ok(res.warnings.some((w) => w.path === "questions[0].hint"))
    assert.ok(
      res.warnings.some((w) => w.path === "questions[0].target_compound")
    )
    assert.ok(
      res.warnings.some((w) => w.path === "questions[0].options[0].label")
    )
  })
})

describe("AI prompt templates", () => {
  it("contains zero Hiragana or Katakana characters", () => {
    const kanaRe = /[\u3040-\u309f\u30a0-\u30ff]/
    assert.equal(kanaRe.test(LESSON_IMPORT_PROMPT), false)
    assert.equal(kanaRe.test(GEMINI_QUIZ_EXPORT_PROMPT), false)
  })
})
