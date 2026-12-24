import { z } from 'zod'

import { MIN_EASE } from '@/lib/flashcard/srs'
import { MAX_LESSON_FOLDER_DEPTH } from '@/lib/lesson-folders/tree'

export const BACKUP_FORMAT = 'learn-kanji-backup' as const
export const BACKUP_SCHEMA_VERSION_V1 = 1 as const
export const BACKUP_SCHEMA_VERSION = 2 as const
export const MAX_BACKUP_BYTES = 15 * 1024 * 1024

export type BackupRestoreMode = 'replace' | 'merge'

export interface BackupSummary {
  lessonFolders: number
  lessons: number
  radicals: number
  topics: number
  kanjis: number
  learnedKanjis: number
  compounds: number
  quizSets: number
  quizQuestions: number
  flashcardSrs: number
  mistakeBank: number
}

export interface BackupValidationIssue {
  path: string
  message: string
}

export type ParseBackupResult =
  | { ok: true; data: BackupPayload; summary: BackupSummary }
  | { ok: false; errors: BackupValidationIssue[] }

const ISO_DATE_SCHEMA = z.iso.datetime({
  offset: true,
  error: 'Ngày giờ phải theo định dạng ISO-8601 hợp lệ.',
})

function nonEmptyString(label: string) {
  return z
    .string({ error: `${label} phải là chuỗi ký tự.` })
    .refine((value) => value.trim().length > 0, {
      message: `${label} không được để trống.`,
    })
}

function intSchema(label: string, options?: { min?: number }) {
  const base = z.number({ error: `${label} phải là số nguyên.` }).int({
    error: `${label} phải là số nguyên.`,
  })
  if (options?.min !== undefined) {
    return base.min(options.min, {
      error: `${label} phải lớn hơn hoặc bằng ${options.min}.`,
    })
  }
  return base
}

const folderPathArraySchema = z
  .array(nonEmptyString('Tên thư mục'), { error: 'Đường dẫn thư mục phải là mảng chuỗi.' })
  .min(1, { error: 'Đường dẫn thư mục phải có ít nhất 1 cấp.' })
  .max(MAX_LESSON_FOLDER_DEPTH, {
    error: `Đường dẫn thư mục tối đa ${MAX_LESSON_FOLDER_DEPTH} cấp.`,
  })

