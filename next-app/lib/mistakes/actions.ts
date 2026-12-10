"use server"

import { revalidatePath } from "next/cache"

import { prisma } from "@/lib/prisma"

export interface RecordMistakeInput {
  itemType: "KANJI" | "COMPOUND"
  kanjiId?: string
  compoundId?: string
}

export async function recordMistake(input: RecordMistakeInput) {
  const now = new Date()

  if (input.itemType === "KANJI") {
    const kanjiId = input.kanjiId?.trim()
    if (!kanjiId || input.compoundId) {
      throw new Error(
        "Mục lỗi KANJI phải có đúng kanjiId và không có compoundId."
      )
    }

    const row = await prisma.mistakeBank.upsert({
      where: { kanjiId },
      create: {
        itemType: "KANJI",
        kanjiId,
        wrongCount: 1,
        lastWrongAt: now,
        status: "ACTIVE",
      },
      update: {
        wrongCount: { increment: 1 },
        lastWrongAt: now,
        status: "ACTIVE",
      },
      select: {
        id: true,
        wrongCount: true,
      },
    })

    revalidatePath("/mistakes")
    revalidatePath("/quiz")
    return { ok: true as const, id: row.id, wrongCount: row.wrongCount }
  }

  const compoundId = input.compoundId?.trim()
  if (!compoundId || input.kanjiId) {
    throw new Error(
      "Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId."
    )
  }

  const row = await prisma.mistakeBank.upsert({
    where: { compoundId },
    create: {
      itemType: "COMPOUND",
      compoundId,
      wrongCount: 1,
      lastWrongAt: now,
      status: "ACTIVE",
    },
    update: {
      wrongCount: { increment: 1 },
      lastWrongAt: now,
      status: "ACTIVE",
    },
    select: {
      id: true,
      wrongCount: true,
    },
  })

  revalidatePath("/mistakes")
  revalidatePath("/quiz")
  return { ok: true as const, id: row.id, wrongCount: row.wrongCount }
}

export async function markMistakesMastered(ids: string[]) {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter(Boolean))
  )
  if (uniqueIds.length === 0) {
    return { ok: true as const, count: 0 }
  }

  const result = await prisma.mistakeBank.updateMany({
    where: {
      id: { in: uniqueIds },
    },
    data: {
      status: "MASTERED",
    },
  })

  revalidatePath("/mistakes")
  revalidatePath("/quiz")
  return { ok: true as const, count: result.count }
}
