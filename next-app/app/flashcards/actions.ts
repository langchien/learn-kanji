"use server"

import { getFlashcardDeck } from "@/lib/flashcard/queries"
import type {
  FlashcardDeckMode,
  FlashcardItem,
  FlashcardItemFilter,
} from "@/lib/flashcard/types"
import type { ScopeFilterParams } from "@/lib/quiz/scope"

export type { FlashcardDeckMode, FlashcardItemFilter }

export type LoadFlashcardDeckResult =
  | { ok: true; cards: FlashcardItem[] }
  | { ok: false; error: string }

const MAX_LIMIT = 500

/**
 * Server action cho màn cấu hình /flashcards: lấy bộ thẻ theo phạm vi + chế độ.
 * Bọc `getFlashcardDeck` để client component gọi được khi bắt đầu phiên ôn.
 */
export async function loadFlashcardDeck(input: {
  scope: ScopeFilterParams
  mode: FlashcardDeckMode
  limit?: number | null
  filter?: FlashcardItemFilter
}): Promise<LoadFlashcardDeckResult> {
  try {
    const mode: FlashcardDeckMode = input.mode === "all" ? "all" : "due"
    const filter: FlashcardItemFilter =
      input.filter === "kanji" || input.filter === "compound"
        ? input.filter
        : "all"
    const limit =
      typeof input.limit === "number" && Number.isFinite(input.limit) && input.limit > 0
        ? Math.min(Math.floor(input.limit), MAX_LIMIT)
        : undefined

    const cards = await getFlashcardDeck({
      scope: input.scope,
      mode,
      limit,
      filter,
    })
    return { ok: true, cards }
  } catch (error) {
    console.error("loadFlashcardDeck failed", error)
    return {
      ok: false,
      error: "Không tải được bộ thẻ. Vui lòng thử lại.",
    }
  }
}
