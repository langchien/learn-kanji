'use client'

import * as React from 'react'

import type { FlashcardGrade } from '@/lib/flashcard/types'

const GRADE_BY_KEY: Record<string, FlashcardGrade> = {
  '1': 'AGAIN',
  '2': 'HARD',
  '3': 'GOOD',
  '4': 'EASY',
}

interface ElementLike {
  tagName?: unknown
  isContentEditable?: unknown
  closest?: (selector: string) => ElementLike | null
  hasAttribute?: (name: string) => boolean
  matches?: (selector: string) => boolean
}

function asElementLike(target: unknown): ElementLike | null {
  if (!target || typeof target !== 'object') return null
  if (typeof (target as ElementLike).tagName !== 'string') return null
  return target as ElementLike
}

export function isEditableShortcutTarget(target: unknown): boolean {
  const el = asElementLike(target)
  if (!el) return false
  if (el.isContentEditable === true) return true

  const tag = String(el.tagName).toUpperCase()
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true
  }

  if (typeof el.closest === 'function') {
    return (
      el.closest(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"], [role="combobox"]'
      ) !== null
    )
  }

  return false
}

function isKeyboardFocusedNonFlipControl(target: unknown): boolean {
  const el = asElementLike(target)
  if (!el || typeof el.closest !== 'function') return false

  const control = el.closest(
    'button, a[href], [role="button"], [role="switch"], [role="checkbox"], [role="tab"]'
  )
  if (!control) return false
  if (typeof control.hasAttribute === 'function' && control.hasAttribute('data-flashcard-flip')) {
    return false
  }

  if (typeof control.matches !== 'function') return false
  try {
    return control.matches(':focus-visible')
  } catch {
    return false
  }
}

export interface FlashcardShortcutEventLike {
  key: string
  code?: string
  keyCode?: number
  repeat?: boolean
  isComposing?: boolean
  defaultPrevented?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  target?: unknown
  preventDefault: () => void
}

export interface UseFlashcardShortcutsOptions {
  enabled?: boolean
  isFinished: boolean
  isFlipped: boolean
  isReviewingHistory: boolean
  isHelpOpen: boolean
  canGoPrev: boolean
  canGoNext: boolean
  canUndo: boolean
  canRetryForgotten: boolean
  canRestartNewRound: boolean
  onFlip: () => void
  onGrade: (grade: FlashcardGrade) => void
  onPrevHistory: () => void
  onNextHistory: () => void
  onExitHistory: () => void
  onUndo: () => void
  onOpenHelp: () => void
  onCloseHelp: () => void
  onRestartNewRound: () => void
  onRetryForgotten: () => void
}

/**
 * Xử lý một sự kiện bàn phím cho FlashcardPlayer. Tách thuần để test độc lập.
 *
 * Quy ước hành vi rõ ràng cho phím 1–4:
 * - Chỉ chấm khi thẻ hiện tại ĐÃ LẬT (`isFlipped === true`) và KHÔNG ở chế độ xem lại (`!isReviewingHistory`).
 * - Nếu thẻ chưa lật, nhấn 1–4 không làm gì (tránh tự chấm mù khi chưa đối chiếu đáp án).
 */
export function dispatchFlashcardShortcut(
  event: FlashcardShortcutEventLike,
  current: UseFlashcardShortcutsOptions
): void {
  if (!(current.enabled ?? true)) return
  if (event.defaultPrevented) return
  if (event.repeat) return
  if (event.isComposing || event.keyCode === 229) return
  if (isEditableShortcutTarget(event.target)) return

  const ctrl = Boolean(event.ctrlKey)
  const meta = Boolean(event.metaKey)
  const alt = Boolean(event.altKey)
  const shift = Boolean(event.shiftKey)

  // Khi đang mở dialog bảng phím tắt: chỉ xử lý Esc để đóng, chặn toàn bộ phím thẻ phía sau
  if (current.isHelpOpen) {
    if (event.key === 'Escape' && !ctrl && !meta && !alt && !shift) {
      event.preventDefault()
      current.onCloseHelp()
    }
    return
  }

  const lowerKey = event.key.toLowerCase()

  // Hoàn tác: Z (không modifier) hoặc Ctrl+Z / Cmd+Z
  const isPlainZ = lowerKey === 'z' && !ctrl && !meta && !alt && !shift
  const isModZ = lowerKey === 'z' && (ctrl || meta) && !alt && !shift

  if (isPlainZ || isModZ) {
    if (current.canUndo) {
      event.preventDefault()
      current.onUndo()
    }
    return
  }

  // Mở bảng phím tắt: ? (Shift + /)
  if (event.key === '?' && !ctrl && !meta && !alt) {
    event.preventDefault()
    current.onOpenHelp()
    return
  }

  // Các phím tắt còn lại không nhận bất kỳ modifier nào (Ctrl/Meta/Alt/Shift)
  if (ctrl || meta || alt || shift) {
    return
  }

  const isSpace = event.key === ' ' || event.code === 'Space'

  // Màn tổng kết cuối phiên
  if (current.isFinished) {
    if (isSpace) {
      if (!isKeyboardFocusedNonFlipControl(event.target)) {
        event.preventDefault()
      }
      return
    }

    if (event.key === 'Enter') {
      if (isKeyboardFocusedNonFlipControl(event.target)) {
        return
      }
      if (current.canRestartNewRound) {
        event.preventDefault()
        current.onRestartNewRound()
      }
      return
    }

    if (lowerKey === 'r') {
      if (current.canRetryForgotten) {
        event.preventDefault()
        current.onRetryForgotten()
      }
    }
    return
  }

  // Thoát chế độ xem lại thẻ cũ
  if (event.key === 'Escape') {
    if (current.isReviewingHistory) {
      event.preventDefault()
      current.onExitHistory()
    }
    return
  }

  // Lật thẻ (và lật lại): Space / Enter
  if (isSpace) {
    if (isKeyboardFocusedNonFlipControl(event.target)) {
      return
    }
    event.preventDefault()
    current.onFlip()
    return
  }

  if (event.key === 'Enter') {
    if (isKeyboardFocusedNonFlipControl(event.target)) {
      return
    }
    event.preventDefault()
    current.onFlip()
    return
  }

  // Chấm 4 mức: 1 / 2 / 3 / 4 (chỉ khi đã lật và không ở chế độ xem lại)
  const grade = GRADE_BY_KEY[event.key]
  if (grade) {
    if (!current.isReviewingHistory && current.isFlipped) {
      event.preventDefault()
      current.onGrade(grade)
    }
    return
  }

  // Điều hướng xem lại thẻ đã chấm: ← / →
  if (event.key === 'ArrowLeft') {
    if (current.canGoPrev) {
      event.preventDefault()
      current.onPrevHistory()
    }
    return
  }

  if (event.key === 'ArrowRight') {
    if (current.canGoNext) {
      event.preventDefault()
      current.onNextHistory()
    }
  }
}

/**
 * Hook gắn listener `keydown` toàn cục cho FlashcardPlayer và tự động gỡ khi unmount.
 */
export function useFlashcardShortcuts(options: UseFlashcardShortcutsOptions): void {
  const optionsRef = React.useRef(options)

  React.useEffect(() => {
    optionsRef.current = options
  })

  const enabled = options.enabled ?? true

  React.useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (event: KeyboardEvent) => {
      dispatchFlashcardShortcut(event, optionsRef.current)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [enabled])
}
