import { z } from 'zod'

import { FLASHCARD_GRADES, type FlashcardGrade } from '@/lib/flashcard/types'
import type { ScopeFilterParams } from '@/lib/quiz/scope'

export const itemTypeSchema = z.enum(['KANJI', 'COMPOUND'])
export const itemIdSchema = z.string().trim().min(1, 'Thiếu mã định danh thẻ.')

export const srsStateSchema = z.object({
  ease: z.number().finite(),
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

export const loadDeckSchema = z.object({
  scope: z.custom<ScopeFilterParams>((v) => typeof v === 'object' && v !== null),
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
