'use client'

import * as React from 'react'
import { PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  useKanjiStrokeAnimation,
  type PlaybackSpeed,
} from '@/lib/kanjivg/use-kanji-stroke-animation'
import { cn } from '@/lib/utils'

const SPEED_OPTIONS: { value: PlaybackSpeed; label: string }[] = [
  { value: '0.5', label: '0.5x' },
  { value: '1', label: '1x' },
  { value: '2', label: '2x' },
]

export interface KanjiStrokePlayerProps {
  character: string
  className?: string
}

interface KanjiStrokePlayerInnerProps {
  character: string
  className?: string
  speed: PlaybackSpeed
  showNumbers: boolean
  onSpeedChange: (speed: PlaybackSpeed) => void
  onShowNumbersChange: (checked: boolean) => void
}

function KanjiStrokePlayerInner({
  character,
  className,
  speed,
  showNumbers,
  onSpeedChange,
  onShowNumbersChange,
}: KanjiStrokePlayerInnerProps) {
  const switchId = React.useId()
  const {
    status,
    svgData,
    isPlaying,
    isFinished,
    activeStrokeIndex,
    pathRefs,
    handleReplay,
    handleTogglePlayPause,
  } = useKanjiStrokeAnimation(character, speed)

  const handleSpeedToggle = (nextValues: string[]) => {
    if (nextValues.length === 0) return
    const next = nextValues[nextValues.length - 1]
    if (next === '0.5' || next === '1' || next === '2') {
      onSpeedChange(next)
    }
  }

  const totalStrokes = svgData?.paths.length ?? 0
  const displayedStrokeNumber = totalStrokes > 0 ? Math.min(activeStrokeIndex + 1, totalStrokes) : 0

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border bg-muted/30">
        {status === 'loading' && <Skeleton className="size-full rounded-none" />}

        {status === 'error' && (
          <div className="flex flex-col items-center justify-center gap-2 p-4 text-center">
            <span className="text-7xl leading-none font-normal text-foreground select-none">
              {character}
            </span>
            <span className="text-xs text-muted-foreground">Chưa có dữ liệu nét viết</span>
          </div>
        )}

        {status === 'ready' && svgData && (
          <>
            <svg
              viewBox="0 0 109 109"
              className="size-full text-foreground"
              role="img"
              aria-label={`Thứ tự nét viết chữ ${character}`}
            >
              <g
                className="text-border"
                stroke="currentColor"
                strokeWidth="0.6"
                strokeDasharray="2 2"
                fill="none"
              >
                <line x1="54.5" y1="0" x2="54.5" y2="109" />
                <line x1="0" y1="54.5" x2="109" y2="54.5" />
              </g>

              <g
                className="text-muted-foreground/20"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {svgData.paths.map((stroke) => (
                  <path key={`guide-${stroke.id}`} d={stroke.d} />
                ))}
              </g>

              <g fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                {svgData.paths.map((stroke, index) => {
                  const isCurrentStroke = !isFinished && index === activeStrokeIndex
                  return (
                    <path
                      key={stroke.id}
                      ref={(el) => {
                        pathRefs.current[index] = el
                      }}
                      d={stroke.d}
                      stroke="currentColor"
                      className={cn(isCurrentStroke ? 'text-primary' : 'text-foreground')}
                    />
                  )
                })}
              </g>

              {showNumbers && (
                <g className="fill-muted-foreground select-none" fontSize="8" fontWeight="600">
                  {svgData.numbers.map((num) => (
                    <text key={num.id} transform={num.transform}>
                      {num.label}
                    </text>
                  ))}
                </g>
              )}
            </svg>

            <Badge variant="secondary" className="absolute top-2.5 right-2.5 tabular-nums">
              Nét {displayedStrokeNumber} / {totalStrokes}
            </Badge>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleTogglePlayPause}
                  disabled={status !== 'ready'}
                />
              }
            >
              {isPlaying ? (
                <>
                  <PauseIcon data-icon="inline-start" />
                  Tạm dừng
                </>
              ) : (
                <>
                  <PlayIcon data-icon="inline-start" />
                  {isFinished ? 'Xem lại' : 'Tiếp tục'}
                </>
              )}
            </TooltipTrigger>
            <TooltipContent>
              {isPlaying
                ? 'Tạm dừng nét viết'
                : isFinished
                  ? 'Phát lại từ nét đầu tiên'
                  : 'Tiếp tục vẽ nét hiện tại'}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={handleReplay}
                  disabled={status !== 'ready'}
                  aria-label="Phát lại từ đầu"
                />
              }
            >
              <RotateCcwIcon />
            </TooltipTrigger>
            <TooltipContent>Phát lại từ nét 1</TooltipContent>
          </Tooltip>
        </div>

        <ToggleGroup
          value={[speed]}
          onValueChange={handleSpeedToggle}
          variant="outline"
          size="sm"
          spacing={0}
          aria-label="Tốc độ vẽ nét"
        >
          {SPEED_OPTIONS.map((option) => (
            <ToggleGroupItem key={option.value} value={option.value}>
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2">
        <Label htmlFor={switchId} className="text-xs text-muted-foreground">
          Hiện số thứ tự nét
        </Label>
        <Switch
          id={switchId}
          size="sm"
          checked={showNumbers}
          onCheckedChange={onShowNumbersChange}
          disabled={status !== 'ready'}
        />
      </div>
    </div>
  )
}

export function KanjiStrokePlayer({ character, className }: KanjiStrokePlayerProps) {
  const [speed, setSpeed] = React.useState<PlaybackSpeed>('1')
  const [showNumbers, setShowNumbers] = React.useState(true)

  return (
    <KanjiStrokePlayerInner
      key={character}
      character={character}
      className={className}
      speed={speed}
      showNumbers={showNumbers}
      onSpeedChange={setSpeed}
      onShowNumbersChange={setShowNumbers}
    />
  )
}
