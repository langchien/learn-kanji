import { z } from "zod"

export type QuizValidationIssue = {
  path: string
  message: string
}

export type QuizOptionInput = {
  label: string
  isCorrect: boolean
  rationale: string
}

export type QuizQuestionInput = {
  prompt: string
  hint: string | null
  target_kanji: string | null
  target_compound: string | null
  options: [QuizOptionInput, QuizOptionInput, QuizOptionInput, QuizOptionInput]
}

export type QuizSetImportData = {
  title: string
  description: string | null
  lesson_code: string | null
  tags: string[]
  questions: QuizQuestionInput[]
}

export type QuizSetValidationResult = {
  ok: boolean
  data: QuizSetImportData | null
  warnings: QuizValidationIssue[]
  errors: QuizValidationIssue[]
}

const HAN_CHAR_REGEX = /\p{Script=Han}/u
const KANA_REGEX = /[\u3040-\u309f\u30a0-\u30ff]/

const nonEmptyString = (label: string) =>
  z
    .string({ error: `${label} phải là chuỗi ký tự.` })
    .refine((value) => value.trim().length > 0, {
      message: `${label} không được để trống.`,
    })

const rawOptionSchema = z.object({
  label: nonEmptyString("Nội dung phương án (label)"),
  isCorrect: z.boolean({ error: "isCorrect phải là boolean (true/false)." }),
  rationale: nonEmptyString("Giải thích phương án (rationale)"),
})

const rawQuestionSchema = z
  .object({
    prompt: nonEmptyString("Nội dung câu hỏi (prompt)"),
    hint: z.string().nullish(),
    target_kanji: z.string().nullish(),
    target_compound: z.string().nullish(),
    options: z
      .array(rawOptionSchema, { error: "options phải là mảng 4 phương án." })
      .length(4, "Mỗi câu hỏi phải có đúng 4 phương án lựa chọn."),
  })
  .superRefine((q, ctx) => {
    const targetKanji = q.target_kanji?.trim() ?? ""
    if (targetKanji.length > 0 && !isSingleHanCharacter(targetKanji)) {
      ctx.addIssue({
        code: "custom",
        path: ["target_kanji"],
        message: `target_kanji "${targetKanji}" phải là đúng 1 ký tự chữ Hán.`,
      })
    }

    if (q.options.length === 4) {
      const correctIndices: number[] = []
      q.options.forEach((opt, oIdx) => {
        if (opt.isCorrect) {
          correctIndices.push(oIdx)
        }
      })

      if (correctIndices.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message:
            "Câu hỏi chưa có phương án đúng nào (cần đúng 1 phương án isCorrect = true).",
        })
      } else if (correctIndices.length > 1) {
        for (const extraIdx of correctIndices.slice(1)) {
          ctx.addIssue({
            code: "custom",
            path: ["options", extraIdx, "isCorrect"],
            message:
              "Câu hỏi có nhiều hơn 1 phương án đúng. Chỉ được phép có đúng 1 phương án isCorrect = true.",
          })
        }
      }
    }
  })

const rawQuizSetSchema = z.object({
  title: nonEmptyString("Tiêu đề bộ đề (title)"),
  description: z.string().nullish(),
  lesson_code: z.string().nullish(),
  tags: z.array(z.string()).optional().default([]),
  questions: z
    .array(rawQuestionSchema, { error: "questions phải là mảng câu hỏi." })
    .min(1, "Bộ đề phải có ít nhất 1 câu hỏi."),
})

function formatZodPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return "root"
  return path.reduce<string>((acc, seg) => {
    if (typeof seg === "number") return `${acc}[${seg}]`
    const key = String(seg)
    return acc ? `${acc}.${key}` : key
  }, "")
}

function isSingleHanCharacter(value: string): boolean {
  const chars = Array.from(value)
  return chars.length === 1 && HAN_CHAR_REGEX.test(chars[0])
}

function trimWithWarning(
  value: string,
  path: string,
  warnings: QuizValidationIssue[]
): string {
  const trimmed = value.trim()
  if (trimmed !== value) {
    warnings.push({
      path,
      message: "Đã tự động cắt khoảng trắng thừa ở đầu/cuối chuỗi.",
    })
  }
  return trimmed
}

function trimOptionalWithWarning(
  value: string | null | undefined,
  path: string,
  warnings: QuizValidationIssue[]
): string | null {
  if (value == null) return null
  const trimmed = trimWithWarning(value, path, warnings)
  return trimmed.length > 0 ? trimmed : null
}

function warnIfKanaPresent(
  value: string | null,
  path: string,
  warnings: QuizValidationIssue[]
): void {
  if (value && KANA_REGEX.test(value)) {
    warnings.push({
      path,
      message:
        "Phát hiện ký tự Hiragana/Katakana. Vui lòng kiểm tra lại quy tắc không hiển thị âm đọc tiếng Nhật.",
    })
  }
}

/**
 * Parse (if string) and run 2-tier Zod + domain validation on a Gemini Quiz Set JSON payload.
 */
