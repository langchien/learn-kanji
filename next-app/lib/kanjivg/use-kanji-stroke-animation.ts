'use client'

import * as React from 'react'

import { getKanjiSvgPath } from '@/lib/kanjivg/path'
import { parseKanjiVgSvg, type ParsedKanjiVgSvg } from '@/lib/kanjivg/svg-parser'

export type PlaybackSpeed = '0.5' | '1' | '2'
export type LoadStatus = 'loading' | 'ready' | 'error'

export function useKanjiStrokeAnimation(character: string, speed: PlaybackSpeed) {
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
        if (!cancelled) setStatus('error')
      })
      return () => {
        cancelled = true
        controller.abort()
      }
    }

    fetch(svgPath, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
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
        if (!cancelled) setStatus('error')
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
