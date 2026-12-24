import type { Prisma } from '@/generated/prisma/client'
import { computeLessonOrderIndex } from '@/lib/import/lesson-order'
import type { LessonCompoundInput, LessonImportData } from '@/lib/import/lesson-schema'
import { buildFolderPathMap } from '@/lib/lesson-folders/tree'
import { prisma } from '@/lib/prisma'

import { resolveFolderPathPreview } from './upsert-folder-path'

export type ImportStatusBadge = 'MỚI' | 'CẬP NHẬT'

export type TargetFolderSelection = '__auto__' | '__root__' | string

export type TargetFolderStatus = 'EXISTING' | 'CREATE' | 'KEEP' | 'ROOT' | null

export const TARGET_FOLDER_AUTO = '__auto__' as const
export const TARGET_FOLDER_ROOT = '__root__' as const

export type LessonPreviewKanji = {
  character: string
  hanViet: string
  meaningVi: string
  primaryRadical: string
  radicalCount: number
  compoundCount: number
  topics: string[]
  status: ImportStatusBadge
}

export type LessonPreviewCompound = {
  word: string
  hanViet: string
  meaningVi: string
  parentKanjis: string[]
  status: ImportStatusBadge
}

export type LessonImportPreview = {
  lesson: {
    code: string
    title: string
    jlptLevel: string | null
    orderIndex: number
    status: ImportStatusBadge
    targetFolderLabel: string | null
    targetFolderStatus: TargetFolderStatus
    targetFolderMissingSegments: string[]
  }
  kanjis: LessonPreviewKanji[]
  compounds: LessonPreviewCompound[]
  stats: {
    newKanjis: number
    updatedKanjis: number
    newCompounds: number
    updatedCompounds: number
  }
}

export type CompoundEntry = LessonCompoundInput & {
  parentKanjis: string[]
}

export function collectUniqueCompounds(data: LessonImportData): CompoundEntry[] {
  const byWord = new Map<string, CompoundEntry>()
  for (const kanji of data.kanjis) {
    for (const compound of kanji.compounds) {
      const existing = byWord.get(compound.word)
      if (existing) {
        if (!existing.parentKanjis.includes(kanji.character)) {
          existing.parentKanjis.push(kanji.character)
        }
        existing.han_viet = compound.han_viet
        existing.meaning_vi = compound.meaning_vi
        existing.note = compound.note
      } else {
        byWord.set(compound.word, {
          ...compound,
          parentKanjis: [kanji.character],
        })
      }
    }
  }
  return Array.from(byWord.values())
}

export type LessonPreviewDbClient = Pick<
  Prisma.TransactionClient,
  'lesson' | 'lessonFolder' | 'kanji' | 'compound'
>

function normalizeTargetSelection(value?: TargetFolderSelection): TargetFolderSelection {
  const trimmed = value?.trim()
  return trimmed ? trimmed : TARGET_FOLDER_AUTO
}

async function getFolderPathLabelById(
  db: Pick<Prisma.TransactionClient, 'lessonFolder'>,
  folderId: string
): Promise<string | null> {
  const folders = await db.lessonFolder.findMany({
    select: { id: true, name: true, parentId: true, orderIndex: true },
  })
  const pathMap = buildFolderPathMap(folders)
  const pathNames = pathMap.get(folderId)
  return pathNames && pathNames.length > 0 ? pathNames.join(' / ') : null
}

/**
 * Inspect the database to build a MỚI / CẬP NHẬT preview for a validated lesson payload.
 */
