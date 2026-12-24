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
import { getKanjiSvgPath } from '@/lib/kanjivg/path'
import { parseKanjiVgSvg, type ParsedKanjiVgSvg } from '@/lib/kanjivg/svg-parser'
import { cn } from '@/lib/utils'

type PlaybackSpeed = '0.5' | '1' | '2'
type LoadStatus = 'loading' | 'ready' | 'error'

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

  const [status, setStatus] = React.useState<LoadStatus>('loading')
  const [svgData, setSvgData] = React.useState<ParsedKanjiVgSvg | null>(null)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [isFinished, setIsFinished] = React.useState(false)
  const [activeStrokeIndex, setActiveStrokeIndex] = React.useState(0)

  const pathRefs = React.useRef<(SVGPathElement | null)[]>([])
  const lengthsRef = React.useRef<number[]>([])
  const activeIndexRef = React.useRef(0)
  const strokeProgressRef = React.useRef(0)
  const speedRef = React.useRef(Number(speed))
  const rafRef = React.useRef<number | null>(null)
  const lastFrameTimeRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    speedRef.current = Number(speed)
  }, [speed])

  const applyStrokeDashState = React.useCallback(
    (currentIdx: number, currentProgress: number, finished: boolean) => {
      const total = svgData?.paths.length ?? 0
      for (let i = 0; i < total; i += 1) {
        const pathEl = pathRefs.current[i]
        if (!pathEl) continue
        const len = lengthsRef.current[i] ?? 100
        pathEl.style.strokeDasharray = `${len}`
        if (finished || i < currentIdx) {
          pathEl.style.strokeDashoffset = '0'
        } else if (i === currentIdx) {
          pathEl.style.strokeDashoffset = `${len * (1 - currentProgress)}`
        } else {
          pathEl.style.strokeDashoffset = `${len}`
        }
      }
    },
    [svgData]
  )

  React.useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    let svgPath: string
    try {
      svgPath = getKanjiSvgPath(character)
    } catch {
      queueMicrotask(() => {
        if (!cancelled) {
          setStatus('error')
        }
      })
      return () => {
        cancelled = true
        controller.abort()
      }
    }

    fetch(svgPath, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        return res.text()
      })
      .then((raw) => {
        if (cancelled) return
        const parsed = parseKanjiVgSvg(raw)
        if (!parsed) {
          setStatus('error')
          return
        }
        activeIndexRef.current = 0
        strokeProgressRef.current = 0
        lengthsRef.current = []
        lastFrameTimeRef.current = null
        setSvgData(parsed)
        setActiveStrokeIndex(0)
        setIsFinished(false)
        setStatus('ready')
        setIsPlaying(true)
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('error')
        }
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [character])

  React.useEffect(() => {
    if (!isPlaying || status !== 'ready' || !svgData) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      lastFrameTimeRef.current = null
      return
    }

    if (lengthsRef.current.length !== svgData.paths.length) {
      lengthsRef.current = svgData.paths.map((_, index) => {
        const el = pathRefs.current[index]
        if (!el) return 100
        return Math.max(1, el.getTotalLength())
      })
      applyStrokeDashState(activeIndexRef.current, strokeProgressRef.current, false)
    }

    const totalStrokes = svgData.paths.length

    const tick = (now: number) => {
      const prevTime = lastFrameTimeRef.current
      const dtMs = prevTime === null ? 16 : Math.min(now - prevTime, 64)
      lastFrameTimeRef.current = now

      const currentIdx = activeIndexRef.current
      const len = lengthsRef.current[currentIdx] ?? 60
      const baseDurationMs = Math.max(240, Math.min(680, len * 4))

      strokeProgressRef.current += (dtMs * speedRef.current) / baseDurationMs

      if (strokeProgressRef.current >= 1) {
        if (currentIdx + 1 < totalStrokes) {
          activeIndexRef.current = currentIdx + 1
          strokeProgressRef.current = 0
          setActiveStrokeIndex(activeIndexRef.current)
          applyStrokeDashState(activeIndexRef.current, 0, false)
        } else {
          strokeProgressRef.current = 1
          applyStrokeDashState(totalStrokes - 1, 1, true)
          setIsFinished(true)
          setIsPlaying(false)
          rafRef.current = null
          lastFrameTimeRef.current = null
          return
        }
      } else {
        applyStrokeDashState(currentIdx, strokeProgressRef.current, false)
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      lastFrameTimeRef.current = null
    }
  }, [isPlaying, status, svgData, applyStrokeDashState])

  const handleReplay = () => {
    if (!svgData) return
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    lastFrameTimeRef.current = null
    activeIndexRef.current = 0
    strokeProgressRef.current = 0
    setActiveStrokeIndex(0)
    setIsFinished(false)
    applyStrokeDashState(0, 0, false)
    setIsPlaying(true)
  }

  const handleTogglePlayPause = () => {
    if (!svgData) return
    if (isFinished) {
      handleReplay()
      return
    }
    setIsPlaying((prev) => !prev)
  }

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
              {/* Khung lưới căn nét chữ truyền thống */}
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

              {/* Lớp nét dẫn mờ bên dưới */}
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

              {/* Lớp nét viết chính chạy animation tuần tự */}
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

              {/* Số thứ tự nét */}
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
