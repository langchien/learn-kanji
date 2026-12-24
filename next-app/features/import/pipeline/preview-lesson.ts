import type { Prisma } from '@/generated/prisma/client'
import { computeLessonOrderIndex } from '@/lib/import/lesson-order'
import type { LessonCompoundInput, LessonImportData } from '@/lib/import/lesson-schema'
import { prisma } from '@/lib/prisma'

export type ImportStatusBadge = 'MỚI' | 'CẬP NHẬT'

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

export type LessonPreviewDbClient = Pick<Prisma.TransactionClient, 'lesson' | 'kanji' | 'compound'>

/**
 * Inspect the database to build a MỚI / CẬP NHẬT preview for a validated lesson payload.
 */
export async function previewLessonImport(
  data: LessonImportData,
  db: LessonPreviewDbClient = prisma
): Promise<LessonImportPreview> {
  const kanjiChars = data.kanjis.map((k) => k.character)
  const uniqueCompounds = collectUniqueCompounds(data)
  const compoundWords = uniqueCompounds.map((c) => c.word)

  const [existingLesson, existingKanjis, existingCompounds] = await Promise.all([
    db.lesson.findUnique({
      where: { code: data.lesson.code },
      select: { id: true },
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
