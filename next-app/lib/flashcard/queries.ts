import { prisma } from "@/lib/prisma"
import { loadQuizWorkspaceData } from "@/lib/quiz/queries"
import { filterQuizScope, type ScopeFilterParams } from "@/lib/quiz/scope"

import { isDue } from "./srs"
import type {
  FlashcardDeckMode,
  FlashcardItem,
  FlashcardItemFilter,
  FlashcardSrsState,
  FlashcardStats,
  GetFlashcardDeckParams,
} from "./types"

export type {
  FlashcardDeckMode,
  FlashcardItemFilter,
  FlashcardStats,
  GetFlashcardDeckParams,
}

function mapRowToSrsState(row: {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  dueAt: Date
  lastReviewedAt: Date | null
}): FlashcardSrsState {
  return {
    ease: row.ease,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    lapses: row.lapses,
    dueAt: row.dueAt.toISOString(),
    lastReviewedAt: row.lastReviewedAt
      ? row.lastReviewedAt.toISOString()
      : null,
  }
}

function shuffleItems<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

/**
 * Lấy bộ thẻ Flashcard từ chữ Hán đã học + từ ghép gắn với chữ Hán đã học,
 * kèm trạng thái SRS hiện tại (nếu đã từng ôn).
 *
 * - `mode = "due"`: thẻ đến hạn (ưu tiên quá hạn lâu nhất trước) + thẻ mới chưa từng ôn.
 * - `mode = "all"`: toàn bộ thẻ trong phạm vi, xáo trộn ngẫu nhiên.
 */
export async function getFlashcardDeck(
  params: GetFlashcardDeckParams
): Promise<FlashcardItem[]> {
  const scope: ScopeFilterParams = params.scope ?? { source: "all" }
  const filter: FlashcardItemFilter = params.filter ?? "all"
  const now = new Date()

  const workspace = await loadQuizWorkspaceData({
    onlyLearned: true,
    includeQuizSets: false,
  })

  const scoped = filterQuizScope(workspace.kanjis, workspace.compounds, scope)
  const kanjis = filter === "compound" ? [] : scoped.kanjis
  const compounds = filter === "kanji" ? [] : scoped.compounds

  if (kanjis.length === 0 && compounds.length === 0) {
    return []
  }

  const orClauses: Array<
    { kanjiId: { in: string[] } } | { compoundId: { in: string[] } }
  > = []
  if (kanjis.length > 0) {
    orClauses.push({ kanjiId: { in: kanjis.map((k) => k.id) } })
  }
  if (compounds.length > 0) {
    orClauses.push({ compoundId: { in: compounds.map((c) => c.id) } })
  }

  const srsRows = await prisma.flashcardSrs.findMany({
    where: { OR: orClauses },
  })

  const kanjiSrsMap = new Map<string, FlashcardSrsState>()
  const compoundSrsMap = new Map<string, FlashcardSrsState>()
  for (const row of srsRows) {
    const state = mapRowToSrsState(row)
    if (row.kanjiId) {
      kanjiSrsMap.set(row.kanjiId, state)
    } else if (row.compoundId) {
      compoundSrsMap.set(row.compoundId, state)
    }
  }

  const cards: FlashcardItem[] = []
  for (const kanji of kanjis) {
    cards.push({
      key: `kanji-${kanji.id}`,
      itemType: "KANJI",
      kanji,
      srs: kanjiSrsMap.get(kanji.id) ?? null,
    })
  }
  for (const compound of compounds) {
    cards.push({
      key: `compound-${compound.id}`,
      itemType: "COMPOUND",
      compound,
      srs: compoundSrsMap.get(compound.id) ?? null,
    })
  }

  let ordered: FlashcardItem[]
  if (params.mode === "due") {
    const dueReviewed: FlashcardItem[] = []
    const brandNew: FlashcardItem[] = []

    for (const card of cards) {
      if (!card.srs) {
        brandNew.push(card)
      } else if (isDue(card.srs, now)) {
        dueReviewed.push(card)
      }
    }

    dueReviewed.sort(
      (a, b) =>
        new Date(a.srs!.dueAt).getTime() - new Date(b.srs!.dueAt).getTime()
    )

    ordered = [...dueReviewed, ...brandNew]
  } else {
    ordered = shuffleItems(cards)
  }

  const limit = params.limit
  if (typeof limit === "number" && Number.isFinite(limit) && limit > 0) {
    return ordered.slice(0, Math.floor(limit))
  }

  return ordered
}

/**
 * Thống kê tổng quan SRS trên toàn bộ chữ Hán đã học + từ ghép liên kết:
 * - `dueCount`: số thẻ đã từng ôn và hiện đã đến hạn (`dueAt <= now`)
 * - `newCount`: số thẻ chưa từng ôn lần nào
 * - `learnedTotal`: tổng số thẻ hợp lệ từ nguồn đã học
 * (Tổng thẻ cần ôn trong chế độ "due" = `dueCount + newCount`)
 */
export async function getFlashcardStats(): Promise<FlashcardStats> {
  const now = new Date()

  const eligibleSrsWhere = {
    OR: [
      { itemType: "KANJI" as const, kanji: { isLearned: true } },
      {
        itemType: "COMPOUND" as const,
        compound: {
          kanjis: {
            some: {
              kanji: {
                isLearned: true,
              },
            },
          },
        },
      },
    ],
  }

  const [learnedKanjis, reviewableCompounds, reviewedCount, dueCount] =
    await Promise.all([
      prisma.kanji.count({ where: { isLearned: true } }),
      prisma.compound.count({
        where: {
          kanjis: {
            some: {
              kanji: {
                isLearned: true,
              },
            },
          },
        },
      }),
      prisma.flashcardSrs.count({ where: eligibleSrsWhere }),
      prisma.flashcardSrs.count({
        where: {
          AND: [eligibleSrsWhere, { dueAt: { lte: now } }],
        },
      }),
    ])

  const learnedTotal = learnedKanjis + reviewableCompounds
  const newCount = Math.max(0, learnedTotal - reviewedCount)

  return {
    dueCount,
    newCount,
    learnedTotal,
  }
}
