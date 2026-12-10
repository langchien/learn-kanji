import { prisma } from "@/lib/prisma"
import type {
  QuizSetImportData,
  QuizValidationIssue,
} from "./quiz-set-schema"

export type QuizQuestionMatchStatus = "Đã khớp kho" | "Chưa có trong kho"

export type QuizQuestionPreview = {
  index: number
  prompt: string
  hint: string | null
  targetLabel: string | null
  targetType: "KANJI" | "COMPOUND" | null
  matchStatus: QuizQuestionMatchStatus
}

export type QuizSetImportPreview = {
  title: string
  description: string | null
  lessonCode: string | null
  lessonTitle: string | null
  tags: string[]
  questions: QuizQuestionPreview[]
  dbErrors: QuizValidationIssue[]
  dbWarnings: QuizValidationIssue[]
  stats: {
    totalQuestions: number
    matchedCount: number
    unmatchedCount: number
  }
}

export type QuizSetImportResult = {
  quizSetId: string
  title: string
  lessonCode: string | null
  questionCount: number
  matchedCount: number
}

/**
 * Check lesson_code existence and match target_kanji / target_compound against the DB.
 */
export async function previewQuizSetImport(
  data: QuizSetImportData
): Promise<QuizSetImportPreview> {
  const dbErrors: QuizValidationIssue[] = []
  const dbWarnings: QuizValidationIssue[] = []

  const targetKanjis = Array.from(
    new Set(
      data.questions
        .map((q) => q.target_kanji)
        .filter((v): v is string => v !== null && v.length > 0)
    )
  )
  const targetCompounds = Array.from(
    new Set(
      data.questions
        .map((q) => q.target_compound)
        .filter((v): v is string => v !== null && v.length > 0)
    )
  )

  const [lesson, matchedKanjis, matchedCompounds] = await Promise.all([
    data.lesson_code
      ? prisma.lesson.findUnique({
          where: { code: data.lesson_code },
          select: { id: true, code: true, title: true },
        })
      : Promise.resolve(null),
    targetKanjis.length > 0
      ? prisma.kanji.findMany({
          where: { character: { in: targetKanjis } },
          select: { id: true, character: true },
        })
      : Promise.resolve([]),
    targetCompounds.length > 0
      ? prisma.compound.findMany({
          where: { word: { in: targetCompounds } },
          select: { id: true, word: true },
        })
      : Promise.resolve([]),
  ])

  if (data.lesson_code && !lesson) {
    dbErrors.push({
      path: "lesson_code",
      message: `Mã bài học "${data.lesson_code}" chưa tồn tại trong cơ sở dữ liệu.`,
    })
  }

  const kanjiSet = new Set(matchedKanjis.map((k) => k.character))
  const compoundSet = new Set(matchedCompounds.map((c) => c.word))

  const questions: QuizQuestionPreview[] = data.questions.map((q, idx) => {
    const qPath = `questions[${idx}]`
    if (q.target_kanji) {
      const matched = kanjiSet.has(q.target_kanji)
      if (!matched) {
        dbWarnings.push({
          path: `${qPath}.target_kanji`,
          message: `Chữ Hán "${q.target_kanji}" chưa có trong kho. Bộ đề vẫn lưu được nhưng sẽ tự liên kết Sổ từ sai sau khi chữ này được import.`,
        })
      }
      return {
        index: idx + 1,
        prompt: q.prompt,
        hint: q.hint,
        targetLabel: q.target_kanji,
        targetType: "KANJI",
        matchStatus: matched ? "Đã khớp kho" : "Chưa có trong kho",
      }
    }

    if (q.target_compound) {
      const matched = compoundSet.has(q.target_compound)
      if (!matched) {
        dbWarnings.push({
          path: `${qPath}.target_compound`,
          message: `Từ ghép "${q.target_compound}" chưa có trong kho. Bộ đề vẫn lưu được nhưng sẽ tự liên kết Sổ từ sai sau khi từ này được import.`,
        })
      }
      return {
        index: idx + 1,
        prompt: q.prompt,
        hint: q.hint,
        targetLabel: q.target_compound,
        targetType: "COMPOUND",
        matchStatus: matched ? "Đã khớp kho" : "Chưa có trong kho",
      }
    }

    return {
      index: idx + 1,
      prompt: q.prompt,
      hint: q.hint,
      targetLabel: null,
      targetType: null,
      matchStatus: "Chưa có trong kho",
    }
  })

  const matchedCount = questions.filter(
    (q) => q.matchStatus === "Đã khớp kho"
  ).length

  return {
    title: data.title,
    description: data.description,
    lessonCode: data.lesson_code,
    lessonTitle: lesson?.title ?? null,
    tags: data.tags,
    questions,
    dbErrors,
    dbWarnings,
    stats: {
      totalQuestions: questions.length,
      matchedCount,
      unmatchedCount: questions.length - matchedCount,
    },
  }
}

