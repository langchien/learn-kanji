import { z } from 'zod'

import { normalizeFolderPath } from '@/lib/lesson-folders/tree'

export type ValidationIssue = {
  path: string
  message: string
}

export type LessonRadicalInput = {
  symbol: string
  name_vi: string
  meaning_vi: string
  is_primary: boolean
  variant_of: string | null
}

export type LessonCompoundInput = {
  word: string
  han_viet: string
  meaning_vi: string
  note: string | null
}

export type LessonKanjiInput = {
  character: string
  han_viet: string
  meaning_vi: string
  mnemonic: string
  radicals: LessonRadicalInput[]
  topics: string[]
  similar_kanjis: string[]
  compounds: LessonCompoundInput[]
}

export type LessonImportData = {
  lesson: {
    code: string
    title: string
    jlpt_level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | null
    folder_path?: string[] | null
  }
  kanjis: LessonKanjiInput[]
}

export type LessonValidationResult = {
  ok: boolean
  data: LessonImportData | null
  warnings: ValidationIssue[]
  errors: ValidationIssue[]
}

const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
const HAN_CHAR_REGEX = /\p{Script=Han}/u

const nonEmptyString = (label: string) =>
  z.string({ error: `${label} phải là chuỗi ký tự.` }).refine((value) => value.trim().length > 0, {
    message: `${label} không được để trống.`,
  })

const rawRadicalSchema = z.object({
  symbol: nonEmptyString('Ký hiệu bộ thủ'),
  name_vi: nonEmptyString('Tên bộ thủ'),
  meaning_vi: nonEmptyString('Nghĩa bộ thủ'),
  is_primary: z.boolean({ error: 'is_primary phải là boolean (true/false).' }),
  variant_of: z.string().nullish(),
})

const rawCompoundSchema = z.object({
  word: nonEmptyString('Từ ghép'),
  han_viet: nonEmptyString('Âm Hán Việt của từ ghép'),
  meaning_vi: nonEmptyString('Nghĩa tiếng Việt của từ ghép'),
  note: z.string().nullish(),
})

const rawKanjiSchema = z.object({
  character: nonEmptyString('Chữ Hán'),
  han_viet: nonEmptyString('Âm Hán Việt'),
  meaning_vi: nonEmptyString('Nghĩa tiếng Việt'),
  mnemonic: nonEmptyString('Câu chuyện chiết tự'),
  radicals: z
    .array(rawRadicalSchema, { error: 'radicals phải là mảng.' })
    .min(1, 'Mỗi chữ Hán phải có ít nhất 1 bộ thủ.'),
  topics: z.array(z.string()).optional().default([]),
  similar_kanjis: z.array(z.string()).optional().default([]),
  compounds: z.array(rawCompoundSchema).optional().default([]),
})

const rawLessonImportSchema = z.object({
  lesson: z.object(
    {
      code: nonEmptyString('Mã bài học'),
      title: nonEmptyString('Tiêu đề bài học'),
      jlpt_level: z
        .string()
        .nullish()
        .refine(
          (val) => {
            if (val == null || val.trim() === '') return true
            return (JLPT_LEVELS as readonly string[]).includes(val.trim())
          },
          {
            message: 'jlpt_level phải là một trong N5, N4, N3, N2, N1.',
          }
        ),
      folder_path: z.union([z.string(), z.array(z.string())]).nullish(),
    },
    { error: 'Thiếu đối tượng lesson.' }
  ),
  kanjis: z
    .array(rawKanjiSchema, { error: 'kanjis phải là mảng.' })
    .min(1, 'Bài học phải có ít nhất 1 chữ Hán.'),
})

function formatZodPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return 'root'
  return path.reduce<string>((acc, seg) => {
    if (typeof seg === 'number') return `${acc}[${seg}]`
    const key = String(seg)
    return acc ? `${acc}.${key}` : key
  }, '')
}

function isSingleHanCharacter(value: string): boolean {
  const chars = Array.from(value)
  return chars.length === 1 && HAN_CHAR_REGEX.test(chars[0])
}

function trimWithWarning(value: string, path: string, warnings: ValidationIssue[]): string {
  const trimmed = value.trim()
  if (trimmed !== value) {
    warnings.push({
      path,
      message: 'Đã tự động cắt khoảng trắng thừa ở đầu/cuối chuỗi.',
    })
  }
  return trimmed
}

