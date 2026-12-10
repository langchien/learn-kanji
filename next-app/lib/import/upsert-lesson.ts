import { prisma } from "@/lib/prisma"
import { computeLessonOrderIndex } from "./lesson-order"
import type {
  LessonCompoundInput,
  LessonImportData,
  LessonRadicalInput,
} from "./lesson-schema"

export type ImportStatusBadge = "MỚI" | "CẬP NHẬT"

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

export type LessonImportResult = {
  lessonCode: string
  lessonTitle: string
  lessonStatus: ImportStatusBadge
  kanjisCreated: number
  kanjisUpdated: number
  compoundsCreated: number
  compoundsUpdated: number
  backfilledCompoundLinks: number
  backfilledQuizQuestions: number
}

type CompoundEntry = LessonCompoundInput & {
  parentKanjis: string[]
}

function collectUniqueCompounds(data: LessonImportData): CompoundEntry[] {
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

/**
 * Inspect the database to build a MỚI / CẬP NHẬT preview for a validated lesson payload.
 */
export async function previewLessonImport(
  data: LessonImportData
): Promise<LessonImportPreview> {
  const kanjiChars = data.kanjis.map((k) => k.character)
  const uniqueCompounds = collectUniqueCompounds(data)
  const compoundWords = uniqueCompounds.map((c) => c.word)

  const [existingLesson, existingKanjis, existingCompounds] = await Promise.all(
    [
      prisma.lesson.findUnique({
        where: { code: data.lesson.code },
        select: { id: true },
      }),
      prisma.kanji.findMany({
        where: { character: { in: kanjiChars } },
        select: { character: true },
      }),
      compoundWords.length > 0
        ? prisma.compound.findMany({
            where: { word: { in: compoundWords } },
            select: { word: true },
          })
        : Promise.resolve([]),
    ]
  )

  const existingKanjiSet = new Set(existingKanjis.map((k) => k.character))
  const existingCompoundSet = new Set(existingCompounds.map((c) => c.word))

  const kanjis: LessonPreviewKanji[] = data.kanjis.map((k) => {
    const primary = k.radicals.find((r) => r.is_primary)
    return {
      character: k.character,
      hanViet: k.han_viet,
      meaningVi: k.meaning_vi,
      primaryRadical: primary
        ? `${primary.symbol} (${primary.name_vi})`
        : "—",
      radicalCount: k.radicals.length,
      compoundCount: k.compounds.length,
      topics: k.topics,
      status: existingKanjiSet.has(k.character) ? "CẬP NHẬT" : "MỚI",
    }
  })

  const compounds: LessonPreviewCompound[] = uniqueCompounds.map((c) => ({
    word: c.word,
    hanViet: c.han_viet,
    meaningVi: c.meaning_vi,
    parentKanjis: c.parentKanjis,
    status: existingCompoundSet.has(c.word) ? "CẬP NHẬT" : "MỚI",
  }))

  const newKanjis = kanjis.filter((k) => k.status === "MỚI").length
  const newCompounds = compounds.filter((c) => c.status === "MỚI").length

  return {
    lesson: {
      code: data.lesson.code,
      title: data.lesson.title,
      jlptLevel: data.lesson.jlpt_level,
      orderIndex: computeLessonOrderIndex(
        data.lesson.code,
        data.lesson.jlpt_level
      ),
      status: existingLesson ? "CẬP NHẬT" : "MỚI",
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

/**
 * Import an entire validated Kanji lesson inside a single Prisma transaction
 * with merge rules and CompoundKanji / QuizQuestion backfill.
 */
export async function executeLessonImport(
  data: LessonImportData
): Promise<LessonImportResult> {
  return prisma.$transaction(
    async (tx) => {
      // (a) Upsert Lesson by code
      const orderIndex = computeLessonOrderIndex(
        data.lesson.code,
        data.lesson.jlpt_level
      )
      const existingLesson = await tx.lesson.findUnique({
        where: { code: data.lesson.code },
        select: { id: true },
      })
      const lesson = await tx.lesson.upsert({
        where: { code: data.lesson.code },
        create: {
          code: data.lesson.code,
          title: data.lesson.title,
          jlptLevel: data.lesson.jlpt_level,
          orderIndex,
        },
        update: {
          title: data.lesson.title,
          jlptLevel: data.lesson.jlpt_level,
          orderIndex,
        },
      })

      // (b) Upsert Radicals: base radicals first, auto-create missing bases, then variants
      const radicalMap = new Map<string, LessonRadicalInput>()
      for (const kanji of data.kanjis) {
        for (const rad of kanji.radicals) {
          const prev = radicalMap.get(rad.symbol)
          if (!prev) {
            radicalMap.set(rad.symbol, { ...rad })
          } else {
            radicalMap.set(rad.symbol, {
              ...rad,
              variant_of: rad.variant_of ?? prev.variant_of,
            })
          }
        }
      }

      const baseRadicals: LessonRadicalInput[] = []
      const variantRadicals: LessonRadicalInput[] = []
      for (const rad of radicalMap.values()) {
        if (rad.variant_of) {
          variantRadicals.push(rad)
        } else {
          baseRadicals.push(rad)
        }
      }

      const radicalIdBySymbol = new Map<string, string>()

      for (const rad of baseRadicals) {
        const upserted = await tx.radical.upsert({
          where: { symbol: rad.symbol },
          create: {
            symbol: rad.symbol,
            nameVi: rad.name_vi,
            meaningVi: rad.meaning_vi,
          },
          update: {
            nameVi: rad.name_vi,
            meaningVi: rad.meaning_vi,
          },
          select: { id: true, symbol: true },
        })
        radicalIdBySymbol.set(upserted.symbol, upserted.id)
      }

      for (const variant of variantRadicals) {
        const baseSymbol = variant.variant_of!
        if (!radicalIdBySymbol.has(baseSymbol)) {
          const existingBase = await tx.radical.findUnique({
            where: { symbol: baseSymbol },
            select: { id: true },
          })
          if (existingBase) {
            radicalIdBySymbol.set(baseSymbol, existingBase.id)
          } else {
            const createdBase = await tx.radical.create({
              data: {
                symbol: baseSymbol,
                nameVi: variant.name_vi,
                meaningVi: variant.meaning_vi,
              },
              select: { id: true },
            })
            radicalIdBySymbol.set(baseSymbol, createdBase.id)
          }
        }
      }

      for (const variant of variantRadicals) {
        const variantOfId = radicalIdBySymbol.get(variant.variant_of!) ?? null
        const upserted = await tx.radical.upsert({
          where: { symbol: variant.symbol },
          create: {
            symbol: variant.symbol,
            nameVi: variant.name_vi,
            meaningVi: variant.meaning_vi,
            variantOfId,
          },
          update: {
            nameVi: variant.name_vi,
            meaningVi: variant.meaning_vi,
            variantOfId,
          },
          select: { id: true, symbol: true },
        })
        radicalIdBySymbol.set(upserted.symbol, upserted.id)
      }

      // (c) Upsert Topics by name
      const uniqueTopics = Array.from(
        new Set(data.kanjis.flatMap((k) => k.topics))
      )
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
      const existingKanjiByChar = new Map(
        existingKanjis.map((k) => [k.character, k])
      )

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
              lessonId: lesson.id,
              kanjiId: upsertedKanji.id,
            },
          },
          create: {
            lessonId: lesson.id,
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

      // (e) Upsert Compounds by word and link existing kanjis with exact position
      const uniqueCompounds = collectUniqueCompounds(data)
      const compoundWords = uniqueCompounds.map((c) => c.word)

      const existingCompounds =
        compoundWords.length > 0
          ? await tx.compound.findMany({
              where: { word: { in: compoundWords } },
              select: { word: true },
            })
          : []
      const existingCompoundWords = new Set(
        existingCompounds.map((c) => c.word)
      )

      const allCompoundChars = Array.from(
        new Set(uniqueCompounds.flatMap((c) => Array.from(c.word)))
      )
      const knownKanjisForCompounds =
        allCompoundChars.length > 0
          ? await tx.kanji.findMany({
              where: { character: { in: allCompoundChars } },
              select: { id: true, character: true },
            })
          : []
      const knownKanjiIdByChar = new Map(
        knownKanjisForCompounds.map((k) => [k.character, k.id])
      )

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
            (
              item
            ): item is { compoundId: string; kanjiId: string; position: number } =>
              item !== null
          )

        if (links.length > 0) {
          await tx.compoundKanji.createMany({
            data: links,
            skipDuplicates: true,
          })
        }
      }

      // (f) Backfill CompoundKanji across all DB compounds & backfill QuizQuestion soft links
      let backfilledCompoundLinks = 0
      if (importedChars.length > 0) {
        const matchingCompounds = await tx.compound.findMany({
          where: {
            OR: importedChars.map((ch) => ({
              word: { contains: ch },
            })),
          },
          select: { id: true, word: true },
        })

        const backfillLinks: {
          compoundId: string
          kanjiId: string
          position: number
        }[] = []

        for (const comp of matchingCompounds) {
          const chars = Array.from(comp.word)
          for (let position = 0; position < chars.length; position++) {
            const kanjiId = kanjiIdByChar.get(chars[position])
            if (kanjiId) {
              backfillLinks.push({
                compoundId: comp.id,
                kanjiId,
                position,
              })
            }
          }
        }

        if (backfillLinks.length > 0) {
          const res = await tx.compoundKanji.createMany({
            data: backfillLinks,
            skipDuplicates: true,
          })
          backfilledCompoundLinks = res.count
        }
      }

      let backfilledQuizQuestions = 0
      for (const [char, kanjiId] of kanjiIdByChar.entries()) {
        const res = await tx.quizQuestion.updateMany({
          where: {
            targetKanjiId: null,
            targetKanjiChar: char,
          },
          data: { targetKanjiId: kanjiId },
        })
        backfilledQuizQuestions += res.count
      }

      for (const [word, compoundId] of compoundIdByWord.entries()) {
        const res = await tx.quizQuestion.updateMany({
          where: {
            targetCompoundId: null,
            targetCompoundWord: word,
          },
          data: { targetCompoundId: compoundId },
        })
        backfilledQuizQuestions += res.count
      }

      return {
        lessonCode: lesson.code,
        lessonTitle: lesson.title,
        lessonStatus: existingLesson ? "CẬP NHẬT" : "MỚI",
        kanjisCreated,
        kanjisUpdated,
        compoundsCreated,
        compoundsUpdated,
        backfilledCompoundLinks,
        backfilledQuizQuestions,
      }
    },
    { timeout: 30000 }
  )
}
