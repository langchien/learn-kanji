'use client'

import * as React from 'react'
import {
  BookOpenIcon,
  CheckIcon,
  ClipboardPasteIcon,
  CopyIcon,
  LanguagesIcon,
  Loader2Icon,
  SearchIcon,
  SparklesIcon,
  Volume2Icon,
  XIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type {
  JapaneseLookupResult,
  KanjiDetailItem,
  WordLookupEntry,
} from '@/lib/japanese-lookup-helpers'
import { cn } from '@/lib/utils'

const SAMPLE_QUERIES = ['電車', '勉強', '約束', '桜'] as const

function getSelectedPageText(): string {
  if (typeof window === 'undefined') return ''
  const raw = window.getSelection()?.toString() ?? ''
  const cleaned = raw.trim().replace(/\s+/g, ' ')
  if (!cleaned || cleaned.length > 40) return ''
  return cleaned
}

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null
  if (!('speechSynthesis' in window)) return null
  return window.speechSynthesis
}

function speakJapaneseText(text: string, onStart?: () => void, onEnd?: () => void) {
  const synth = getSpeechSynthesis()
  const cleaned = text.replace(/\./g, '').trim()
  if (!synth || !cleaned) return

  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(cleaned)
  utterance.lang = 'ja-JP'
  utterance.rate = 0.92

  const voices = synth.getVoices()
  const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ?? null
  if (jaVoice) {
    utterance.voice = jaVoice
  }

  utterance.onstart = () => onStart?.()
  utterance.onend = () => onEnd?.()
  utterance.onerror = () => onEnd?.()

  synth.speak(utterance)
}

function CopyButton({
  value,
  label,
  compact = false,
}: {
  value: string
  label: string
  compact?: boolean
}) {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size={compact ? 'xs' : 'icon-xs'}
            onClick={handleCopy}
            aria-label={label}
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        {copied ? <CheckIcon className="text-primary" /> : <CopyIcon />}
        {compact && <span>{copied ? 'Đã chép' : label}</span>}
      </TooltipTrigger>
      <TooltipContent>{copied ? 'Đã sao chép!' : label}</TooltipContent>
    </Tooltip>
  )
}

