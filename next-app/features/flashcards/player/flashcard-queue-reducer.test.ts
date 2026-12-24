import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { FlashcardItem, FlashcardSrsState } from '@/lib/flashcard/types'

import {
  createInitialFlashcardState,
  deriveForgottenCards,
  deriveGradeCounts,
  flashcardQueueReducer,
} from './flashcard-queue-reducer'

const NOW = new Date('2026-12-24T08:00:00.000Z')

function makeKanjiCard(
  id: string,
  character: string,
  hanViet: string,
  meaningVi: string,
  srs: FlashcardSrsState | null = null
): FlashcardItem {
  return {
    key: `kanji:${id}`,
    itemType: 'KANJI',
    kanji: {
      id,
      character,
      hanViet,
      meaningVi,
      mnemonic: `Chiết tự ${character}`,
      similarKanjis: [],
      lessonIds: ['l1'],
      isLearned: true,
      topicIds: [],
      baseRadicalIds: [],
      radicals: [],
    },
    srs,
  }
}

const EXISTING_SRS: FlashcardSrsState = {
  ease: 2.5,
  intervalDays: 6,
  repetitions: 2,
  lapses: 0,
  dueAt: '2026-12-24T00:00:00.000Z',
  lastReviewedAt: '2026-12-18T00:00:00.000Z',
}

