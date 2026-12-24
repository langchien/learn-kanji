'use server'

import { z } from 'zod'

import {
  executeLessonImport,
  type LessonImportResult,
} from '@/features/import/pipeline/execute-lesson-import'
import {
  previewLessonImport,
  type LessonImportPreview,
} from '@/features/import/pipeline/preview-lesson'
import {
  executeQuizSetImport,
  previewQuizSetImport,
  type QuizSetImportPreview,
  type QuizSetImportResult,
} from '@/lib/import/import-quiz-set'
import { validateLessonImport, type ValidationIssue } from '@/lib/import/lesson-schema'
import { validateQuizSetImport, type QuizValidationIssue } from '@/lib/import/quiz-set-schema'
import { revalidateAfterImport } from '@/lib/revalidate'

const rawJsonSchema = z.string().trim().min(1, 'Nội dung JSON không được để trống.')

function inputIssue(rawJson: unknown) {
  const parsed = rawJsonSchema.safeParse(rawJson)
  return parsed.success ? null : [{ path: 'input', message: parsed.error.issues[0].message }]
}

export type LessonPreviewActionState = {
  ok: boolean
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  preview: LessonImportPreview | null
}

export type LessonImportActionState = {
  ok: boolean
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  result: LessonImportResult | null
}

export type QuizPreviewActionState = {
  ok: boolean
  errors: QuizValidationIssue[]
  warnings: QuizValidationIssue[]
  preview: QuizSetImportPreview | null
}

export type QuizImportActionState = {
  ok: boolean
  errors: QuizValidationIssue[]
  warnings: QuizValidationIssue[]
  result: QuizSetImportResult | null
}

export async function previewLessonImportAction(
  rawJson: string
): Promise<LessonPreviewActionState> {
  const inputErrors = inputIssue(rawJson)
  if (inputErrors) {
    return { ok: false, errors: inputErrors, warnings: [], preview: null }
  }

  const validation = validateLessonImport(rawJson)
  if (!validation.ok || !validation.data) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      preview: null,
    }
  }

  try {
    const preview = await previewLessonImport(validation.data)
    return {
      ok: true,
      errors: [],
      warnings: validation.warnings,
      preview,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Không thể kết nối cơ sở dữ liệu để xem trước.'
    return {
      ok: false,
      errors: [{ path: 'database', message }],
      warnings: validation.warnings,
      preview: null,
    }
  }
}

export async function confirmLessonImportAction(rawJson: string): Promise<LessonImportActionState> {
  const inputErrors = inputIssue(rawJson)
  if (inputErrors) {
    return { ok: false, errors: inputErrors, warnings: [], result: null }
  }

  const validation = validateLessonImport(rawJson)
  if (!validation.ok || !validation.data) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      result: null,
    }
  }

  try {
    const result = await executeLessonImport(validation.data)
    revalidateAfterImport()
    return {
      ok: true,
      errors: [],
      warnings: validation.warnings,
      result,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Lỗi khi thực thi Transaction import bài học.'
    return {
      ok: false,
      errors: [{ path: 'database', message }],
      warnings: validation.warnings,
      result: null,
    }
  }
}

export async function previewQuizSetImportAction(rawJson: string): Promise<QuizPreviewActionState> {
  const inputErrors = inputIssue(rawJson)
  if (inputErrors) {
    return { ok: false, errors: inputErrors, warnings: [], preview: null }
  }

  const validation = validateQuizSetImport(rawJson)
  if (!validation.ok || !validation.data) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      preview: null,
    }
  }

  try {
    const preview = await previewQuizSetImport(validation.data)
    const allErrors = [...preview.dbErrors]
    const allWarnings = [...validation.warnings, ...preview.dbWarnings]

    return {
      ok: allErrors.length === 0,
      errors: allErrors,
      warnings: allWarnings,
      preview,
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể kiểm tra dữ liệu bộ đề trên cơ sở dữ liệu.'
    return {
      ok: false,
      errors: [{ path: 'database', message }],
      warnings: validation.warnings,
      preview: null,
    }
  }
}

export async function confirmQuizSetImportAction(rawJson: string): Promise<QuizImportActionState> {
  const inputErrors = inputIssue(rawJson)
  if (inputErrors) {
    return { ok: false, errors: inputErrors, warnings: [], result: null }
  }

  const validation = validateQuizSetImport(rawJson)
  if (!validation.ok || !validation.data) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      result: null,
    }
  }

  try {
    const preview = await previewQuizSetImport(validation.data)
    if (preview.dbErrors.length > 0) {
      return {
        ok: false,
        errors: preview.dbErrors,
        warnings: [...validation.warnings, ...preview.dbWarnings],
        result: null,
      }
    }

    const result = await executeQuizSetImport(validation.data)
    revalidateAfterImport()
    return {
      ok: true,
      errors: [],
      warnings: [...validation.warnings, ...preview.dbWarnings],
      result,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Lỗi khi lưu bộ đề quiz vào cơ sở dữ liệu.'
    return {
      ok: false,
      errors: [{ path: 'database', message }],
      warnings: validation.warnings,
      result: null,
    }
  }
}