export function validateQuizSetImport(
  input: string | unknown
): QuizSetValidationResult {
  let raw: unknown = input

  if (typeof input === "string") {
    if (input.trim().length === 0) {
      return {
        ok: false,
        data: null,
        warnings: [],
        errors: [
          {
            path: "json",
            message: "Vui lòng dán dữ liệu JSON bộ đề trước khi kiểm tra.",
          },
        ],
      }
    }

    try {
      raw = JSON.parse(input)
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Cú pháp JSON không hợp lệ."
      return {
        ok: false,
        data: null,
        warnings: [],
        errors: [
          {
            path: "json",
            message: `JSON không hợp lệ: ${detail}`,
          },
        ],
      }
    }
  }

  const parsed = rawQuizSetSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      data: null,
      warnings: [],
      errors: parsed.error.issues.map((issue) => ({
        path: formatZodPath(issue.path),
        message: issue.message,
      })),
    }
  }

  const warnings: QuizValidationIssue[] = []
  const errors: QuizValidationIssue[] = []
  const doc = parsed.data

  const title = trimWithWarning(doc.title, "title", warnings)
  const description = trimOptionalWithWarning(
    doc.description,
    "description",
    warnings
  )
  const lessonCode = trimOptionalWithWarning(
    doc.lesson_code,
    "lesson_code",
    warnings
  )

  const seenTags = new Set<string>()
  const normalizedTags: string[] = []
  doc.tags.forEach((tag, tIdx) => {
    const tagPath = `tags[${tIdx}]`
    const trimmed = trimWithWarning(tag, tagPath, warnings)
    if (!trimmed) {
      warnings.push({
        path: tagPath,
        message: "Đã bỏ qua thẻ (tag) rỗng.",
      })
      return
    }
    if (seenTags.has(trimmed)) {
      warnings.push({
        path: tagPath,
        message: `Thẻ "${trimmed}" bị trùng lặp, đã tự động loại bỏ.`,
      })
      return
    }
    seenTags.add(trimmed)
    normalizedTags.push(trimmed)
  })

  const normalizedQuestions: QuizQuestionInput[] = doc.questions.map(
    (q, qIdx) => {
      const qPath = `questions[${qIdx}]`
      const prompt = trimWithWarning(q.prompt, `${qPath}.prompt`, warnings)
      warnIfKanaPresent(prompt, `${qPath}.prompt`, warnings)

      const hint = trimOptionalWithWarning(q.hint, `${qPath}.hint`, warnings)
      if (!hint) {
        warnings.push({
          path: `${qPath}.hint`,
          message: "Câu hỏi chưa có gợi ý (hint).",
        })
      } else {
        warnIfKanaPresent(hint, `${qPath}.hint`, warnings)
      }

      const targetKanji = trimOptionalWithWarning(
        q.target_kanji,
        `${qPath}.target_kanji`,
        warnings
      )
      if (targetKanji && !isSingleHanCharacter(targetKanji)) {
        errors.push({
          path: `${qPath}.target_kanji`,
          message: `target_kanji "${targetKanji}" phải là đúng 1 ký tự chữ Hán.`,
        })
      }

      const targetCompound = trimOptionalWithWarning(
        q.target_compound,
        `${qPath}.target_compound`,
        warnings
      )

      if (targetKanji && targetCompound) {
        warnings.push({
          path: `${qPath}.target_compound`,
          message:
            "Đang đặt đồng thời cả target_kanji và target_compound. Nên chỉ chọn 1 mục tiêu chính để liên kết Sổ từ sai rõ ràng hơn.",
        })
      }

      const correctIndices: number[] = []
      const normalizedOptions = q.options.map((opt, oIdx) => {
        const oPath = `${qPath}.options[${oIdx}]`
        const label = trimWithWarning(opt.label, `${oPath}.label`, warnings)
        const rationale = trimWithWarning(
          opt.rationale,
          `${oPath}.rationale`,
          warnings
        )

        warnIfKanaPresent(label, `${oPath}.label`, warnings)
        warnIfKanaPresent(rationale, `${oPath}.rationale`, warnings)

        if (opt.isCorrect) {
          correctIndices.push(oIdx)
        }

        return {
          label,
          isCorrect: opt.isCorrect,
          rationale,
        }
      }) as [QuizOptionInput, QuizOptionInput, QuizOptionInput, QuizOptionInput]

      if (correctIndices.length === 0) {
        errors.push({
          path: `${qPath}.options`,
          message: `Câu ${qIdx + 1} chưa có phương án đúng nào (cần đúng 1 phương án isCorrect = true).`,
        })
      } else if (correctIndices.length > 1) {
        for (const extraIdx of correctIndices.slice(1)) {
          errors.push({
            path: `${qPath}.options[${extraIdx}].isCorrect`,
            message: `Câu ${qIdx + 1} có nhiều hơn 1 phương án đúng. Chỉ được phép có đúng 1 phương án isCorrect = true.`,
          })
        }
      }

      return {
        prompt,
        hint,
        target_kanji: targetKanji,
        target_compound: targetCompound,
        options: normalizedOptions,
      }
    }
  )

  if (errors.length > 0) {
    return {
      ok: false,
      data: null,
      warnings,
      errors,
    }
  }

  return {
    ok: true,
    data: {
      title,
      description,
      lesson_code: lessonCode,
      tags: normalizedTags,
      questions: normalizedQuestions,
    },
    warnings,
    errors: [],
  }
}