describe('flashcardQueueReducer', () => {
  it('flips current card front and back, and blocks grading while unflipped', () => {
    const cards = [makeKanjiCard('k1', '日', 'NHẬT', 'Mặt trời')]
    let state = createInitialFlashcardState(cards)

    // Chưa lật thì không chấm được
    const ignored = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })
    assert.equal(ignored, state)

    state = flashcardQueueReducer(state, { type: 'FLIP' })
    assert.equal(state.isFlipped, true)
    assert.match(state.announcement, /NHẬT/)

    state = flashcardQueueReducer(state, { type: 'FLIP' })
    assert.equal(state.isFlipped, false)
    assert.match(state.announcement, /mặt trước/)
  })

  it('grades 4 levels and respects requeue policy for AGAIN and HARD', () => {
    const cards = [
      makeKanjiCard('k1', '日', 'NHẬT', 'Mặt trời'),
      makeKanjiCard('k2', '月', 'NGUYỆT', 'Mặt trăng'),
      makeKanjiCard('k3', '火', 'HỎA', 'Lửa'),
      makeKanjiCard('k4', '水', 'THỦY', 'Nước'),
    ]

    // Mặc định: AGAIN requeue, HARD không requeue
    let state = createInitialFlashcardState(cards, {
      onAgain: 'requeue',
      initialHardBehavior: 'none',
    })
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'AGAIN', now: NOW })
    assert.equal(state.queue.length, 5)
    assert.equal(state.queue[4].isRequeued, true)
    assert.equal(state.queue[4].slotId, 5)
    assert.equal(state.history[0].historyId, 1)
    assert.equal(state.history[0].requeuedSlotId, 5)

    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'HARD', now: NOW })
    assert.equal(state.queue.length, 5)
    assert.equal(state.history[1].historyId, 2)
    assert.equal(state.history[1].requeuedSlotId, null)

    // Bật lặp lại thẻ HARD
    state = flashcardQueueReducer(state, { type: 'SET_REQUEUE_HARD', enabled: true })
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'HARD', now: NOW })
    assert.equal(state.queue.length, 6)
    assert.equal(state.queue[5].isRequeued, true)
    assert.equal(state.queue[5].slotId, 6)
    assert.equal(state.history[2].historyId, 3)

    // GOOD & EASY không requeue
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })
    assert.equal(state.queue.length, 6)
    assert.equal(state.history[3].historyId, 4)

    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'EASY', now: NOW })
    assert.equal(state.queue.length, 6)
    assert.equal(state.history[4].historyId, 5)

    assert.deepEqual(deriveGradeCounts(state.history), {
      AGAIN: 1,
      HARD: 2,
      GOOD: 1,
      EASY: 1,
    })

    // Tắt requeue AGAIN theo policy
    let noRequeue = createInitialFlashcardState([cards[0]], { onAgain: 'none' })
    noRequeue = flashcardQueueReducer(noRequeue, { type: 'FLIP' })
    noRequeue = flashcardQueueReducer(noRequeue, { type: 'GRADE', grade: 'AGAIN', now: NOW })
    assert.equal(noRequeue.queue.length, 1)
    assert.equal(noRequeue.isFinished, true)
    assert.equal(noRequeue.history[0].requeuedSlotId, null)
  })

  it('undoes mid-session (removing requeued slot, restoring SRS) and keeps IDs monotonic', () => {
    const cards = [
      makeKanjiCard('k1', '山', 'SƠN', 'Núi', EXISTING_SRS),
      makeKanjiCard('k2', '川', 'XUYÊN', 'Sông'),
    ]

    let state = createInitialFlashcardState(cards)
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'AGAIN', now: NOW })
    assert.equal(state.queue.length, 3)
    assert.equal(state.history[0].historyId, 1)
    assert.equal(state.history[0].requeuedSlotId, 3)

    // Hoàn tác giữa phiên
    state = flashcardQueueReducer(state, { type: 'UNDO' })
    assert.equal(state.queue.length, 2)
    assert.equal(state.currentIndex, 0)
    assert.equal(state.history.length, 0)
    assert.equal(state.isFlipped, false)
    assert.deepEqual(state.queue[0].card.srs, EXISTING_SRS)

    // Chấm lại: historyId và slotId tiếp tục tăng đơn điệu (không trùng ID cũ)
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'AGAIN', now: NOW })
    assert.equal(state.history[0].historyId, 2)
    assert.equal(state.history[0].requeuedSlotId, 4)
    assert.equal(state.queue[2].slotId, 4)
  })

  it('undoes from finished summary screen and restores previous SRS', () => {
    const cards = [makeKanjiCard('k1', '木', 'MỘC', 'Cây', EXISTING_SRS)]

    let state = createInitialFlashcardState(cards)
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })
    assert.equal(state.isFinished, true)
    assert.equal(state.currentIndex, 1)
    assert.notDeepEqual(state.queue[0].card.srs, EXISTING_SRS)

    state = flashcardQueueReducer(state, { type: 'UNDO' })
    assert.equal(state.isFinished, false)
    assert.equal(state.currentIndex, 0)
    assert.equal(state.history.length, 0)
    assert.deepEqual(state.queue[0].card.srs, EXISTING_SRS)
  })

  it('navigates history review (PREV/NEXT/EXIT) and flips history card safely', () => {
    const cards = [
      makeKanjiCard('k1', '一', 'NHẤT', 'Một'),
      makeKanjiCard('k2', '二', 'NHỊ', 'Hai'),
      makeKanjiCard('k3', '三', 'TAM', 'Ba'),
    ]

    let state = createInitialFlashcardState(cards)
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'EASY', now: NOW })

    state = flashcardQueueReducer(state, { type: 'PREV_HISTORY' })
    assert.equal(state.historyViewIndex, 1)
    assert.equal(state.isHistoryFlipped, true)

    // Lật mặt trước khi xem lại lịch sử
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    assert.equal(state.isHistoryFlipped, false)
    assert.equal(state.isFlipped, false)

    // Không cho chấm khi đang xem lại lịch sử
    const blocked = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })
    assert.equal(blocked, state)

    state = flashcardQueueReducer(state, { type: 'PREV_HISTORY' })
    assert.equal(state.historyViewIndex, 0)
    assert.equal(state.isHistoryFlipped, true)

    state = flashcardQueueReducer(state, { type: 'NEXT_HISTORY' })
    assert.equal(state.historyViewIndex, 1)

    state = flashcardQueueReducer(state, { type: 'NEXT_HISTORY' })
    assert.equal(state.historyViewIndex, null)

    state = flashcardQueueReducer(state, { type: 'PREV_HISTORY' })
    assert.equal(state.historyViewIndex, 1)
    state = flashcardQueueReducer(state, { type: 'EXIT_HISTORY' })
    assert.equal(state.historyViewIndex, null)
  })

  it('retries forgotten cards and resets deck preserving or updating policy', () => {
    const cards = [
      makeKanjiCard('k1', '人', 'NHÂN', 'Người'),
      makeKanjiCard('k2', '口', 'KHẨU', 'Miệng'),
    ]

    let state = createInitialFlashcardState(cards, {
      onAgain: 'requeue',
      initialHardBehavior: 'none',
    })
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'AGAIN', now: NOW })
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'GOOD', now: NOW })

    assert.equal(state.isFinished, true)
    assert.equal(deriveForgottenCards(state.history).length, 1)

    state = flashcardQueueReducer(state, { type: 'RETRY_FORGOTTEN' })
    assert.equal(state.isRetryRound, true)
    assert.equal(state.isFinished, false)
    assert.equal(state.queue.length, 1)
    assert.equal(state.queue[0].card.key, 'kanji:k1')
    assert.equal(state.history.length, 0)
    assert.equal(state.nextSlotId, 2)

    state = flashcardQueueReducer(state, { type: 'SET_REQUEUE_HARD', enabled: true })
    const resetWithoutPolicy = flashcardQueueReducer(state, { type: 'RESET_DECK', cards })
    assert.equal(resetWithoutPolicy.isRetryRound, false)
    assert.equal(resetWithoutPolicy.queue.length, 2)
    assert.equal(resetWithoutPolicy.requeueHardEnabled, true)
    assert.equal(resetWithoutPolicy.nextHistoryId, state.nextHistoryId)

    const resetWithPolicy = flashcardQueueReducer(resetWithoutPolicy, {
      type: 'RESET_DECK',
      cards,
      policy: { onAgain: 'none', initialHardBehavior: 'none' },
    })
    assert.equal(resetWithPolicy.requeueAgain, false)
    assert.equal(resetWithPolicy.requeueHardEnabled, false)
  })

  it('handles empty deck initialization cleanly and ignores actions safely', () => {
    const initial = createInitialFlashcardState([])
    assert.deepEqual(initial.queue, [])
    assert.equal(initial.currentIndex, 0)
    assert.equal(initial.isFinished, false)
    assert.equal(initial.isFlipped, false)
    assert.equal(initial.nextSlotId, 1)
    assert.equal(initial.nextHistoryId, 1)

    assert.equal(flashcardQueueReducer(initial, { type: 'FLIP' }), initial)
    assert.equal(
      flashcardQueueReducer(initial, { type: 'GRADE', grade: 'GOOD', now: NOW }),
      initial
    )
    assert.equal(flashcardQueueReducer(initial, { type: 'UNDO' }), initial)
    assert.equal(flashcardQueueReducer(initial, { type: 'PREV_HISTORY' }), initial)
    assert.equal(flashcardQueueReducer(initial, { type: 'RETRY_FORGOTTEN' }), initial)
  })

  it('flips, grades, finishes, and undoes COMPOUND cards restoring SRS and deriveGradeCounts', () => {
    const compoundCard: FlashcardItem = {
      key: 'compound:c1',
      itemType: 'COMPOUND',
      compound: {
        id: 'c1',
        word: '電車',
        hanViet: 'ĐIỆN XA',
        meaningVi: 'Tàu điện',
        note: 'Điện + Xe',
        kanjiIds: ['k1', 'k2'],
      },
      srs: EXISTING_SRS,
    }
    const kanjiCard = makeKanjiCard('k1', '電', 'ĐIỆN', 'Điện')

    let state = createInitialFlashcardState([compoundCard, kanjiCard])
    assert.equal(state.isFinished, false)

    // Lật & chấm COMPOUND
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    assert.equal(state.isFlipped, true)
    assert.match(state.announcement, /電車/)
    assert.match(state.announcement, /ĐIỆN XA/)
    assert.match(state.announcement, /Tàu điện/)

    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'HARD', now: NOW })
    assert.equal(state.currentIndex, 1)
    assert.equal(state.isFlipped, false)
    assert.equal(state.isFinished, false)
    assert.deepEqual(state.history[0].optimisticSnapshot, {
      itemType: 'COMPOUND',
      itemId: 'c1',
      previous: EXISTING_SRS,
    })
    assert.notDeepEqual(state.queue[0].card.srs, EXISTING_SRS)
    assert.deepEqual(deriveGradeCounts(state.history), {
      AGAIN: 0,
      HARD: 1,
      GOOD: 0,
      EASY: 0,
    })

    // Chấm thẻ cuối -> hoàn thành phiên (isFinished = true)
    state = flashcardQueueReducer(state, { type: 'FLIP' })
    state = flashcardQueueReducer(state, { type: 'GRADE', grade: 'EASY', now: NOW })
    assert.equal(state.isFinished, true)
    assert.equal(state.currentIndex, 2)
    assert.deepEqual(deriveGradeCounts(state.history), {
      AGAIN: 0,
      HARD: 1,
      GOOD: 0,
      EASY: 1,
    })

    // Hoàn tác thẻ cuối -> khôi phục vị trí, trạng thái lật, bộ đếm
    state = flashcardQueueReducer(state, { type: 'UNDO' })
    assert.equal(state.isFinished, false)
    assert.equal(state.currentIndex, 1)
    assert.equal(state.isFlipped, false)
    assert.equal(state.historyViewIndex, null)
    assert.equal(state.queue[1].card.srs, null)
    assert.deepEqual(deriveGradeCounts(state.history), {
      AGAIN: 0,
      HARD: 1,
      GOOD: 0,
      EASY: 0,
    })

    // Hoàn tác thẻ COMPOUND -> khôi phục SRS ban đầu & bộ đếm về 0
    state = flashcardQueueReducer(state, { type: 'UNDO' })
    assert.equal(state.currentIndex, 0)
    assert.equal(state.isFlipped, false)
    assert.deepEqual(state.queue[0].card.srs, EXISTING_SRS)
    assert.deepEqual(deriveGradeCounts(state.history), {
      AGAIN: 0,
      HARD: 0,
      GOOD: 0,
      EASY: 0,
    })
  })
})
