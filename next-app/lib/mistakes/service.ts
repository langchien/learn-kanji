import type { Prisma } from '@/generated/prisma/client'

export type UpsertMistakeInput =
  | { itemType: 'KANJI'; kanjiId: string }
  | { itemType: 'COMPOUND'; compoundId: string }

export type MistakeBankDb = Pick<Prisma.TransactionClient, 'mistakeBank'>

export async function upsertMistakeInTx(
  db: MistakeBankDb,
  input: UpsertMistakeInput,
  now: Date = new Date()
): Promise<{ id: string; wrongCount: number }> {
  if (input.itemType === 'KANJI') {
    const kanjiId = input.kanjiId.trim()
    return db.mistakeBank.upsert({
      where: { kanjiId },
      create: {
        itemType: 'KANJI',
        kanjiId,
        wrongCount: 1,
        lastWrongAt: now,
        status: 'ACTIVE',
      },
      update: {
        wrongCount: { increment: 1 },
        lastWrongAt: now,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        wrongCount: true,
      },
    })
  }

  const compoundId = input.compoundId.trim()
  return db.mistakeBank.upsert({
    where: { compoundId },
    create: {
      itemType: 'COMPOUND',
      compoundId,
      wrongCount: 1,
      lastWrongAt: now,
      status: 'ACTIVE',
    },
    update: {
      wrongCount: { increment: 1 },
      lastWrongAt: now,
      status: 'ACTIVE',
    },
    select: {
      id: true,
      wrongCount: true,
    },
  })
}

export async function markMistakesMasteredInDb(
  db: MistakeBankDb,
  ids: readonly string[]
): Promise<{ count: number }> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)))
  if (uniqueIds.length === 0) {
    return { count: 0 }
  }

  const result = await db.mistakeBank.updateMany({
    where: {
      id: { in: uniqueIds },
    },
    data: {
      status: 'MASTERED',
    },
  })

  return { count: result.count }
}
