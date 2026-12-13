import { useState, useEffect, useRef } from 'react'
import { Play, Pause, Flag, RotateCcw } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

interface LapRecord {
  index: number
  splitMs: number
  totalMs: number
}

function formatChrono(ms: number): string {
  const totalCs = Math.floor(ms / 10)
  const cs = totalCs % 100
  const totalSec = Math.floor(totalCs / 100)
  const s = totalSec % 60
  const m = Math.floor(totalSec / 60) % 60
  const h = Math.floor(totalSec / 3600)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}.${pad(cs)}` : `${pad(m)}:${pad(s)}.${pad(cs)}`
}

export default function ChronometerTool() {
  const [running, setRunning] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [laps, setLaps] = useState<LapRecord[]>([])
  const startRef = useRef<number>(0)
  const carryRef = useRef<number>(0)
  const rafRef = useRef<number | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    if (!running) return
    startRef.current = performance.now()
    const tick = () => {
      setElapsedMs(carryRef.current + (performance.now() - startRef.current))
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      carryRef.current += performance.now() - startRef.current
    }
  }, [running])

  const toggle = () => {
    if (!running) addRecentTool(meta.id)
    setRunning((prev) => !prev)
  }

  const recordLap = () => {
    if (elapsedMs <= 0) return
    setLaps((prev) => {
      const prevTotal = prev[0]?.totalMs ?? 0
      return [
        { index: prev.length + 1, splitMs: elapsedMs - prevTotal, totalMs: elapsedMs },
        ...prev,
      ]
    })
  }

  const reset = () => {
    setRunning(false)
    carryRef.current = 0
    setElapsedMs(0)
    setLaps([])
  }

  const outputValue =
    laps.length > 0
      ? laps
          .slice()
          .reverse()
          .map((l) => `#${l.index}\t分圈 ${formatChrono(l.splitMs)}\t累计 ${formatChrono(l.totalMs)}`)
          .join('\n')
      : formatChrono(elapsedMs)

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col items-center gap-6 max-w-2xl mx-auto">
        <div className="w-full rounded-2xl bg-bg-surface border border-border-base py-10 px-6 text-center">
          <div className="font-mono text-5xl sm:text-6xl font-bold tracking-wider text-accent">
            {formatChrono(elapsedMs)}
          </div>
          <div className="text-xs text-text-muted mt-2">
            {running ? '计时中...' : elapsedMs > 0 ? '已暂停' : '准备就绪'}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap justify-center">
          <button onClick={toggle} className="btn-primary px-6 py-2.5">
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? '暂停' : elapsedMs > 0 ? '继续' : '开始'}
          </button>
          <button onClick={recordLap} disabled={elapsedMs <= 0} className="btn-ghost px-5 py-2.5 disabled:opacity-50">
            <Flag className="w-4 h-4" />
            计次 (Lap)
          </button>
          <button onClick={reset} disabled={elapsedMs <= 0 && laps.length === 0} className="btn-ghost px-5 py-2.5 disabled:opacity-50">
            <RotateCcw className="w-4 h-4" />
            清零
          </button>
        </div>

        {laps.length > 0 && (
          <div className="w-full rounded-xl bg-bg-surface border border-border-base overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-bg-raised text-text-muted">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">圈次</th>
                  <th className="px-4 py-2.5 text-right font-medium">单圈耗时</th>
                  <th className="px-4 py-2.5 text-right font-medium">累计耗时</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-base font-mono">
                {laps.map((lap) => (
                  <tr key={lap.index}>
                    <td className="px-4 py-2.5 text-text-muted">#{lap.index}</td>
                    <td className="px-4 py-2.5 text-right text-accent">{formatChrono(lap.splitMs)}</td>
                    <td className="px-4 py-2.5 text-right text-text-primary">{formatChrono(lap.totalMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
