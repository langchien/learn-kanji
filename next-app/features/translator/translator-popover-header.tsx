'use client'

import * as React from 'react'
import {
  CheckIcon,
  ClipboardPasteIcon,
  CopyIcon,
  LanguagesIcon,
  SearchIcon,
  Volume2Icon,
  XIcon,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const SAMPLE_QUERIES = ['電車', '勉強', '約束', '桜'] as const

export function getSelectedPageText(): string {
  if (typeof window === 'undefined') return ''
  const cleaned = (window.getSelection()?.toString() ?? '').trim().replace(/\s+/g, ' ')
  return cleaned && cleaned.length <= 40 ? cleaned : ''
}

export function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  return window.speechSynthesis
}

export function speakJapaneseText(text: string, onStart?: () => void, onEnd?: () => void) {
  const synth = getSpeechSynthesis()
  const cleaned = text.replace(/\./g, '').trim()
  if (!synth || !cleaned) return

  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(cleaned)
  utterance.lang = 'ja-JP'
  utterance.rate = 0.92
  const jaVoice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('ja')) ?? null
  if (jaVoice) utterance.voice = jaVoice

  utterance.onstart = () => onStart?.()
  utterance.onend = () => onEnd?.()
  utterance.onerror = () => onEnd?.()
  synth.speak(utterance)
}

export function CopyButton({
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

  const iconAttr = compact ? 'inline-start' : undefined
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
        {copied ? (
          <CheckIcon data-icon={iconAttr} className="text-primary" />
        ) : (
          <CopyIcon data-icon={iconAttr} />
        )}
        {compact && <span>{copied ? 'Đã chép' : label}</span>}
      </TooltipTrigger>
      <TooltipContent>{copied ? 'Đã sao chép!' : label}</TooltipContent>
    </Tooltip>
  )
}

export function SpeakButton({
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

export function TranslatorPopoverHeader({ onClose }: { onClose: () => void }) {
  return (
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
          onClick={onClose}
          aria-label="Đóng khung dịch"
        >
          <XIcon />
        </Button>
      </div>
    </div>
  )
}

export function TranslatorSearchForm({
  inputRef,
  query,
  loading,
  hasResult,
  showJapaneseReadings,
  readingsSwitchId,
  onQueryChange,
  onClear,
  onPaste,
  onSubmit,
  onSelectSample,
  onShowJapaneseReadingsChange,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>
  query: string
  loading: boolean
  hasResult: boolean
  showJapaneseReadings: boolean
  readingsSwitchId: string
  onQueryChange: (value: string) => void
  onClear: () => void
  onPaste: () => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onSelectSample: (sample: string) => void
  onShowJapaneseReadingsChange: (checked: boolean) => void
}) {
  return (
    <form onSubmit={onSubmit} className="border-b p-3">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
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
                onClick={onClear}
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
                    onClick={onPaste}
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
          {loading ? <Spinner data-icon="inline-start" /> : <SearchIcon data-icon="inline-start" />}
          <span>Tra</span>
        </Button>
      </div>

      {!hasResult && !loading && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>Thử nhanh:</span>
          {SAMPLE_QUERIES.map((sample) => (
            <Button
              variant="outline"
              size="xs"
              key={sample}
              type="button"
              onClick={() => onSelectSample(sample)}
              className="font-medium"
              lang="ja"
            >
              {sample}
            </Button>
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
          onCheckedChange={onShowJapaneseReadingsChange}
        />
      </div>
    </form>
  )
}
