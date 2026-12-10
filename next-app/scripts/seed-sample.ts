import "dotenv/config"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const nextAppDir = path.resolve(__dirname, "..")

// Allow running under `jiti` without manual JITI_ALIAS configuration
const require = createRequire(import.meta.url)
const nodeModule = require("node:module") as {
  _resolveFilename: (
    request: string,
    parent: unknown,
    isMain: boolean,
    options: unknown
  ) => string
}
const originalResolveFilename = nodeModule._resolveFilename
nodeModule._resolveFilename = function resolveWithAtAlias(
  request: string,
  parent: unknown,
  isMain: boolean,
  options: unknown
) {
  if (request.startsWith("@/")) {
    const mapped = path.join(nextAppDir, request.slice(2))
    return originalResolveFilename.call(this, mapped, parent, isMain, options)
  }
  return originalResolveFilename.call(this, request, parent, isMain, options)
}

async function main() {
  const { validateLessonImport } = await import("../lib/import/lesson-schema")
  const { executeLessonImport } = await import("../lib/import/upsert-lesson")
  const { prisma } = await import("../lib/prisma")

  const samplePath = path.resolve(
    nextAppDir,
    "..",
    "docs",
    "03-import-contract.json"
  )

  const rawJson = await readFile(samplePath, "utf8")
  const validation = validateLessonImport(rawJson)
  assert.equal(
    validation.ok,
    true,
    `Sample N5-01 JSON validation failed: ${JSON.stringify(validation.errors)}`
  )
  assert.ok(validation.data)

  console.log("[seed-sample] 1st import of N5-01...")
  const firstResult = await executeLessonImport(validation.data)
  console.log("[seed-sample] 1st import result:", firstResult)

  // Temporarily mark 電 as learned to verify re-import preserves isLearned
  await prisma.kanji.update({
    where: { character: "電" },
    data: { isLearned: true },
  })

  try {
    console.log("[seed-sample] 2nd import of N5-01 (idempotency check)...")
    const secondResult = await executeLessonImport(validation.data)
    console.log("[seed-sample] 2nd import result:", secondResult)

    assert.equal(secondResult.kanjisCreated, 0)
    assert.equal(secondResult.kanjisUpdated, 4)
    assert.equal(secondResult.compoundsCreated, 0)
    assert.equal(secondResult.compoundsUpdated, 5)

    const den = await prisma.kanji.findUniqueOrThrow({
      where: { character: "電" },
      select: { isLearned: true },
    })
    assert.equal(
      den.isLearned,
      true,
      "Re-importing must NEVER overwrite isLearned = true"
    )

    const [lessonKanjiCount, compoundCount, waterBase, waterVariant] =
      await Promise.all([
        prisma.lessonKanji.count({
          where: { lesson: { code: "N5-01" } },
        }),
        prisma.compound.count({
          where: {
            word: {
              in: ["電車", "電話", "自動車", "会話", "海外"],
            },
          },
        }),
        prisma.radical.findUnique({ where: { symbol: "水" } }),
        prisma.radical.findUnique({ where: { symbol: "氵" } }),
      ])

    assert.equal(lessonKanjiCount, 4, "Expected 4 kanjis in N5-01")
    assert.equal(compoundCount, 5, "Expected 5 sample compounds")
    assert.ok(waterBase, "Expected auto-created base radical 水")
    assert.equal(
      waterVariant?.variantOfId,
      waterBase.id,
      "Expected 氵.variantOfId to point to 水"
    )

    console.log(
      "[seed-sample] Idempotency verified: isLearned preserved, 4 kanjis, 5 compounds, variant_of linked."
    )
  } finally {
    // Reset isLearned = false so sample DB starts clean with N5-01 seeded
    await prisma.kanji.update({
      where: { character: "電" },
      data: { isLearned: false },
    })
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error("[seed-sample] Error:", error)
  process.exitCode = 1
})