/**
 * Persist a validated Gemini Quiz Set and its questions inside a Prisma transaction.
 */
export async function executeQuizSetImport(
  data: QuizSetImportData
): Promise<QuizSetImportResult> {
  return prisma.$transaction(
    async (tx) => {
      let lessonId: string | null = null
      if (data.lesson_code) {
        const lesson = await tx.lesson.findUnique({
          where: { code: data.lesson_code },
          select: { id: true },
        })
        if (!lesson) {
          throw new Error(
            `Mã bài học "${data.lesson_code}" chưa tồn tại trong cơ sở dữ liệu.`
          )
        }
        lessonId = lesson.id
      }

      const targetKanjis = Array.from(
        new Set(
          data.questions
            .map((q) => q.target_kanji)
            .filter((v): v is string => v !== null && v.length > 0)
        )
      )
      const targetCompounds = Array.from(
        new Set(
          data.questions
            .map((q) => q.target_compound)
            .filter((v): v is string => v !== null && v.length > 0)
        )
      )

      const [matchedKanjis, matchedCompounds] = await Promise.all([
        targetKanjis.length > 0
          ? tx.kanji.findMany({
              where: { character: { in: targetKanjis } },
              select: { id: true, character: true },
            })
          : Promise.resolve([]),
        targetCompounds.length > 0
          ? tx.compound.findMany({
              where: { word: { in: targetCompounds } },
              select: { id: true, word: true },
            })
          : Promise.resolve([]),
      ])

      const kanjiIdByChar = new Map(
        matchedKanjis.map((k) => [k.character, k.id])
      )
      const compoundIdByWord = new Map(
        matchedCompounds.map((c) => [c.word, c.id])
      )

      let matchedCount = 0
      const questionRecords = data.questions.map((q, idx) => {
        const targetKanjiId = q.target_kanji
          ? (kanjiIdByChar.get(q.target_kanji) ?? null)
          : null
        const targetCompoundId = q.target_compound
          ? (compoundIdByWord.get(q.target_compound) ?? null)
          : null

        if (targetKanjiId || targetCompoundId) {
          matchedCount++
        }

        return {
          orderIndex: idx,
          prompt: q.prompt,
          hint: q.hint,
          options: q.options,
          targetKanjiChar: q.target_kanji,
          targetCompoundWord: q.target_compound,
          targetKanjiId,
          targetCompoundId,
        }
      })

      const quizSet = await tx.quizSet.create({
        data: {
          title: data.title,
          description: data.description,
          lessonId,
          tags: data.tags,
          questions: {
            create: questionRecords,
          },
        },
        select: { id: true, title: true },
      })

      return {
        quizSetId: quizSet.id,
        title: quizSet.title,
        lessonCode: data.lesson_code,
        questionCount: questionRecords.length,
        matchedCount,
      }
    },
    { timeout: 30000 }
  )
}
