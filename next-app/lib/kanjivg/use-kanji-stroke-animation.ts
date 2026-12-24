'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'

import { kanjiVgSvgQueryOptions } from '@/lib/kanjivg/queries'

export type PlaybackSpeed = '0.5' | '1' | '2'
export type LoadStatus = 'loading' | 'ready' | 'error'

export function useKanjiStrokeAnimation(character: string, speed: PlaybackSpeed) {
  const query = useQuery(kanjiVgSvgQueryOptions(character))
  const svgData = query.data ?? null
  const status: LoadStatus = query.isPending
    ? 'loading'
    : query.isError || !svgData
      ? 'error'
      : 'ready'

  const [isPlaying, setIsPlaying] = React.useState(true)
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
        return el ? Math.max(1, el.getTotalLength()) : 100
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

  return {
    status,
    svgData,
    isPlaying,
    isFinished,
    activeStrokeIndex,
    pathRefs,
    handleReplay,
    handleTogglePlayPause,
  }
}
