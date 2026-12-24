import type { Prisma } from '@/generated/prisma/client'
import type { LessonImportData } from '@/lib/import/lesson-schema'

export type UpsertLessonKanjisParams = {
  data: LessonImportData
  lessonId: string
  radicalIdBySymbol: ReadonlyMap<string, string>
}

export type UpsertLessonKanjisResult = {
  importedChars: string[]
  kanjiIdByChar: Map<string, string>
  kanjisCreated: number
  kanjisUpdated: number
}

/**
 * Steps (c) & (d): Upsert Topics by name, then upsert all Kanjis by `character`
 * (NEVER touching `isLearned`) and merge `similarKanjis`, `LessonKanji`, `KanjiTopic`,
 * and `KanjiRadical`.
 */
export async function upsertLessonKanjis(
  tx: Prisma.TransactionClient,
  params: UpsertLessonKanjisParams
): Promise<UpsertLessonKanjisResult> {
  const { data, lessonId, radicalIdBySymbol } = params

  // (c) Upsert Topics by name
  const uniqueTopics = Array.from(new Set(data.kanjis.flatMap((k) => k.topics)))
  const topicIdByName = new Map<string, string>()
  for (const name of uniqueTopics) {
    const topic = await tx.topic.upsert({
      where: { name },
      create: { name },
      update: {},
      select: { id: true, name: true },
    })
    topicIdByName.set(topic.name, topic.id)
  }

  // (d) Upsert ALL Kanjis first by character (preserving isLearned & merging relations)
  const importedChars = data.kanjis.map((k) => k.character)
  const existingKanjis = await tx.kanji.findMany({
    where: { character: { in: importedChars } },
    select: { id: true, character: true, similarKanjis: true },
  })
  const existingKanjiByChar = new Map(existingKanjis.map((k) => [k.character, k]))

  const kanjiIdByChar = new Map<string, string>()
  let kanjisCreated = 0
  let kanjisUpdated = 0

  for (let idx = 0; idx < data.kanjis.length; idx++) {
    const k = data.kanjis[idx]
    const existing = existingKanjiByChar.get(k.character)

    const mergedSimilar = Array.from(
      new Set([...(existing?.similarKanjis ?? []), ...k.similar_kanjis])
    ).filter((ch) => ch !== k.character)

    const upsertedKanji = await tx.kanji.upsert({
      where: { character: k.character },
      create: {
        character: k.character,
        hanViet: k.han_viet,
        meaningVi: k.meaning_vi,
        mnemonic: k.mnemonic,
        jlptLevel: data.lesson.jlpt_level,
        similarKanjis: mergedSimilar,
      },
      update: {
        hanViet: k.han_viet,
        meaningVi: k.meaning_vi,
        mnemonic: k.mnemonic,
        jlptLevel: data.lesson.jlpt_level,
        similarKanjis: mergedSimilar,
      },
      select: { id: true },
    })

    if (existing) {
      kanjisUpdated++
    } else {
      kanjisCreated++
    }

    kanjiIdByChar.set(k.character, upsertedKanji.id)

    await tx.lessonKanji.upsert({
      where: {
        lessonId_kanjiId: {
          lessonId,
          kanjiId: upsertedKanji.id,
        },
      },
      create: {
        lessonId,
        kanjiId: upsertedKanji.id,
        orderIndex: idx,
      },
      update: {
        orderIndex: idx,
      },
    })

    if (k.topics.length > 0) {
      await tx.kanjiTopic.createMany({
        data: k.topics.map((topicName) => ({
          kanjiId: upsertedKanji.id,
          topicId: topicIdByName.get(topicName)!,
        })),
        skipDuplicates: true,
      })
    }

    await tx.kanjiRadical.updateMany({
      where: { kanjiId: upsertedKanji.id },
      data: { isPrimary: false },
    })

    const dedupedRadicals = new Map<string, boolean>()
    for (const r of k.radicals) {
      const prevPrimary = dedupedRadicals.get(r.symbol) ?? false
      dedupedRadicals.set(r.symbol, prevPrimary || r.is_primary)
    }

    for (const [symbol, isPrimary] of dedupedRadicals.entries()) {
      const radicalId = radicalIdBySymbol.get(symbol)!
      await tx.kanjiRadical.upsert({
        where: {
          kanjiId_radicalId: {
            kanjiId: upsertedKanji.id,
            radicalId,
          },
        },
        create: {
          kanjiId: upsertedKanji.id,
          radicalId,
          isPrimary,
        },
        update: {
          isPrimary,
        },
      })
    }
  }

  return {
    importedChars,
    kanjiIdByChar,
    kanjisCreated,
    kanjisUpdated,
  }
}
