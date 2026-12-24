'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import {
  FlashcardsEmptyWorkspaceCard,
  FlashcardsSetup,
  type FlashcardLimitValue,
  type FlashcardScope,
} from '@/features/flashcards/flashcards-setup'
import { FlashcardPlayer } from '@/features/flashcards/player/flashcard-player'
import { useScopeSelection } from '@/features/scope/use-scope-selection'
import { loadFlashcardDeck } from '@/lib/flashcard/actions'
import type { FlashcardDeckMode, FlashcardItem, FlashcardStats } from '@/lib/flashcard/types'
import type { QuizWorkspaceData, ScopeFilterParams } from '@/lib/quiz/scope'

type DeckConfig = {
  mode: FlashcardDeckMode
  scope: ScopeFilterParams
  limit: number | null
  scopeTitle: string
}

type ActiveSession = {
  cards: FlashcardItem[]
  mode: FlashcardDeckMode
  title: string
  subtitle: string
  sessionKey: number
}

const ENTER_INTERACTIVE_SELECTOR = [
  'input',
  'textarea',
  'select',
  'button',
  'a[href]',
  "[contenteditable='']",
  "[contenteditable='true']",
  "[role='button']",
  "[role='combobox']",
  "[role='listbox']",
  "[role='option']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='switch']",
  "[role='menuitem']",
  "[role='dialog']",
  "[role='alertdialog']",
].join(',')

const TYPING_SELECTOR = [
  'input',
  'textarea',
  'select',
  "[contenteditable='']",
  "[contenteditable='true']",
  "[role='combobox']",
  "[role='listbox']",
  "[role='option']",
  "[role='menu']",
  "[role='menuitem']",
  "[role='dialog']",
  "[role='alertdialog']",
].join(',')

function shouldLetTargetHandleEnter(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  const toggle = target.closest("[data-slot='toggle']")
  if (toggle) return toggle.getAttribute('aria-pressed') !== 'true'
  return target.closest(ENTER_INTERACTIVE_SELECTOR) !== null
}

function matchesClosest(target: EventTarget | null, selector: string) {
  return target instanceof Element && target.closest(selector) !== null
}

