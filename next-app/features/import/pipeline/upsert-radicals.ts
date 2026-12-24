import type { Prisma } from '@/generated/prisma/client'
import type { LessonImportData, LessonRadicalInput } from '@/lib/import/lesson-schema'

/**
 * Step (b): Upsert base radicals first, auto-create missing bases referenced by variants,
 * then upsert variant radicals with `variantOfId`.
 */
export async function upsertLessonRadicals(
  tx: Prisma.TransactionClient,
  kanjis: LessonImportData['kanjis']
): Promise<Map<string, string>> {
  const radicalMap = new Map<string, LessonRadicalInput>()
  for (const kanji of kanjis) {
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

  return radicalIdBySymbol
}
