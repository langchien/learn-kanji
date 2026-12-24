import { z } from 'zod'

export const MAX_LESSON_FOLDER_NAME_LENGTH = 80

export const lessonFolderIdSchema = z.string().trim().min(1, 'Thiếu mã thư mục.')

export const lessonFolderNameSchema = z
  .string()
  .trim()
  .min(1, 'Tên thư mục không được để trống.')
  .max(
    MAX_LESSON_FOLDER_NAME_LENGTH,
    `Tên thư mục tối đa ${MAX_LESSON_FOLDER_NAME_LENGTH} ký tự.`
  )
  .refine((value) => !value.includes('/'), 'Tên thư mục không được chứa ký tự "/".')

export const createLessonFolderSchema = z.object({
  name: lessonFolderNameSchema,
  parentId: z.string().trim().min(1).nullable(),
})

export const renameLessonFolderSchema = z.object({
  folderId: lessonFolderIdSchema,
  name: lessonFolderNameSchema,
})

export const moveLessonFolderSchema = z.object({
  folderId: lessonFolderIdSchema,
  targetParentId: z.string().trim().min(1).nullable(),
})

export const reorderLessonFolderSchema = z.object({
  folderId: lessonFolderIdSchema,
  direction: z.enum(['up', 'down']),
})

export const deleteLessonFolderSchema = z.object({
  folderId: lessonFolderIdSchema,
})

export const moveLessonToFolderSchema = z.object({
  lessonId: z.string().trim().min(1, 'Thiếu mã bài học.'),
  folderId: z.string().trim().min(1).nullable(),
})

export const batchMoveLessonsSchema = z.object({
  lessonIds: z
    .array(z.string().trim().min(1, 'Mã bài học không hợp lệ.'))
    .min(1, 'Vui lòng chọn ít nhất một bài học.'),
  folderId: z.string().trim().min(1).nullable(),
})

export type CreateLessonFolderInput = z.infer<typeof createLessonFolderSchema>
export type RenameLessonFolderInput = z.infer<typeof renameLessonFolderSchema>
export type MoveLessonFolderInput = z.infer<typeof moveLessonFolderSchema>
export type ReorderLessonFolderInput = z.infer<typeof reorderLessonFolderSchema>
export type DeleteLessonFolderInput = z.infer<typeof deleteLessonFolderSchema>
export type MoveLessonToFolderInput = z.infer<typeof moveLessonToFolderSchema>
export type BatchMoveLessonsInput = z.infer<typeof batchMoveLessonsSchema>
