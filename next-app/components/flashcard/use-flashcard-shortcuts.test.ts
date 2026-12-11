import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type {
  FlashcardShortcutEventLike,
  UseFlashcardShortcutsOptions,
} from './use-flashcard-shortcuts'

const shortcutsUrl = new URL('./use-flashcard-shortcuts.ts', import.meta.url).href
const { dispatchFlashcardShortcut } = (await import(
  shortcutsUrl
)) as typeof import('./use-flashcard-shortcuts')

function createHarness(overrides: Partial<UseFlashcardShortcutsOptions> = {}) {
  const calls: string[] = []
  const options: UseFlashcardShortcutsOptions = {
    enabled: true,
    isFinished: false,
    isFlipped: false,
    isReviewingHistory: false,
    isHelpOpen: false,
    canGoPrev: true,
    canGoNext: true,
    canUndo: true,
    canRetryForgotten: true,
    canRestartNewRound: true,
    onFlip: () => calls.push('flip'),
    onGrade: (grade) => calls.push(`grade:${grade}`),
    onPrevHistory: () => calls.push('prev'),
    onNextHistory: () => calls.push('next'),
    onExitHistory: () => calls.push('exitHistory'),
    onUndo: () => calls.push('undo'),
    onOpenHelp: () => calls.push('openHelp'),
    onCloseHelp: () => calls.push('closeHelp'),
    onRestartNewRound: () => calls.push('restart'),
    onRetryForgotten: () => calls.push('retryForgotten'),
    ...overrides,
  }

  function fire(key: string, extra: Partial<Omit<FlashcardShortcutEventLike, 'key'>> = {}) {
    let prevented = false
    dispatchFlashcardShortcut(
      {
        key,
        preventDefault: () => {
          prevented = true
        },
        ...extra,
      },
      options
    )
    return prevented
  }

  return { calls, fire }
}

describe('dispatchFlashcardShortcut', () => {
  it('flips on Space (with preventDefault to block scroll) and Enter', () => {
    const { calls, fire } = createHarness({ isFlipped: false })
    assert.equal(fire(' ', { code: 'Space' }), true)
    assert.equal(fire('Enter'), true)
    assert.deepEqual(calls, ['flip', 'flip'])
  })

  it('ignores 1-4 when card is unflipped, and grades AGAIN/HARD/GOOD/EASY when flipped', () => {
    const unflipped = createHarness({ isFlipped: false })
    assert.equal(unflipped.fire('1'), false)
    assert.equal(unflipped.fire('2'), false)
    assert.equal(unflipped.fire('3'), false)
    assert.equal(unflipped.fire('4'), false)
    assert.deepEqual(unflipped.calls, [])

    const flipped = createHarness({ isFlipped: true })
    assert.equal(flipped.fire('1'), true)
    assert.equal(flipped.fire('2'), true)
    assert.equal(flipped.fire('3'), true)
    assert.equal(flipped.fire('4'), true)
    assert.deepEqual(flipped.calls, ['grade:AGAIN', 'grade:HARD', 'grade:GOOD', 'grade:EASY'])
  })

  it('blocks grading 1-4 during history review, while supporting ArrowLeft, ArrowRight, and Escape', () => {
    const { calls, fire } = createHarness({
      isFlipped: true,
      isReviewingHistory: true,
    })
    assert.equal(fire('3'), false)
    assert.equal(fire('ArrowLeft'), true)
    assert.equal(fire('ArrowRight'), true)
    assert.equal(fire('Escape'), true)
    assert.deepEqual(calls, ['prev', 'next', 'exitHistory'])
  })

  it('supports Z, Ctrl+Z, Cmd+Z undo and ? / Esc help dialog', () => {
    const active = createHarness({ isFlipped: true })
    assert.equal(active.fire('z'), true)
    assert.equal(active.fire('z', { ctrlKey: true }), true)
    assert.equal(active.fire('z', { metaKey: true }), true)
    assert.equal(active.fire('?', { shiftKey: true }), true)
    assert.deepEqual(active.calls, ['undo', 'undo', 'undo', 'openHelp'])

    const helpOpen = createHarness({
      isHelpOpen: true,
      isFlipped: true,
      isReviewingHistory: true,
    })
    assert.equal(helpOpen.fire(' '), false)
    assert.equal(helpOpen.fire('1'), false)
    assert.equal(helpOpen.fire('Escape'), true)
    assert.deepEqual(helpOpen.calls, ['closeHelp'])
  })

  it('handles Enter (new round) and R (retry forgotten) on summary screen', () => {
    const summary = createHarness({ isFinished: true })
    assert.equal(summary.fire('Enter'), true)
    assert.equal(summary.fire('r'), true)
    assert.equal(summary.fire('R'), true)
    assert.equal(summary.fire('1'), false)
    assert.deepEqual(summary.calls, ['restart', 'retryForgotten', 'retryForgotten'])
  })

  it('ignores e.repeat, IME composing, unrelated modifiers, and editable targets', () => {
    const { calls, fire } = createHarness({ isFlipped: true })

    assert.equal(fire(' ', { repeat: true }), false)
    assert.equal(fire('1', { isComposing: true }), false)
    assert.equal(fire('1', { ctrlKey: true }), false)
    assert.equal(fire('z', { ctrlKey: true, shiftKey: true }), false)
    assert.equal(fire(' ', { target: { tagName: 'INPUT' } }), false)
    assert.equal(fire('1', { target: { tagName: 'TEXTAREA' } }), false)
    assert.equal(fire('z', { target: { tagName: 'SELECT' } }), false)
    assert.equal(fire(' ', { target: { tagName: 'DIV', isContentEditable: true } }), false)

    assert.deepEqual(calls, [])
  })
})
