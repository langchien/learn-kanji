import { z } from 'zod'

import { MIN_EASE } from '@/lib/flashcard/srs'
import { FLASHCARD_GRADES, type FlashcardGrade } from '@/lib/flashcard/types'

export const itemTypeSchema = z.enum(['KANJI', 'COMPOUND'])
export const itemIdSchema = z.string().trim().min(1, 'Thiếu mã định danh thẻ.')

export const srsStateSchema = z.object({
  ease: z.number().finite().min(MIN_EASE, `Hệ số dễ (ease) tối thiểu là ${MIN_EASE}.`),
  intervalDays: z.number().finite().min(0),
  repetitions: z.number().int().min(0),
  lapses: z.number().int().min(0),
  dueAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày đến hạn không hợp lệ.'),
  lastReviewedAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày ôn gần nhất không hợp lệ.')
    .nullable(),
})

export const gradeInputSchema = z.object({
  itemType: itemTypeSchema,
  itemId: itemIdSchema,
  grade: z.enum(FLASHCARD_GRADES as [FlashcardGrade, ...FlashcardGrade[]]),
})

export const snapshotSchema = z.object({
  itemType: itemTypeSchema,
  itemId: itemIdSchema,
  previous: srsStateSchema.nullable(),
})

export const scopeFilterSchema = z.object({
  source: z.enum(['all', 'lesson', 'lessons', 'radical', 'topic']),
  lessonId: z.string().trim().min(1).optional(),
  lessonIds: z.array(z.string().trim().min(1)).optional(),
  radicalId: z.string().trim().min(1).optional(),
  topicId: z.string().trim().min(1).optional(),
  onlyLearned: z.boolean().optional(),
  variantToBaseRadicalMap: z.record(z.string(), z.string()).optional(),
})

export const loadDeckSchema = z.object({
  scope: scopeFilterSchema,
  mode: z.enum(['due', 'all']),
  filter: z.enum(['all', 'kanji', 'compound']).optional(),
  limit: z.number().int().min(1).max(500).nullish(),
})

export const recordMistakeSchema = z
  .object({
    itemType: itemTypeSchema,
    kanjiId: z.string().trim().min(1).optional(),
    compoundId: z.string().trim().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.itemType === 'KANJI') {
      if (!data.kanjiId || data.compoundId) {
        ctx.addIssue({
          code: 'custom',
          path: data.kanjiId ? ['compoundId'] : ['kanjiId'],
          message: 'Mục lỗi KANJI phải có đúng kanjiId và không có compoundId.',
        })
      }
      return
    }

    if (!data.compoundId || data.kanjiId) {
      ctx.addIssue({
        code: 'custom',
        path: data.compoundId ? ['kanjiId'] : ['compoundId'],
        message: 'Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId.',
      })
    }
  })

export const mistakeIdsSchema = z.array(z.string().trim().min(1))

export const toggleKanjiLearnedSchema = z.object({
  kanjiId: z.string().trim().min(1, 'Thiếu mã chữ Hán'),
  isLearned: z.boolean(),
})

export const setKanjiGroupLearnedSchema = z.object({
  kanjiIds: z
    .array(z.string().trim().min(1, 'Mã chữ Hán không hợp lệ'))
    .min(1, 'Danh sách chữ Hán cần cập nhật đang trống.'),
  isLearned: z.boolean(),
})
