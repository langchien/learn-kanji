'use client'

import * as React from 'react'
import { SparklesIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import type {
  ExampleSentenceItem,
  JapaneseLookupResult,
  WordLookupEntry,
} from '@/lib/japanese-lookup-helpers'
import { cn } from '@/lib/utils'
import { CopyButton, SpeakButton } from './translator-popover-header'

export function LocalCompoundBanner({
  compound,
}: {
  compound: NonNullable<JapaneseLookupResult['localCompound']>
}) {
  return (
    <div className="rounded-xl border border-primary/25 bg-accent/10 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SparklesIcon className="size-3.5 text-primary" />
          <span className="text-[11px] font-semibold text-primary">Có trong kho học tập</span>
        </div>
        <Badge variant="outline" className="h-4 text-[10px]">
          {compound.hanViet}
        </Badge>
      </div>
      <p className="mt-1 text-xs font-medium text-foreground">{compound.meaningVi}</p>
      {compound.note && <p className="mt-0.5 text-[11px] text-muted-foreground">{compound.note}</p>}
    </div>
  )
}

export function WordResultCard({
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

export function DirectTranslationSection({
  query,
  directTranslation,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  query: string
  directTranslation: NonNullable<JapaneseLookupResult['directTranslation']>
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        Dịch nhanh tiếng Nhật → Việt
      </h3>
      <div className="rounded-xl border border-primary/25 bg-primary/[0.04] p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-bold" lang="ja">
              {query}
            </p>
            {showJapaneseReadings && directTranslation.romaji && (
              <p className="font-mono text-xs text-muted-foreground">
                /{directTranslation.romaji}/
              </p>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <SpeakButton
              text={query}
              speakingText={speakingText}
              onSpeak={onSpeak}
              supported={ttsSupported}
            />
            <CopyButton value={query} label="Sao chép" />
          </div>
        </div>
        <p className="mt-2 text-sm font-medium text-foreground">{directTranslation.vietnamese}</p>
      </div>
    </section>
  )
}

export function ExamplesSection({
  examples,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  examples: ExampleSentenceItem[]
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  return (
    <>
      <Separator />
      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Ví dụ tiếng Nhật
        </h3>
        <div className="flex flex-col gap-2">
          {examples.map((ex, idx) => (
            <div
              key={`${ex.japanese}-${idx}`}
              className="rounded-xl border border-border bg-card/60 p-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm leading-relaxed font-medium text-foreground" lang="ja">
                  {ex.segments.map((seg, segIdx) =>
                    showJapaneseReadings && seg.reading ? (
                      <ruby key={segIdx} className="mr-0.5">
                        {seg.text}
                        <rt className="text-[10px] font-normal text-primary">{seg.reading}</rt>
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
                    onSpeak={onSpeak}
                    label="Nghe câu ví dụ"
                    supported={ttsSupported}
                  />
                  <CopyButton value={ex.japanese} label="Sao chép câu" />
                </div>
              </div>
              {ex.vietnamese && (
                <p className="mt-1 text-xs font-medium text-foreground/90">{ex.vietnamese}</p>
              )}
              {ex.english && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">{ex.english}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