const backupLessonFolderSchema = z.object({
  path: folderPathArraySchema,
  orderIndex: intSchema('orderIndex'),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupLessonSchemaV1 = z.object({
  code: nonEmptyString('Mã bài học (code)'),
  title: nonEmptyString('Tiêu đề bài học (title)'),
  jlptLevel: z.string({ error: 'jlptLevel phải là chuỗi hoặc null.' }).nullable(),
  orderIndex: intSchema('orderIndex'),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupLessonSchemaV2 = backupLessonSchemaV1.extend({
  folderPath: folderPathArraySchema.nullable(),
})

const backupRadicalSchema = z.object({
  symbol: nonEmptyString('Ký hiệu bộ thủ (symbol)'),
  nameVi: nonEmptyString('Tên bộ thủ (nameVi)'),
  meaningVi: nonEmptyString('Nghĩa bộ thủ (meaningVi)'),
  variantOfSymbol: z
    .string({ error: 'variantOfSymbol phải là chuỗi hoặc null.' })
    .nullable(),
})

const backupTopicSchema = z.object({
  name: nonEmptyString('Tên chủ đề (name)'),
})

const backupKanjiLessonLinkSchema = z.object({
  lessonCode: nonEmptyString('Mã bài học (lessonCode)'),
  orderIndex: intSchema('orderIndex'),
})

const backupKanjiRadicalLinkSchema = z.object({
  radicalSymbol: nonEmptyString('Ký hiệu bộ thủ (radicalSymbol)'),
  isPrimary: z.boolean({ error: 'isPrimary phải là boolean (true/false).' }),
})

const backupKanjiSchema = z.object({
  character: nonEmptyString('Chữ Hán (character)'),
  hanViet: nonEmptyString('Âm Hán Việt (hanViet)'),
  meaningVi: nonEmptyString('Nghĩa tiếng Việt (meaningVi)'),
  mnemonic: z.string({ error: 'mnemonic phải là chuỗi ký tự.' }),
  jlptLevel: z.string({ error: 'jlptLevel phải là chuỗi hoặc null.' }).nullable(),
  similarKanjis: z.array(z.string({ error: 'Phần tử trong similarKanjis phải là chuỗi.' }), {
    error: 'similarKanjis phải là mảng chuỗi.',
  }),
  isLearned: z.boolean({ error: 'isLearned phải là boolean (true/false).' }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  lessonLinks: z.array(backupKanjiLessonLinkSchema, {
    error: 'lessonLinks phải là mảng liên kết bài học.',
  }),
  radicalLinks: z.array(backupKanjiRadicalLinkSchema, {
    error: 'radicalLinks phải là mảng liên kết bộ thủ.',
  }),
  topicNames: z.array(nonEmptyString('Tên chủ đề (topicNames)'), {
    error: 'topicNames phải là mảng tên chủ đề.',
  }),
})

const backupCompoundKanjiLinkSchema = z.object({
  kanjiCharacter: nonEmptyString('Chữ Hán (kanjiCharacter)'),
  position: intSchema('position', { min: 0 }),
})

const backupCompoundSchema = z.object({
  word: nonEmptyString('Từ ghép (word)'),
  hanViet: nonEmptyString('Âm Hán Việt (hanViet)'),
  meaningVi: nonEmptyString('Nghĩa tiếng Việt (meaningVi)'),
  note: z.string({ error: 'note phải là chuỗi hoặc null.' }).nullable(),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  kanjiLinks: z.array(backupCompoundKanjiLinkSchema, {
    error: 'kanjiLinks phải là mảng liên kết chữ Hán.',
  }),
})

const backupQuizOptionSchema = z.object({
  label: nonEmptyString('Nội dung phương án (label)'),
  isCorrect: z.boolean({ error: 'isCorrect phải là boolean (true/false).' }),
  rationale: z.string({ error: 'rationale phải là chuỗi ký tự.' }),
})

const backupQuizQuestionSchema = z
  .object({
    orderIndex: intSchema('orderIndex', { min: 0 }),
    prompt: nonEmptyString('Nội dung câu hỏi (prompt)'),
    hint: z.string({ error: 'hint phải là chuỗi hoặc null.' }).nullable(),
    options: z
      .array(backupQuizOptionSchema, { error: 'options phải là mảng 4 phương án.' })
      .length(4, { error: 'Mỗi câu hỏi phải có đúng 4 phương án lựa chọn.' }),
    targetKanjiChar: z
      .string({ error: 'targetKanjiChar phải là chuỗi hoặc null.' })
      .nullable(),
    targetCompoundWord: z
      .string({ error: 'targetCompoundWord phải là chuỗi hoặc null.' })
      .nullable(),
    createdAt: ISO_DATE_SCHEMA,
  })
  .superRefine((question, ctx) => {
    if (question.options.length !== 4) return

    const correctCount = question.options.reduce((sum, opt) => sum + (opt.isCorrect ? 1 : 0), 0)
    if (correctCount !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message:
          correctCount === 0
            ? 'Câu hỏi phải có đúng 1 phương án đúng (hiện đang có 0).'
            : `Câu hỏi chỉ được có đúng 1 phương án đúng (hiện đang có ${correctCount}).`,
      })
    }
  })

const backupQuizSetSchema = z.object({
  title: nonEmptyString('Tiêu đề bộ đề (title)'),
  description: z.string({ error: 'description phải là chuỗi hoặc null.' }).nullable(),
  lessonCode: z.string({ error: 'lessonCode phải là chuỗi hoặc null.' }).nullable(),
  tags: z.array(z.string({ error: 'Phần tử trong tags phải là chuỗi.' }), {
    error: 'tags phải là mảng chuỗi.',
  }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  questions: z.array(backupQuizQuestionSchema, {
    error: 'questions phải là mảng câu hỏi.',
  }),
})

function validateItemReference(
  item: {
    itemType: 'KANJI' | 'COMPOUND'
    kanjiCharacter: string | null
    compoundWord: string | null
  },
  ctx: z.RefinementCtx,
  label: string
) {
  if (item.itemType === 'KANJI') {
    if (!item.kanjiCharacter || item.kanjiCharacter.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['kanjiCharacter'],
        message: `${label} loại KANJI phải có kanjiCharacter không rỗng.`,
      })
    }
    if (item.compoundWord !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['compoundWord'],
        message: `${label} loại KANJI phải có compoundWord là null.`,
      })
    }
    return
  }

  if (!item.compoundWord || item.compoundWord.trim().length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['compoundWord'],
      message: `${label} loại COMPOUND phải có compoundWord không rỗng.`,
    })
  }
  if (item.kanjiCharacter !== null) {
    ctx.addIssue({
      code: 'custom',
      path: ['kanjiCharacter'],
      message: `${label} loại COMPOUND phải có kanjiCharacter là null.`,
    })
  }
}

