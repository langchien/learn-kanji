'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpenIcon, LanguagesIcon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  japaneseLookupQueryOptions,
  normalizeJapaneseLookupQuery,
} from '@/lib/japanese-lookup-queries'
import { KanjiBreakdownSection } from './translator-kanji-breakdown'
import {
  getSelectedPageText,
  getSpeechSynthesis,
  speakJapaneseText,
  TranslatorPopoverHeader,
  TranslatorSearchForm,
} from './translator-popover-header'
import {
  DirectTranslationSection,
  ExamplesSection,
  LocalCompoundBanner,
  WordResultCard,
} from './translator-word-card'

const subscribeNoop = () => () => {}
const getTtsServerSnapshot = () => false
const getTtsClientSnapshot = () => getSpeechSynthesis() !== null

export function KanjiTranslatorFab() {
  const readingsSwitchId = React.useId()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [submittedQuery, setSubmittedQuery] = React.useState('')
  const [validationError, setValidationError] = React.useState<string | null>(null)
  const [speakingText, setSpeakingText] = React.useState<string | null>(null)
  const [showJapaneseReadings, setShowJapaneseReadings] = React.useState(false)
  const ttsSupported = React.useSyncExternalStore(
    subscribeNoop,
    getTtsClientSnapshot,
    getTtsServerSnapshot
  )

  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const pendingSelectionRef = React.useRef<string>('')

  const lookupQuery = useQuery(japaneseLookupQueryOptions(submittedQuery))
  const loading = lookupQuery.isFetching
  const result = lookupQuery.data ?? null
  const error =
    validationError ??
    (lookupQuery.isError
      ? lookupQuery.error instanceof Error
        ? lookupQuery.error.message
        : 'Lỗi kết nối khi tra từ điển. Vui lòng thử lại.'
      : null)

  React.useEffect(() => {
    return () => {
      getSpeechSynthesis()?.cancel()
    }
  }, [])

  const runLookup = React.useCallback(
    (rawInput: string) => {
      const cleaned = normalizeJapaneseLookupQuery(rawInput)
      if (!cleaned) {
        setValidationError('Hãy nhập chữ Kanji hoặc từ ghép để tra cứu.')
        return
      }
      setValidationError(null)
      if (cleaned === submittedQuery && lookupQuery.isError) {
        void lookupQuery.refetch()
        return
      }
      setSubmittedQuery(cleaned)
    },
    [submittedQuery, lookupQuery]
  )

  const openWithSelection = React.useCallback(
    (selectedText?: string) => {
      const text = (selectedText ?? getSelectedPageText()).trim()
      setOpen(true)
      if (text) {
        setQuery(text)
        runLookup(text)
      }
      window.requestAnimationFrame(() => {
        inputRef.current?.focus()
        if (!text) inputRef.current?.select()
      })
    },
    [runLookup]
  )

  const handleGlobalKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'j') {
      event.preventDefault()
      if (open) setOpen(false)
      else openWithSelection(getSelectedPageText())
    }
  })

  React.useEffect(() => {
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const selected = pendingSelectionRef.current || getSelectedPageText()
      pendingSelectionRef.current = ''
      openWithSelection(selected)
    } else {
      setOpen(false)
    }
  }

  const handleSpeak = React.useCallback((text: string) => {
    speakJapaneseText(
      text,
      () => setSpeakingText(text),
      () => setSpeakingText((curr) => (curr === text ? null : curr))
    )
  }, [])

  const handlePaste = async () => {
    try {
      const clipText = (await navigator.clipboard.readText()).trim()
      if (!clipText) return
      const truncated = clipText.slice(0, 40)
      setQuery(truncated)
      runLookup(truncated)
      inputRef.current?.focus()
    } catch {
      setValidationError('Trình duyệt chưa cấp quyền đọc clipboard.')
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    runLookup(query)
  }

  const hasAnyResults =
    result !== null &&
    (result.localCompound !== null ||
      result.words.length > 0 ||
      result.kanjis.length > 0 ||
      result.examples.length > 0 ||
      Boolean(result.directTranslation?.vietnamese))

  return (
    <div className="fixed right-4 bottom-4 z-40 sm:right-5 sm:bottom-5 print:hidden">
      <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
        <Tooltip open={open ? false : undefined}>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    size="lg"
                    onPointerDown={() => {
                      if (!open) pendingSelectionRef.current = getSelectedPageText()
                    }}
                    aria-label="Dịch Kanji sang tiếng Nhật (Alt+J)"
                    className="h-11 rounded-full px-3.5 shadow-lg ring-1 shadow-primary/20 ring-primary/25 transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  />
                }
              />
            }
          >
            {open ? <XIcon data-icon="inline-start" /> : <LanguagesIcon data-icon="inline-start" />}
            <span className="text-xs font-semibold">{open ? 'Đóng' : 'Dịch Nhật'}</span>
          </TooltipTrigger>
          <TooltipContent side="left">
            Dịch từ Kanji sang tiếng Nhật <Kbd>Alt + J</Kbd>
          </TooltipContent>
        </Tooltip>

        <PopoverContent
          side="top"
          align="end"
          sideOffset={12}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' && !(event.altKey && event.key.toLowerCase() === 'j')) {
              event.nativeEvent.stopPropagation()
            }
          }}
          className="w-[min(calc(100vw-2rem),420px)] gap-0 overflow-hidden rounded-2xl border border-border bg-popover p-0 shadow-2xl"
        >
          <TranslatorPopoverHeader onClose={() => setOpen(false)} />
          <TranslatorSearchForm
            inputRef={inputRef}
            query={query}
            loading={loading}
            hasResult={result !== null}
            showJapaneseReadings={showJapaneseReadings}
            readingsSwitchId={readingsSwitchId}
            onQueryChange={setQuery}
            onClear={() => {
              setQuery('')
              setValidationError(null)
              inputRef.current?.focus()
            }}
            onPaste={handlePaste}
            onSubmit={handleSubmit}
            onSelectSample={(sample) => {
              setQuery(sample)
              runLookup(sample)
            }}
            onShowJapaneseReadingsChange={setShowJapaneseReadings}
          />
          <div className="flex max-h-[min(54vh,410px)] flex-col gap-3.5 overflow-y-auto p-3.5">
            {loading && (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-xs text-muted-foreground">
                <Spinner className="text-primary" />
                <p>Đang tra cứu từ điển Nhật &amp; đối chiếu Hán Việt...</p>
              </div>
            )}
            {!loading && error && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <p>{error}</p>
                {query.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => runLookup(query)}
                    className="mt-2"
                  >
                    Thử lại
                  </Button>
                )}
              </div>
            )}
            {!loading && !error && !result && (
              <div className="flex flex-col items-center justify-center gap-1.5 py-6 text-center text-xs text-muted-foreground">
                <BookOpenIcon className="size-5 text-primary/70" />
                <p className="font-medium text-foreground">
                  Mẹo: Bôi đen Kanji trên bài học rồi bấm <Kbd>Alt+J</Kbd>
                </p>
                <p>Khung dịch sẽ tự điền chữ bạn đang chọn để tra nhanh cách đọc tiếng Nhật.</p>
              </div>
            )}
            {!loading && !error && result && !hasAnyResults && (
              <div className="rounded-xl border border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                Không tìm thấy kết quả phù hợp cho{' '}
                <span className="font-semibold text-foreground" lang="ja">
                  “{result.query}”
                </span>
                . Hãy thử nhập chữ Kanji hoặc từ ghép ngắn gọn hơn.
              </div>
            )}
            {!loading && !error && result && hasAnyResults && (
              <>
                {result.localCompound && <LocalCompoundBanner compound={result.localCompound} />}
                {result.words.length > 0 && (
                  <section className="flex flex-col gap-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Từ vựng &amp; cách đọc tiếng Nhật
                    </h3>
                    <div className="flex flex-col gap-2">
                      {result.words.map((word, index) => (
                        <WordResultCard
                          key={`${word.word}-${word.reading}-${index}`}
                          entry={word}
                          primary={index === 0}
                          speakingText={speakingText}
                          onSpeak={handleSpeak}
                          ttsSupported={ttsSupported}
                          showJapaneseReadings={showJapaneseReadings}
                        />
                      ))}
                    </div>
                  </section>
                )}
                {result.words.length === 0 && result.directTranslation?.vietnamese && (
                  <DirectTranslationSection
                    query={result.query}
                    directTranslation={result.directTranslation}
                    speakingText={speakingText}
                    onSpeak={handleSpeak}
                    ttsSupported={ttsSupported}
                    showJapaneseReadings={showJapaneseReadings}
                  />
                )}
                {result.kanjis.length > 0 && (
                  <KanjiBreakdownSection
                    kanjis={result.kanjis}
                    speakingText={speakingText}
                    onSpeak={handleSpeak}
                    ttsSupported={ttsSupported}
                    showJapaneseReadings={showJapaneseReadings}
                  />
                )}
                {result.examples.length > 0 && (
                  <ExamplesSection
                    examples={result.examples}
                    speakingText={speakingText}
                    onSpeak={handleSpeak}
                    ttsSupported={ttsSupported}
                    showJapaneseReadings={showJapaneseReadings}
                  />
                )}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
