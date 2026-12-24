import type { Prisma } from '@/generated/prisma/client'
import type { LessonImportData } from '@/lib/import/lesson-schema'

import { collectUniqueCompounds } from './preview-lesson'

export type UpsertLessonCompoundsResult = {
  compoundIdByWord: Map<string, string>
  compoundsCreated: number
  compoundsUpdated: number
}

/**
 * Step (e): Upsert Compounds by `word` and link all known Kanjis in the database
 * with exact character `position`.
 */
export async function upsertLessonCompounds(
  tx: Prisma.TransactionClient,
  data: LessonImportData
): Promise<UpsertLessonCompoundsResult> {
  const uniqueCompounds = collectUniqueCompounds(data)
  const compoundWords = uniqueCompounds.map((c) => c.word)

  const existingCompounds =
    compoundWords.length > 0
      ? await tx.compound.findMany({
          where: { word: { in: compoundWords } },
          select: { word: true },
        })
      : []
  const existingCompoundWords = new Set(existingCompounds.map((c) => c.word))

  const allCompoundChars = Array.from(new Set(uniqueCompounds.flatMap((c) => Array.from(c.word))))
  const knownKanjisForCompounds =
    allCompoundChars.length > 0
      ? await tx.kanji.findMany({
          where: { character: { in: allCompoundChars } },
          select: { id: true, character: true },
        })
      : []
  const knownKanjiIdByChar = new Map(knownKanjisForCompounds.map((k) => [k.character, k.id]))

  const compoundIdByWord = new Map<string, string>()
  let compoundsCreated = 0
  let compoundsUpdated = 0

  for (const c of uniqueCompounds) {
    const upsertedCompound = await tx.compound.upsert({
      where: { word: c.word },
      create: {
        word: c.word,
        hanViet: c.han_viet,
        meaningVi: c.meaning_vi,
        note: c.note,
      },
      update: {
        hanViet: c.han_viet,
        meaningVi: c.meaning_vi,
        note: c.note,
      },
      select: { id: true },
    })

    if (existingCompoundWords.has(c.word)) {
      compoundsUpdated++
    } else {
      compoundsCreated++
    }

    compoundIdByWord.set(c.word, upsertedCompound.id)

    const wordChars = Array.from(c.word)
    const links = wordChars
      .map((ch, position) => {
        const kanjiId = knownKanjiIdByChar.get(ch)
        return kanjiId
          ? {
              compoundId: upsertedCompound.id,
              kanjiId,
              position,
            }
          : null
      })
      .filter(
        (item): item is { compoundId: string; kanjiId: string; position: number } => item !== null
      )

    if (links.length > 0) {
      await tx.compoundKanji.createMany({
        data: links,
        skipDuplicates: true,
      })
    }
  }

  return {
    compoundIdByWord,
    compoundsCreated,
    compoundsUpdated,
  }
}