export async function previewLessonImport(
  data: LessonImportData,
  db: LessonPreviewDbClient = prisma,
  targetFolderSelection: TargetFolderSelection = TARGET_FOLDER_AUTO
): Promise<LessonImportPreview> {
  const kanjiChars = data.kanjis.map((k) => k.character)
  const uniqueCompounds = collectUniqueCompounds(data)
  const compoundWords = uniqueCompounds.map((c) => c.word)
  const selection = normalizeTargetSelection(targetFolderSelection)

  const [existingLesson, existingKanjis, existingCompounds] = await Promise.all([
    db.lesson.findUnique({
      where: { code: data.lesson.code },
      select: { id: true, folderId: true },
    }),
    db.kanji.findMany({
      where: { character: { in: kanjiChars } },
      select: { character: true },
    }),
    compoundWords.length > 0
      ? db.compound.findMany({
          where: { word: { in: compoundWords } },
          select: { word: true },
        })
      : Promise.resolve([]),
  ])

  let targetFolderLabel: string | null = null
  let targetFolderStatus: TargetFolderStatus = null
  let targetFolderMissingSegments: string[] = []

  if (selection !== TARGET_FOLDER_AUTO && selection !== TARGET_FOLDER_ROOT) {
    const label = await getFolderPathLabelById(db, selection)
    if (!label) {
      throw new Error('Không tìm thấy thư mục đích đã chọn.')
    }
    targetFolderLabel = label
    targetFolderStatus = 'EXISTING'
  } else if (selection === TARGET_FOLDER_ROOT) {
    targetFolderLabel = null
    targetFolderStatus = 'ROOT'
  } else if (Array.isArray(data.lesson.folder_path) && data.lesson.folder_path.length > 0) {
    const pathPreview = await resolveFolderPathPreview(db, data.lesson.folder_path)
    targetFolderLabel = pathPreview.pathLabel || null
    targetFolderStatus = pathPreview.missingSegments.length > 0 ? 'CREATE' : 'EXISTING'
    targetFolderMissingSegments = pathPreview.missingSegments
  } else if (data.lesson.folder_path === null) {
    targetFolderLabel = null
    targetFolderStatus = 'ROOT'
  } else if (existingLesson) {
    targetFolderStatus = 'KEEP'
    if (existingLesson.folderId) {
      targetFolderLabel = await getFolderPathLabelById(db, existingLesson.folderId)
    }
  } else {
    targetFolderLabel = null
    targetFolderStatus = 'ROOT'
  }

  const existingKanjiSet = new Set(existingKanjis.map((k) => k.character))
  const existingCompoundSet = new Set(existingCompounds.map((c) => c.word))

  const kanjis: LessonPreviewKanji[] = data.kanjis.map((k) => {
    const primary = k.radicals.find((r) => r.is_primary)
    return {
      character: k.character,
      hanViet: k.han_viet,
      meaningVi: k.meaning_vi,
      primaryRadical: primary ? `${primary.symbol} (${primary.name_vi})` : '—',
      radicalCount: k.radicals.length,
      compoundCount: k.compounds.length,
      topics: k.topics,
      status: existingKanjiSet.has(k.character) ? 'CẬP NHẬT' : 'MỚI',
    }
  })

  const compounds: LessonPreviewCompound[] = uniqueCompounds.map((c) => ({
    word: c.word,
    hanViet: c.han_viet,
    meaningVi: c.meaning_vi,
    parentKanjis: c.parentKanjis,
    status: existingCompoundSet.has(c.word) ? 'CẬP NHẬT' : 'MỚI',
  }))

  const newKanjis = kanjis.filter((k) => k.status === 'MỚI').length
  const newCompounds = compounds.filter((c) => c.status === 'MỚI').length

  return {
    lesson: {
      code: data.lesson.code,
      title: data.lesson.title,
      jlptLevel: data.lesson.jlpt_level,
      orderIndex: computeLessonOrderIndex(data.lesson.code, data.lesson.jlpt_level),
      status: existingLesson ? 'CẬP NHẬT' : 'MỚI',
      targetFolderLabel,
      targetFolderStatus,
      targetFolderMissingSegments,
    },
    kanjis,
    compounds,
    stats: {
      newKanjis,
      updatedKanjis: kanjis.length - newKanjis,
      newCompounds,
      updatedCompounds: compounds.length - newCompounds,
    },
  }
}