export function FlashcardsClient({
  stats,
  workspace,
}: {
  stats: FlashcardStats
  workspace: QuizWorkspaceData
}) {
  const router = useRouter()
  const startButtonRef = React.useRef<HTMLButtonElement>(null)
  const lastConfigRef = React.useRef<DeckConfig | null>(null)
  const restoreFocusRef = React.useRef(false)

  const [mode, setMode] = React.useState<FlashcardDeckMode>('due')
  const {
    state: scopeState,
    actions: scopeActions,
    scopeParams,
    getScopeTitle,
  } = useScopeSelection<FlashcardScope>({
    workspace,
    initialSource: 'all',
  })
  const [limit, setLimit] = React.useState<FlashcardLimitValue>('20')

  const [session, setSession] = React.useState<ActiveSession | null>(null)
  const [emptyResult, setEmptyResult] = React.useState<{
    configKey: string
    config: DeckConfig
  } | null>(null)
  const [isLoading, startLoading] = React.useTransition()

  const currentConfigKey = React.useMemo(
    () =>
      JSON.stringify({
        mode,
        source: scopeState.source,
        lessons: [...scopeState.lessonIds].sort(),
        radicalId: scopeState.radicalId,
        topicId: scopeState.topicId,
        limit,
      }),
    [mode, scopeState.source, scopeState.lessonIds, scopeState.radicalId, scopeState.topicId, limit]
  )
  const activeEmptyConfig = emptyResult?.configKey === currentConfigKey ? emptyResult.config : null

  const scopedTotal = scopeState.scopedData.kanjis.length + scopeState.scopedData.compounds.length
  const scopeTitle = getScopeTitle('Toàn bộ chữ đã học')
  const limitNumber = limit === '0' ? null : Number.parseInt(limit, 10)
  const dueTotal = stats.dueCount + stats.newCount
  const noDueAnywhere = mode === 'due' && dueTotal === 0
  const canStart = scopedTotal > 0 && !noDueAnywhere && !isLoading

  const runDeck = React.useCallback(
    (config: DeckConfig, configKey: string) => {
      startLoading(async () => {
        const result = await loadFlashcardDeck({
          scope: config.scope,
          mode: config.mode,
          limit: config.limit,
        })
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        lastConfigRef.current = config
        if (result.data.cards.length === 0) {
          setSession(null)
          setEmptyResult({ configKey, config })
          restoreFocusRef.current = true
          router.refresh()
          return
        }
        setEmptyResult(null)
        setSession({
          cards: result.data.cards,
          mode: config.mode,
          title: `Flashcard · ${config.mode === 'due' ? 'Đến hạn (SRS)' : 'Tất cả'} · ${config.scopeTitle}`,
          subtitle:
            config.mode === 'due'
              ? `${result.data.cards.length} thẻ đến hạn hoặc thẻ mới`
              : `${result.data.cards.length} thẻ trong phạm vi đã chọn`,
          sessionKey: Date.now(),
        })
      })
    },
    [router]
  )

  const startSession = React.useCallback(() => {
    if (!canStart) return
    runDeck({ mode, scope: scopeParams, limit: limitNumber, scopeTitle }, currentConfigKey)
  }, [canStart, runDeck, mode, scopeParams, limitNumber, scopeTitle, currentConfigKey])

  const restartSameConfig = React.useCallback(() => {
    const config = lastConfigRef.current
    if (config) runDeck(config, currentConfigKey)
  }, [runDeck, currentConfigKey])

  const switchToAllMode = React.useCallback(() => {
    restoreFocusRef.current = true
    setMode('all')
  }, [])

  const exitSession = React.useCallback(() => {
    setSession(null)
    restoreFocusRef.current = true
    router.refresh()
  }, [router])

  React.useEffect(() => {
    if (session || !restoreFocusRef.current) return
    restoreFocusRef.current = false
    startButtonRef.current?.focus()
  }, [session, emptyResult, mode])

  const handleGlobalKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.isComposing) return
    if (event.ctrlKey || event.metaKey || event.altKey) return

    if (event.key === 'Enter') {
      if (event.shiftKey || shouldLetTargetHandleEnter(event.target)) return
      event.preventDefault()
      startSession()
      return
    }

    if (event.shiftKey || matchesClosest(event.target, TYPING_SELECTOR)) return
    const key = event.key.toLowerCase()
    if (key === 'd') {
      event.preventDefault()
      setMode('due')
    } else if (key === 'a') {
      event.preventDefault()
      setMode('all')
    }
  })

  React.useEffect(() => {
    if (session) return
    const onKeyDown = (event: KeyboardEvent) => {
      handleGlobalKeyDown(event)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [session])

  if (workspace.kanjis.length === 0) {
    return <FlashcardsEmptyWorkspaceCard />
  }

  if (session) {
    return (
      <FlashcardPlayer
        key={session.sessionKey}
        cards={session.cards}
        title={session.title}
        subtitle={session.subtitle}
        onRestartNewRound={restartSameConfig}
        restartLabel={session.mode === 'due' ? 'Tải lượt thẻ đến hạn mới' : 'Tạo vòng lật thẻ mới'}
        onExit={exitSession}
        exitLabel="Quay lại cấu hình Flashcard"
      />
    )
  }

  const emptyDue = noDueAnywhere || activeEmptyConfig?.mode === 'due'

  return (
    <FlashcardsSetup
      mode={mode}
      onModeChange={setMode}
      limit={limit}
      onLimitChange={setLimit}
      stats={stats}
      workspace={workspace}
      scopeState={scopeState}
      scopeActions={scopeActions}
      scopedTotal={scopedTotal}
      limitNumber={limitNumber}
      dueTotal={dueTotal}
      noDueAnywhere={noDueAnywhere}
      emptyDue={emptyDue}
      hasEmptyResult={Boolean(activeEmptyConfig)}
      canStart={canStart}
      isLoading={isLoading}
      startButtonRef={startButtonRef}
      onStart={startSession}
      onSwitchToAllMode={switchToAllMode}
    />
  )
}
