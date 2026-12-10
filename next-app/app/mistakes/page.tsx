import type { Metadata } from "next"

import {
  MistakesClient,
  type MistakeBankRowItem,
} from "@/app/mistakes/mistakes-client"
import { prisma } from "@/lib/prisma"
import { loadQuizWorkspaceData } from "@/lib/quiz/queries"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Sổ từ sai",
  description:
    "Quản lý các chữ Hán và từ ghép thường làm sai để luyện tập khắc phục.",
}

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
})

export default async function MistakesPage() {
  const [mistakeRows, workspace] = await Promise.all([
    prisma.mistakeBank.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ wrongCount: "desc" }, { lastWrongAt: "desc" }],
      select: {
        id: true,
        itemType: true,
        kanjiId: true,
        compoundId: true,
        wrongCount: true,
        lastWrongAt: true,
        kanji: {
          select: {
            character: true,
            hanViet: true,
            meaningVi: true,
          },
        },
        compound: {
          select: {
            word: true,
            hanViet: true,
            meaningVi: true,
          },
        },
      },
    }),
    loadQuizWorkspaceData({ onlyLearned: false, includeQuizSets: false }),
  ])

  const mappedItems: MistakeBankRowItem[] = mistakeRows
    .filter((row) => Boolean(row.kanji || row.compound))
    .map((row) => ({
      id: row.id,
      itemType: row.itemType,
      kanjiId: row.kanjiId,
      compoundId: row.compoundId,
      wrongCount: row.wrongCount,
      lastWrongAtMs: row.lastWrongAt.getTime(),
      lastWrongAtLabel: dateFormatter.format(row.lastWrongAt),
      displaySurface:
        row.itemType === "KANJI" && row.kanji
          ? row.kanji.character
          : row.compound?.word ?? "",
      hanViet:
        row.itemType === "KANJI" && row.kanji
          ? row.kanji.hanViet
          : row.compound?.hanViet ?? "",
      meaningVi:
        row.itemType === "KANJI" && row.kanji
          ? row.kanji.meaningVi
          : row.compound?.meaningVi ?? "",
    }))

  return (
    <MistakesClient
      initialItems={mappedItems}
      allKanjis={workspace.kanjis}
      allCompounds={workspace.compounds}
      allRadicals={workspace.allRadicals}
    />
  )
}