const backupMistakeBankItemSchema = z
  .object({
    itemType: z.enum(['KANJI', 'COMPOUND'], {
      error: 'itemType phải là "KANJI" hoặc "COMPOUND".',
    }),
    kanjiCharacter: z
      .string({ error: 'kanjiCharacter phải là chuỗi hoặc null.' })
      .nullable(),
    compoundWord: z
      .string({ error: 'compoundWord phải là chuỗi hoặc null.' })
      .nullable(),
    wrongCount: intSchema('wrongCount', { min: 1 }),
    lastWrongAt: ISO_DATE_SCHEMA,
    status: z.enum(['ACTIVE', 'MASTERED'], {
      error: 'status phải là "ACTIVE" hoặc "MASTERED".',
    }),
  })
  .superRefine((item, ctx) => validateItemReference(item, ctx, 'Mục mistakeBank'))

const backupFlashcardSrsItemSchema = z
  .object({
    itemType: z.enum(['KANJI', 'COMPOUND'], {
      error: 'itemType phải là "KANJI" hoặc "COMPOUND".',
    }),
    kanjiCharacter: z
      .string({ error: 'kanjiCharacter phải là chuỗi hoặc null.' })
      .nullable(),
    compoundWord: z
      .string({ error: 'compoundWord phải là chuỗi hoặc null.' })
      .nullable(),
    ease: z
      .number({ error: 'ease phải là số thực hữu hạn.' })
      .finite({ error: 'ease phải là số thực hữu hạn.' })
      .min(MIN_EASE, { error: `ease phải lớn hơn hoặc bằng ${MIN_EASE}.` }),
    intervalDays: z
      .number({ error: 'intervalDays phải là số thực hữu hạn.' })
      .finite({ error: 'intervalDays phải là số thực hữu hạn.' })
      .min(0, { error: 'intervalDays phải lớn hơn hoặc bằng 0.' }),
    repetitions: intSchema('repetitions', { min: 0 }),
    lapses: intSchema('lapses', { min: 0 }),
    dueAt: ISO_DATE_SCHEMA,
    lastReviewedAt: ISO_DATE_SCHEMA.nullable(),
    createdAt: ISO_DATE_SCHEMA,
    updatedAt: ISO_DATE_SCHEMA,
  })
  .superRefine((item, ctx) => validateItemReference(item, ctx, 'Mục flashcardSrs'))

const backupPayloadBaseShape = {
  format: z.literal(BACKUP_FORMAT, {
    error: `Định dạng file không hợp lệ (format phải là "${BACKUP_FORMAT}").`,
  }),
  exportedAt: ISO_DATE_SCHEMA,
  radicals: z.array(backupRadicalSchema, { error: 'radicals phải là mảng bộ thủ.' }),
  topics: z.array(backupTopicSchema, { error: 'topics phải là mảng chủ đề.' }),
  kanjis: z.array(backupKanjiSchema, { error: 'kanjis phải là mảng chữ Hán.' }),
  compounds: z.array(backupCompoundSchema, { error: 'compounds phải là mảng từ ghép.' }),
  quizSets: z.array(backupQuizSetSchema, { error: 'quizSets phải là mảng bộ đề.' }),
  mistakeBank: z.array(backupMistakeBankItemSchema, {
    error: 'mistakeBank phải là mảng sổ từ sai.',
  }),
  flashcardSrs: z.array(backupFlashcardSrsItemSchema, {
    error: 'flashcardSrs phải là mảng trạng thái SRS.',
  }),
}

