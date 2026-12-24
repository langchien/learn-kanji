'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import type { KanjiDetailItem } from '@/lib/japanese-lookup-helpers'
import { cn } from '@/lib/utils'
import { CopyButton } from './translator-popover-header'

export function KanjiBreakdownCard({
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
            <div className="mt-1.5 flex flex-col gap-1 text-[11px]">
              {item.onyomi.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-medium text-muted-foreground">Âm On:</span>
                  {item.onyomi.map((reading) => (
                    <Button
                      variant="outline"
                      size="xs"
                      key={reading}
                      type="button"
                      disabled={!ttsSupported}
                      onClick={() => onSpeak(reading)}
                      title={ttsSupported ? `Nghe phát âm ${reading}` : undefined}
                      className={cn(
                        'font-medium',
                        speakingText === reading && 'border-primary text-primary'
                      )}
                      lang="ja"
                    >
                      {reading}
                    </Button>
                  ))}
                </div>
              )}

              {item.kunyomi.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-medium text-muted-foreground">Âm Kun:</span>
                  {item.kunyomi.map((reading) => (
                    <Button
                      variant="outline"
                      size="xs"
                      key={reading}
                      type="button"
                      disabled={!ttsSupported}
                      onClick={() => onSpeak(reading)}
                      title={ttsSupported ? `Nghe phát âm ${reading}` : undefined}
                      className={cn(
                        'font-medium',
                        speakingText === reading && 'border-primary text-primary'
                      )}
                      lang="ja"
                    >
                      {reading}
                    </Button>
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

export function KanjiBreakdownSection({
  kanjis,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  kanjis: KanjiDetailItem[]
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
          Cấu tạo &amp; chiết tự từng chữ Kanji
        </h3>
        <div className="flex flex-col gap-2">
          {kanjis.map((item) => (
            <KanjiBreakdownCard
              key={item.character}
              item={item}
              speakingText={speakingText}
              onSpeak={onSpeak}
              ttsSupported={ttsSupported}
              showJapaneseReadings={showJapaneseReadings}
            />
          ))}
        </div>
      </section>
    </>
  )
}
