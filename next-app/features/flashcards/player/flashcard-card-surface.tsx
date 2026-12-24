'use client'

import { EyeIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { CardContent } from '@/components/ui/card'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

import { useFlashcardPlayer } from './flashcard-context'
import { getCardPrimaryText } from './flashcard-queue-reducer'

export function FlashcardCardSurface() {
  const { state, actions } = useFlashcardPlayer()
  const { displayedCard, displayedFlipped } = state

  if (!displayedCard) return null

  const primaryText = getCardPrimaryText(displayedCard)

  return (
    <CardContent className="flex flex-col gap-4">
      <Separator />

      <div
        role="button"
        tabIndex={0}
        data-flashcard-flip=""
        aria-pressed={displayedFlipped}
        aria-label={
          displayedFlipped
            ? `Thẻ ${primaryText} đang mở đáp án. Bấm hoặc nhấn Space để úp lại mặt trước.`
            : `Thẻ ${primaryText} mặt trước. Bấm hoặc nhấn Space để lật xem đáp án.`
        }
        onClick={actions.flip}
        className={cn(
          'group flex min-h-72 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border bg-muted/30 p-6 text-center transition-all duration-200 ease-out outline-none select-none hover:border-ring/40 hover:bg-muted/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 motion-reduce:transition-none sm:p-8',
          displayedFlipped && 'bg-muted/20'
        )}
      >
        <span
          className={cn(
            'font-semibold tracking-wide transition-transform duration-200 ease-out motion-reduce:transition-none',
            displayedCard.itemType === 'KANJI' ? 'text-6xl sm:text-7xl' : 'text-5xl sm:text-6xl'
          )}
        >
          {primaryText}
        </span>

        {!displayedFlipped ? (
          <div className="flex flex-col items-center gap-2.5">
            <p className="max-w-md text-sm text-muted-foreground">
              Tự nhớ âm Hán Việt và nghĩa tiếng Việt, sau đó chạm vào thẻ hoặc nhấn{' '}
              <Kbd>Space</Kbd> để kiểm tra.
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-2xl border bg-background/80 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-xs transition-colors group-hover:bg-background">
              <EyeIcon className="size-3.5" />
              Chạm để lật mặt sau
              <Kbd>Space</Kbd>
            </span>
          </div>
        ) : displayedCard.itemType === 'KANJI' ? (
          <div className="flex w-full max-w-xl animate-in flex-col gap-3 rounded-2xl border bg-card p-5 text-left shadow-xs duration-200 fade-in-0 zoom-in-95 motion-reduce:animate-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge>{displayedCard.kanji.hanViet}</Badge>
              <div className="flex flex-wrap gap-1.5">
                {displayedCard.kanji.radicals.map((rad) => (
                  <Badge key={rad.radicalId} variant={rad.isPrimary ? 'secondary' : 'outline'}>
                    {rad.symbol} · {rad.nameVi} ({rad.meaningVi})
                    {rad.isPrimary ? ' · Chính' : ''}
                  </Badge>
                ))}
              </div>
            </div>
            <p className="text-base font-semibold">Nghĩa: {displayedCard.kanji.meaningVi}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Chiết tự: {displayedCard.kanji.mnemonic}
            </p>
          </div>
        ) : (
          <div className="flex w-full max-w-xl animate-in flex-col gap-3 rounded-2xl border bg-card p-5 text-left shadow-xs duration-200 fade-in-0 zoom-in-95 motion-reduce:animate-none">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{displayedCard.compound.hanViet}</Badge>
              <Badge variant="outline">Từ ghép</Badge>
            </div>
            <p className="text-base font-semibold">Nghĩa: {displayedCard.compound.meaningVi}</p>
            {displayedCard.compound.note && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Giải thích: {displayedCard.compound.note}
              </p>
            )}
          </div>
        )}
      </div>
    </CardContent>
  )
}