function SpeakButton({
  text,
  speakingText,
  onSpeak,
  label = 'Nghe phát âm tiếng Nhật',
  supported,
}: {
  text: string
  speakingText: string | null
  onSpeak: (text: string) => void
  label?: string
  supported: boolean
}) {
  if (!supported || !text.trim()) return null
  const isSpeaking = speakingText === text

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={isSpeaking ? 'secondary' : 'ghost'}
            size="icon-xs"
            onClick={() => onSpeak(text)}
            aria-label={label}
            className={cn('text-muted-foreground hover:text-primary', isSpeaking && 'text-primary')}
          />
        }
      >
        <Volume2Icon className={cn(isSpeaking && 'animate-pulse')} />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function WordResultCard({
  entry,
  primary = false,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  entry: WordLookupEntry
  primary?: boolean
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  const speakTarget = entry.reading || entry.word

  return (
    <div
      className={cn(
        'rounded-xl border p-3 transition-colors',
        primary ? 'border-primary/25 bg-primary/[0.04]' : 'border-border bg-card/60'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={cn(
                'font-bold tracking-tight text-foreground',
                primary ? 'text-xl' : 'text-base'
              )}
              lang="ja"
            >
              {entry.word}
            </span>
            {showJapaneseReadings && entry.reading && entry.reading !== entry.word && (
              <span className="text-sm font-medium text-primary" lang="ja">
                {entry.reading}
              </span>
            )}
            {showJapaneseReadings && entry.romaji && (
              <span className="font-mono text-xs text-muted-foreground">/{entry.romaji}/</span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1">
            {entry.isCommon && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                Phổ biến
              </Badge>
            )}
            {entry.jlpt.map((level) => (
              <Badge key={level} variant="outline" className="h-4 px-1.5 text-[10px]">
                {level}
              </Badge>
            ))}
            {entry.partsOfSpeech.map((pos) => (
              <span key={pos} className="text-[11px] text-muted-foreground">
                · {pos}
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <SpeakButton
            text={speakTarget}
            speakingText={speakingText}
            onSpeak={onSpeak}
            supported={ttsSupported}
          />
          <CopyButton value={entry.word} label="Sao chép Kanji" />
          {showJapaneseReadings && entry.reading && entry.reading !== entry.word && (
            <CopyButton value={entry.reading} label="Kana" compact />
          )}
        </div>
      </div>

      {entry.meaningsVi.length > 0 && (
        <p className="mt-2 text-sm font-medium text-foreground">{entry.meaningsVi.join('; ')}</p>
      )}
      {entry.meaningsEn.length > 0 && (
        <p className="mt-0.5 text-xs text-muted-foreground">EN: {entry.meaningsEn.join('; ')}</p>
      )}

      {showJapaneseReadings && entry.otherReadings.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>Cách viết/đọc khác:</span>
          {entry.otherReadings.map((alt) => (
            <Badge
              key={`${alt.word}-${alt.reading}`}
              variant="outline"
              className="font-normal"
              lang="ja"
            >
              {alt.word}
              {alt.reading && alt.reading !== alt.word ? ` (${alt.reading})` : ''}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

function KanjiBreakdownCard({
  item,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  item: KanjiDetailItem
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-2.5">
      <div className="flex items-start gap-2.5">
        <div
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-2xl font-bold text-foreground"
          lang="ja"
        >
          {item.character}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.hanViet && (
              <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                {item.hanViet}
              </Badge>
            )}
            {item.jlpt && (
              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                {item.jlpt}
              </Badge>
            )}
            {item.strokeCount !== null && (
              <span className="text-[11px] text-muted-foreground">{item.strokeCount} nét</span>
            )}
            <div className="ml-auto flex items-center gap-0.5">
              <CopyButton value={item.character} label="Sao chép chữ Hán" />
            </div>
          </div>

          {item.meaningVi && (
            <p className="mt-1 text-xs font-medium text-foreground">{item.meaningVi}</p>
          )}
          {item.meaningEn.length > 0 && (
            <p className="text-[11px] text-muted-foreground">{item.meaningEn.join(', ')}</p>
          )}

          {showJapaneseReadings && (item.onyomi.length > 0 || item.kunyomi.length > 0) && (
            <div className="mt-1.5 space-y-1 text-[11px]">
              {item.onyomi.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-medium text-muted-foreground">Âm On:</span>
                  {item.onyomi.map((reading) => (
                    <button
                      key={reading}
                      type="button"
                      disabled={!ttsSupported}
                      onClick={() => onSpeak(reading)}
                      title={ttsSupported ? `Nghe phát âm ${reading}` : undefined}
                      className={cn(
                        'rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-medium text-foreground transition-colors',
                        ttsSupported && 'hover:border-primary/50 hover:text-primary',
                        speakingText === reading && 'border-primary text-primary'
                      )}
                      lang="ja"
                    >
                      {reading}
                    </button>
                  ))}
                </div>
              )}

              {item.kunyomi.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-medium text-muted-foreground">Âm Kun:</span>
                  {item.kunyomi.map((reading) => (
                    <button
                      key={reading}
                      type="button"
                      disabled={!ttsSupported}
                      onClick={() => onSpeak(reading)}
                      title={ttsSupported ? `Nghe phát âm ${reading}` : undefined}
                      className={cn(
                        'rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-medium text-foreground transition-colors',
                        ttsSupported && 'hover:border-primary/50 hover:text-primary',
                        speakingText === reading && 'border-primary text-primary'
                      )}
                      lang="ja"
                    >
                      {reading}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const subscribeNoop = () => () => {}
const getTtsServerSnapshot = () => false
const getTtsClientSnapshot = () => getSpeechSynthesis() !== null

export function KanjiTranslatorFab() {
  const readingsSwitchId = React.useId()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [result, setResult] = React.useState<JapaneseLookupResult | null>(null)
  const [speakingText, setSpeakingText] = React.useState<string | null>(null)
  const [showJapaneseReadings, setShowJapaneseReadings] = React.useState(false)
  const ttsSupported = React.useSyncExternalStore(
    subscribeNoop,
    getTtsClientSnapshot,
    getTtsServerSnapshot
  )

  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const pendingSelectionRef = React.useRef<string>('')
  const abortRef = React.useRef<AbortController | null>(null)

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort()
      getSpeechSynthesis()?.cancel()
    }
  }, [])

  const runLookup = React.useCallback(async (rawInput: string) => {
    const cleaned = rawInput.trim().replace(/\s+/g, ' ')
    if (!cleaned) {
      setError('Hãy nhập chữ Kanji hoặc từ ghép để tra cứu.')
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`/api/japanese-lookup?q=${encodeURIComponent(cleaned)}`, {
        signal: controller.signal,
      })
      const payload = (await res.json()) as {
        data?: JapaneseLookupResult
        error?: string
      }

      if (!res.ok || !payload.data) {
        setError(payload.error ?? 'Không thể tra cứu từ lúc này.')
        return
      }

      setResult(payload.data)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
      setError('Lỗi kết nối khi tra từ điển. Vui lòng thử lại.')
    } finally {
      if (abortRef.current === controller) {
        setLoading(false)
      }
    }
  }, [])

  const openWithSelection = React.useCallback(
    (selectedText?: string) => {
      const text = (selectedText ?? getSelectedPageText()).trim()
      setOpen(true)
      if (text) {
        setQuery(text)
        void runLookup(text)
      }
      window.requestAnimationFrame(() => {
        inputRef.current?.focus()
        if (!text) {
          inputRef.current?.select()
        }
      })
    },
    [runLookup]
  )

  React.useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        if (open) {
          setOpen(false)
        } else {
          openWithSelection(getSelectedPageText())
        }
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [open, openWithSelection])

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
      void runLookup(truncated)
      inputRef.current?.focus()
    } catch {
      setError('Trình duyệt chưa cấp quyền đọc clipboard.')
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void runLookup(query)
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
                      if (!open) {
                        pendingSelectionRef.current = getSelectedPageText()
                      }
                    }}
                    aria-label="Dịch Kanji sang tiếng Nhật (Alt+J)"
                    className="h-11 rounded-full px-3.5 shadow-lg ring-1 shadow-primary/20 ring-primary/25 transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  />
                }
              />
            }
          >
            {open ? (
              <>
                <XIcon className="size-4" />
                <span className="text-xs font-semibold">Đóng</span>
              </>
            ) : (
              <>
                <LanguagesIcon className="size-4" />
                <span className="text-xs font-semibold">Dịch Nhật</span>
              </>
            )}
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
            // Keep key presses inside the floating translator from triggering
            // flashcard/quiz window shortcuts while typing or activating buttons.
            if (event.key !== 'Escape' && !(event.altKey && event.key.toLowerCase() === 'j')) {
              event.nativeEvent.stopPropagation()
            }
          }}
          className="w-[min(calc(100vw-2rem),420px)] gap-0 overflow-hidden rounded-2xl border border-border bg-popover p-0 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <LanguagesIcon className="size-4" />
              </div>
              <div>
                <h2 className="text-sm leading-none font-semibold">Dịch Kanji → Tiếng Nhật</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Tra nghĩa tiếng Việt &amp; cấu tạo chữ Hán (tùy chọn mở rộng âm Nhật)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Kbd className="hidden sm:inline-flex">Alt+J</Kbd>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setOpen(false)}
                aria-label="Đóng khung dịch"
              >
                <XIcon />
              </Button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="border-b p-3">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nhập Kanji / từ ghép (VD: 電車)..."
                  aria-label="Nhập chữ Kanji hoặc từ tiếng Nhật"
                  className="h-9 rounded-xl pr-14 text-sm"
                  maxLength={80}
                />
                <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
                  {query && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setQuery('')
                        setError(null)
                        inputRef.current?.focus()
                      }}
                      aria-label="Xóa nội dung"
                      className="text-muted-foreground"
                    >
                      <XIcon />
                    </Button>
                  )}
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={handlePaste}
                          aria-label="Dán từ clipboard"
                          className="text-muted-foreground"
                        />
                      }
                    >
                      <ClipboardPasteIcon />
                    </TooltipTrigger>
                    <TooltipContent>Dán từ clipboard</TooltipContent>
                  </Tooltip>
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={loading || !query.trim()}
                className="h-9 rounded-xl px-3"
              >
                {loading ? <Loader2Icon className="animate-spin" /> : <SearchIcon />}
                <span>Tra</span>
              </Button>
            </div>

            {!result && !loading && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>Thử nhanh:</span>
                {SAMPLE_QUERIES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setQuery(sample)
                      void runLookup(sample)
                    }}
                    className="rounded-lg border border-border bg-muted/50 px-2 py-0.5 font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    lang="ja"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-muted/35 px-2.5 py-1.5">
              <Label
                htmlFor={readingsSwitchId}
                className="cursor-pointer text-[11px] font-normal text-muted-foreground"
              >
                Hiện âm đọc Nhật (On-yomi / Kun-yomi / Kana)
              </Label>
              <Switch
                id={readingsSwitchId}
                size="sm"
                checked={showJapaneseReadings}
                onCheckedChange={setShowJapaneseReadings}
              />
            </div>
          </form>

          <div className="max-h-[min(54vh,410px)] space-y-3.5 overflow-y-auto p-3.5">
            {loading && (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-xs text-muted-foreground">
                <Loader2Icon className="size-5 animate-spin text-primary" />
                <p>Đang tra cứu từ điển Nhật & đối chiếu Hán Việt...</p>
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
                    onClick={() => void runLookup(query)}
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
                {result.localCompound && (
                  <div className="rounded-xl border border-primary/25 bg-accent/10 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <SparklesIcon className="size-3.5 text-primary" />
                        <span className="text-[11px] font-semibold text-primary">
                          Có trong kho học tập
                        </span>
                      </div>
                      <Badge variant="outline" className="h-4 text-[10px]">
                        {result.localCompound.hanViet}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs font-medium text-foreground">
                      {result.localCompound.meaningVi}
                    </p>
                    {result.localCompound.note && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {result.localCompound.note}
                      </p>
                    )}
                  </div>
                )}

                {result.words.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Từ vựng & cách đọc tiếng Nhật
                    </h3>
                    <div className="space-y-2">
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
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Dịch nhanh tiếng Nhật → Việt
                    </h3>
                    <div className="rounded-xl border border-primary/25 bg-primary/[0.04] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-base font-bold" lang="ja">
                            {result.query}
                          </p>
                          {showJapaneseReadings && result.directTranslation.romaji && (
                            <p className="font-mono text-xs text-muted-foreground">
                              /{result.directTranslation.romaji}/
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          <SpeakButton
                            text={result.query}
                            speakingText={speakingText}
                            onSpeak={handleSpeak}
                            supported={ttsSupported}
                          />
                          <CopyButton value={result.query} label="Sao chép" />
                        </div>
                      </div>
                      <p className="mt-2 text-sm font-medium text-foreground">
                        {result.directTranslation.vietnamese}
                      </p>
                    </div>
                  </section>
                )}

                {result.kanjis.length > 0 && (
                  <>
                    <Separator />
                    <section className="space-y-2">
                      <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Cấu tạo &amp; chiết tự từng chữ Kanji
                      </h3>
                      <div className="space-y-2">
                        {result.kanjis.map((item) => (
                          <KanjiBreakdownCard
                            key={item.character}
                            item={item}
                            speakingText={speakingText}
                            onSpeak={handleSpeak}
                            ttsSupported={ttsSupported}
                            showJapaneseReadings={showJapaneseReadings}
                          />
                        ))}
                      </div>
                    </section>
                  </>
                )}

                {result.examples.length > 0 && (
                  <>
                    <Separator />
                    <section className="space-y-2">
                      <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Ví dụ tiếng Nhật
                      </h3>
                      <div className="space-y-2">
                        {result.examples.map((ex, idx) => (
                          <div
                            key={`${ex.japanese}-${idx}`}
                            className="rounded-xl border border-border bg-card/60 p-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className="text-sm leading-relaxed font-medium text-foreground"
                                lang="ja"
                              >
                                {ex.segments.map((seg, segIdx) =>
                                  showJapaneseReadings && seg.reading ? (
                                    <ruby key={segIdx} className="mr-0.5">
                                      {seg.text}
                                      <rt className="text-[10px] font-normal text-primary">
                                        {seg.reading}
                                      </rt>
                                    </ruby>
                                  ) : (
                                    <React.Fragment key={segIdx}>{seg.text}</React.Fragment>
                                  )
                                )}
                              </p>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <SpeakButton
                                  text={ex.japanese}
                                  speakingText={speakingText}
                                  onSpeak={handleSpeak}
                                  label="Nghe câu ví dụ"
                                  supported={ttsSupported}
                                />
                                <CopyButton value={ex.japanese} label="Sao chép câu" />
                              </div>
                            </div>
                            {ex.vietnamese && (
                              <p className="mt-1 text-xs font-medium text-foreground/90">
                                {ex.vietnamese}
                              </p>
                            )}
                            {ex.english && (
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {ex.english}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  </>
                )}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
