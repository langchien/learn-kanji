import type { Prisma } from '@/generated/prisma/client'

export type BackfillLessonLinksParams = {
  importedChars: readonly string[]
  kanjiIdByChar: ReadonlyMap<string, string>
  compoundIdByWord: ReadonlyMap<string, string>
}

export type BackfillLessonLinksResult = {
  backfilledCompoundLinks: number
  backfilledQuizQuestions: number
}

/**
 * Step (f): Always executed at the end of the lesson import transaction to backfill
 * `CompoundKanji` across all existing compounds in the database and link unmatched
 * `QuizQuestion` soft references (`targetKanjiId` / `targetCompoundId`).
 */
export async function backfillLessonLinks(
  tx: Prisma.TransactionClient,
  params: BackfillLessonLinksParams
): Promise<BackfillLessonLinksResult> {
  const { importedChars, kanjiIdByChar, compoundIdByWord } = params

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
    backfilledCompoundLinks,
    backfilledQuizQuestions,
  }
}