function trimOptionalWithWarning(
  value: string | null | undefined,
  path: string,
  warnings: ValidationIssue[]
): string | null {
  if (value == null) return null
  const trimmed = trimWithWarning(value, path, warnings)
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Parse (if string) and run 2-tier Zod + domain validation on a Kanji lesson JSON payload.
 */
export function validateLessonImport(input: string | unknown): LessonValidationResult {
  let raw: unknown = input

  if (typeof input === 'string') {
    if (input.trim().length === 0) {
      return {
        ok: false,
        data: null,
        warnings: [],
        errors: [
          {
            path: 'json',
            message: 'Vui lòng dán dữ liệu JSON trước khi kiểm tra.',
          },
        ],
      }
    }

    try {
      raw = JSON.parse(input)
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Cú pháp JSON không hợp lệ.'
      return {
        ok: false,
        data: null,
        warnings: [],
        errors: [
          {
            path: 'json',
            message: `JSON không hợp lệ: ${detail}`,
          },
        ],
      }
    }
  }

  const parsed = rawLessonImportSchema.safeParse(raw)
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

  const warnings: ValidationIssue[] = []
  const errors: ValidationIssue[] = []
  const doc = parsed.data

  const lessonCode = trimWithWarning(doc.lesson.code, 'lesson.code', warnings)
  const lessonTitle = trimWithWarning(doc.lesson.title, 'lesson.title', warnings)
  const rawJlpt = trimOptionalWithWarning(doc.lesson.jlpt_level, 'lesson.jlpt_level', warnings)
  const jlptLevel =
    rawJlpt && (JLPT_LEVELS as readonly string[]).includes(rawJlpt)
      ? (rawJlpt as 'N5' | 'N4' | 'N3' | 'N2' | 'N1')
      : null

  const normalizedFolderPath = normalizeFolderPath(doc.lesson.folder_path)
  for (const warningMessage of normalizedFolderPath.warnings) {
    warnings.push({
      path: 'lesson.folder_path',
      message: warningMessage,
    })
  }
  if (!normalizedFolderPath.ok) {
    errors.push({
      path: 'lesson.folder_path',
      message: normalizedFolderPath.error,
    })
  }

  const seenKanjiChars = new Set<string>()
  const normalizedKanjis: LessonKanjiInput[] = []

  doc.kanjis.forEach((kanji, kIdx) => {
    const basePath = `kanjis[${kIdx}]`
    const character = trimWithWarning(kanji.character, `${basePath}.character`, warnings)

    if (!isSingleHanCharacter(character)) {
      errors.push({
        path: `${basePath}.character`,
        message: `Ký tự "${character}" phải là đúng 1 ký tự chữ Hán.`,
      })
    }

    const rawHanViet = trimWithWarning(kanji.han_viet, `${basePath}.han_viet`, warnings)
    const hanViet = rawHanViet.toUpperCase()
    if (hanViet !== rawHanViet) {
      warnings.push({
        path: `${basePath}.han_viet`,
        message: `Đã tự động viết hoa âm Hán Việt "${rawHanViet}" thành "${hanViet}".`,
      })
    }

    const meaningVi = trimWithWarning(kanji.meaning_vi, `${basePath}.meaning_vi`, warnings)
    const mnemonic = trimWithWarning(kanji.mnemonic, `${basePath}.mnemonic`, warnings)

    const primaryIndices: number[] = []
    const normalizedRadicals: LessonRadicalInput[] = kanji.radicals.map((radical, rIdx) => {
      const radPath = `${basePath}.radicals[${rIdx}]`
      const symbol = trimWithWarning(radical.symbol, `${radPath}.symbol`, warnings)
      const nameVi = trimWithWarning(radical.name_vi, `${radPath}.name_vi`, warnings)
      const radMeaningVi = trimWithWarning(radical.meaning_vi, `${radPath}.meaning_vi`, warnings)
      const variantOf = trimOptionalWithWarning(
        radical.variant_of,
        `${radPath}.variant_of`,
        warnings
      )

      if (radical.is_primary) {
        primaryIndices.push(rIdx)
      }

      if (variantOf && variantOf === symbol) {
        errors.push({
          path: `${radPath}.variant_of`,
          message: `Bộ thủ "${symbol}" không thể khai báo variant_of trỏ tới chính nó.`,
        })
      }

      return {
        symbol,
        name_vi: nameVi,
        meaning_vi: radMeaningVi,
        is_primary: radical.is_primary,
        variant_of: variantOf,
      }
    })

    if (primaryIndices.length === 0) {
      errors.push({
        path: `${basePath}.radicals[0].is_primary`,
        message: `Chữ "${character}" phải có đúng 1 bộ thủ chính (is_primary = true), hiện tại có 0.`,
      })
    } else if (primaryIndices.length > 1) {
      for (const extraIdx of primaryIndices.slice(1)) {
        errors.push({
          path: `${basePath}.radicals[${extraIdx}].is_primary`,
          message: `Chữ "${character}" có nhiều hơn 1 bộ thủ chính (is_primary = true). Chỉ được phép chọn đúng 1 bộ chính.`,
        })
      }
    }

    const seenTopics = new Set<string>()
    const normalizedTopics: string[] = []
    kanji.topics.forEach((topic, tIdx) => {
      const topicPath = `${basePath}.topics[${tIdx}]`
      const trimmed = trimWithWarning(topic, topicPath, warnings)
      if (!trimmed) {
        warnings.push({
          path: topicPath,
          message: 'Đã bỏ qua chủ đề rỗng.',
        })
        return
      }
      if (seenTopics.has(trimmed)) {
        warnings.push({
          path: topicPath,
          message: `Chủ đề "${trimmed}" bị trùng lặp, đã tự động loại bỏ.`,
        })
        return
      }
      seenTopics.add(trimmed)
      normalizedTopics.push(trimmed)
    })

    const seenSimilar = new Set<string>()
    const normalizedSimilar: string[] = []
    kanji.similar_kanjis.forEach((sim, sIdx) => {
      const simPath = `${basePath}.similar_kanjis[${sIdx}]`
      const trimmed = trimWithWarning(sim, simPath, warnings)
      if (!trimmed) {
        warnings.push({
          path: simPath,
          message: 'Đã bỏ qua phần tử rỗng trong similar_kanjis.',
        })
        return
      }
      if (trimmed === character) {
        warnings.push({
          path: simPath,
          message: `Đã tự động loại bỏ chính chữ "${character}" khỏi similar_kanjis.`,
        })
        return
      }
      if (seenSimilar.has(trimmed)) {
        warnings.push({
          path: simPath,
          message: `Chữ gần giống "${trimmed}" bị trùng lặp, đã tự động loại bỏ.`,
        })
        return
      }
      seenSimilar.add(trimmed)
      normalizedSimilar.push(trimmed)
    })

    const normalizedCompounds: LessonCompoundInput[] = kanji.compounds.map((compound, cIdx) => {
      const compPath = `${basePath}.compounds[${cIdx}]`
      const word = trimWithWarning(compound.word, `${compPath}.word`, warnings)
      const compHanViet = trimWithWarning(compound.han_viet, `${compPath}.han_viet`, warnings)
      const compMeaningVi = trimWithWarning(compound.meaning_vi, `${compPath}.meaning_vi`, warnings)
      const note = trimOptionalWithWarning(compound.note, `${compPath}.note`, warnings)

      if (character.length > 0 && !word.includes(character)) {
        errors.push({
          path: `${compPath}.word`,
          message: `Từ ghép "${word}" không chứa chữ Hán cha "${character}".`,
        })
      }

      return {
        word,
        han_viet: compHanViet,
        meaning_vi: compMeaningVi,
        note,
      }
    })

    if (seenKanjiChars.has(character)) {
      warnings.push({
        path: `${basePath}.character`,
        message: `Chữ Hán "${character}" xuất hiện nhiều lần trong cùng file, hệ thống giữ bản đầu tiên.`,
      })
      return
    }

    seenKanjiChars.add(character)
    normalizedKanjis.push({
      character,
      han_viet: hanViet,
      meaning_vi: meaningVi,
      mnemonic,
      radicals: normalizedRadicals,
      topics: normalizedTopics,
      similar_kanjis: normalizedSimilar,
      compounds: normalizedCompounds,
    })
  })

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
      lesson: {
        code: lessonCode,
        title: lessonTitle,
        jlpt_level: jlptLevel,
        ...(normalizedFolderPath.ok && normalizedFolderPath.hasValue
          ? { folder_path: normalizedFolderPath.path }
          : {}),
      },
      kanjis: normalizedKanjis,
    },
    warnings,
    errors: [],
  }
}
