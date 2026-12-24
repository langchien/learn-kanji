import type { Prisma } from '@/generated/prisma/client'
import { computeLessonOrderIndex } from '@/lib/import/lesson-order'
import type { LessonImportData } from '@/lib/import/lesson-schema'
import { buildFolderPathMap } from '@/lib/lesson-folders/tree'
import { prisma } from '@/lib/prisma'

import { backfillLessonLinks } from './backfill-links'
import {
  TARGET_FOLDER_AUTO,
  TARGET_FOLDER_ROOT,
  type ImportStatusBadge,
  type TargetFolderSelection,
} from './preview-lesson'
import { upsertLessonCompounds } from './upsert-compounds'
import { upsertFolderPath } from './upsert-folder-path'
import { upsertLessonKanjis } from './upsert-kanjis'
import { upsertLessonRadicals } from './upsert-radicals'

export type LessonImportResult = {
  lessonCode: string
  lessonTitle: string
  lessonStatus: ImportStatusBadge
  folderPathLabel: string | null
  foldersCreated: number
  kanjisCreated: number
  kanjisUpdated: number
  compoundsCreated: number
  compoundsUpdated: number
  backfilledCompoundLinks: number
  backfilledQuizQuestions: number
}

async function getFolderPathLabelById(
  tx: Prisma.TransactionClient,
  folderId: string
): Promise<string | null> {
  const folders = await tx.lessonFolder.findMany({
    select: { id: true, name: true, parentId: true, orderIndex: true },
  })
  const pathMap = buildFolderPathMap(folders)
  const pathNames = pathMap.get(folderId)
  return pathNames && pathNames.length > 0 ? pathNames.join(' / ') : null
}

/**
 * Execute all lesson import pipeline stages sequentially using the provided
 * transaction client `tx`.
 */
export async function runLessonImportPipeline(
  tx: Prisma.TransactionClient,
  data: LessonImportData,
  targetFolderSelection: TargetFolderSelection = TARGET_FOLDER_AUTO
): Promise<LessonImportResult> {
  // (a) Upsert Lesson by code + resolve target folder
  const orderIndex = computeLessonOrderIndex(data.lesson.code, data.lesson.jlpt_level)
  const selection = targetFolderSelection?.trim() || TARGET_FOLDER_AUTO
  const existingLesson = await tx.lesson.findUnique({
    where: { code: data.lesson.code },
    select: { id: true, folderId: true },
  })

  let resolvedFolderId: string | null = null
  let shouldUpdateFolderId = true
  let foldersCreated = 0
  let folderPathLabel: string | null = null

  if (selection !== TARGET_FOLDER_AUTO && selection !== TARGET_FOLDER_ROOT) {
    const label = await getFolderPathLabelById(tx, selection)
    if (!label) {
      throw new Error('Không tìm thấy thư mục đích đã chọn.')
    }
    resolvedFolderId = selection
    folderPathLabel = label
  } else if (selection === TARGET_FOLDER_ROOT) {
    resolvedFolderId = null
    folderPathLabel = null
  } else if (Array.isArray(data.lesson.folder_path) && data.lesson.folder_path.length > 0) {
    const upsertedFolder = await upsertFolderPath(tx, data.lesson.folder_path)
    resolvedFolderId = upsertedFolder.folderId
    foldersCreated = upsertedFolder.createdCount
    folderPathLabel =
      upsertedFolder.pathNames.length > 0 ? upsertedFolder.pathNames.join(' / ') : null
  } else if (data.lesson.folder_path === null) {
    resolvedFolderId = null
    folderPathLabel = null
  } else if (existingLesson) {
    // Re-import JSON cũ ở chế độ __auto__: giữ nguyên folderId hiện có
    shouldUpdateFolderId = false
    resolvedFolderId = existingLesson.folderId
    if (existingLesson.folderId) {
      folderPathLabel = await getFolderPathLabelById(tx, existingLesson.folderId)
    }
  } else {
    resolvedFolderId = null
    folderPathLabel = null
  }

  const lesson = await tx.lesson.upsert({
    where: { code: data.lesson.code },
    create: {
      code: data.lesson.code,
      title: data.lesson.title,
      jlptLevel: data.lesson.jlpt_level,
      orderIndex,
      folderId: resolvedFolderId,
    },
    update: {
      title: data.lesson.title,
      jlptLevel: data.lesson.jlpt_level,
      orderIndex,
      ...(shouldUpdateFolderId ? { folderId: resolvedFolderId } : {}),
    },
  })

  // (b) Upsert Radicals: base radicals first, auto-create missing bases, then variants
  const radicalIdBySymbol = await upsertLessonRadicals(tx, data.kanjis)

  // (c) & (d) Upsert Topics & Kanjis (preserving isLearned & merging relations)
  const { importedChars, kanjiIdByChar, kanjisCreated, kanjisUpdated } = await upsertLessonKanjis(
    tx,
    {
      data,
      lessonId: lesson.id,
      radicalIdBySymbol,
    }
  )

  // (e) Upsert Compounds by word and link existing kanjis with exact position
  const { compoundIdByWord, compoundsCreated, compoundsUpdated } = await upsertLessonCompounds(
    tx,
    data
  )

  // (f) Backfill CompoundKanji across all DB compounds & backfill QuizQuestion soft links
  const { backfilledCompoundLinks, backfilledQuizQuestions } = await backfillLessonLinks(tx, {
    importedChars,
    kanjiIdByChar,
    compoundIdByWord,
  })

  return {
    lessonCode: lesson.code,
    lessonTitle: lesson.title,
    lessonStatus: existingLesson ? 'CẬP NHẬT' : 'MỚI',
    folderPathLabel,
    foldersCreated,
    kanjisCreated,
    kanjisUpdated,
    compoundsCreated,
    compoundsUpdated,
    backfilledCompoundLinks,
    backfilledQuizQuestions,
  }
}

export type LessonImportTransactionRunner = {
  $transaction: <R>(
    fn: (tx: Prisma.TransactionClient) => Promise<R>,
    options?: { maxWait?: number; timeout?: number }
  ) => Promise<R>
}

/**
 * Import an entire validated Kanji lesson inside a single Prisma transaction
 * with merge rules and CompoundKanji / QuizQuestion backfill.
 */
export async function executeLessonImport(
  data: LessonImportData,
  db: LessonImportTransactionRunner = prisma,
  targetFolderSelection: TargetFolderSelection = TARGET_FOLDER_AUTO
): Promise<LessonImportResult> {
  return db.$transaction(
    (tx) => runLessonImportPipeline(tx, data, targetFolderSelection),
    { timeout: 30000 }
  )
}