export const backupPayloadV1Schema = z.object({
  ...backupPayloadBaseShape,
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION_V1, {
    error: `Phiên bản schema không được hỗ trợ (yêu cầu schemaVersion = ${BACKUP_SCHEMA_VERSION_V1}).`,
  }),
  lessons: z.array(backupLessonSchemaV1, { error: 'lessons phải là mảng bài học.' }),
})

export const backupPayloadV2Schema = z.object({
  ...backupPayloadBaseShape,
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION, {
    error: `Phiên bản schema không được hỗ trợ (yêu cầu schemaVersion = ${BACKUP_SCHEMA_VERSION}).`,
  }),
  lessonFolders: z.array(backupLessonFolderSchema, {
    error: 'lessonFolders phải là mảng thư mục bài học.',
  }),
  lessons: z.array(backupLessonSchemaV2, { error: 'lessons phải là mảng bài học.' }),
})

export const backupPayloadSchema = z.discriminatedUnion('schemaVersion', [
  backupPayloadV1Schema,
  backupPayloadV2Schema,
], {
  error: `Phiên bản schema không được hỗ trợ (chỉ chấp nhận schemaVersion = ${BACKUP_SCHEMA_VERSION_V1} hoặc ${BACKUP_SCHEMA_VERSION}).`,
})

export type BackupLessonFolder = z.infer<typeof backupLessonFolderSchema>
export type BackupPayloadV1 = z.infer<typeof backupPayloadV1Schema>
export type BackupPayloadV2 = z.infer<typeof backupPayloadV2Schema>
export type BackupPayload = BackupPayloadV1 | BackupPayloadV2

export const restoreRequestSchema = z.object({
  mode: z.enum(['replace', 'merge'], {
    error: 'Chế độ khôi phục (mode) phải là "replace" hoặc "merge".',
  }),
  backup: backupPayloadSchema,
})

export function formatZodPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return 'root'
  return path.reduce<string>((acc, segment) => {
    if (typeof segment === 'number') return `${acc}[${segment}]`
    const key = String(segment)
    return acc ? `${acc}.${key}` : key
  }, '')
}

export function summarizeBackupPayload(data: BackupPayload): BackupSummary {
  let learnedKanjis = 0
  for (const kanji of data.kanjis) {
    if (kanji.isLearned) learnedKanjis += 1
  }

  let quizQuestions = 0
  for (const quizSet of data.quizSets) {
    quizQuestions += quizSet.questions.length
  }

  return {
    lessonFolders: data.schemaVersion === 2 ? data.lessonFolders.length : 0,
    lessons: data.lessons.length,
    radicals: data.radicals.length,
    topics: data.topics.length,
    kanjis: data.kanjis.length,
    learnedKanjis,
    compounds: data.compounds.length,
    quizSets: data.quizSets.length,
    quizQuestions,
    flashcardSrs: data.flashcardSrs.length,
    mistakeBank: data.mistakeBank.length,
  }
}

export function parseBackupJson(rawText: string): ParseBackupResult {
  if (rawText.trim().length === 0) {
    return {
      ok: false,
      errors: [
        {
          path: 'json',
          message: 'File sao lưu đang rỗng. Vui lòng chọn file JSON hợp lệ.',
        },
      ],
    }
  }

  let raw: unknown
  try {
    raw = JSON.parse(rawText)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Cú pháp JSON không hợp lệ.'
    return {
      ok: false,
      errors: [
        {
          path: 'json',
          message: `Không thể phân tích cú pháp JSON: ${detail}`,
        },
      ],
    }
  }

  const parsed = backupPayloadSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => ({
        path: formatZodPath(issue.path),
        message: issue.message,
      })),
    }
  }

  return {
    ok: true,
    data: parsed.data,
    summary: summarizeBackupPayload(parsed.data),
  }
}
