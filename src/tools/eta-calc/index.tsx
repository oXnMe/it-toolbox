import { useState, useMemo } from 'react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { meta } from './meta'

type TimeUnit = 'ms' | 's' | 'min' | 'h'

const UNIT_MS: Record<TimeUnit, number> = {
  ms: 1,
  s: 1000,
  min: 60_000,
  h: 3_600_000,
}

function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 秒'
  const totalSec = Math.round(ms / 1000)
  const d = Math.floor(totalSec / 86400)
  const h = Math.floor((totalSec % 86400) / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const parts: string[] = []
  if (d) parts.push(`${d} 天`)
  if (h) parts.push(`${h} 小时`)
  if (m) parts.push(`${m} 分`)
  if (s || parts.length === 0) parts.push(`${s} 秒`)
  return parts.join(' ')
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default function EtaCalculator() {
  const [totalElements, setTotalElements] = useState(1000)
  const [completedElements, setCompletedElements] = useState(120)
  const [spanElements, setSpanElements] = useState(10)
  const [spanDuration, setSpanDuration] = useState(5)
  const [spanUnit, setSpanUnit] = useState<TimeUnit>('s')
  const [startTime, setStartTime] = useState(() => toLocalInputValue(new Date()))

  const calc = useMemo(() => {
    const total = Math.max(0, totalElements)
    const done = Math.max(0, Math.min(total, completedElements))
    const remaining = Math.max(0, total - done)
    const perUnitMs = spanElements > 0 ? (spanDuration * UNIT_MS[spanUnit]) / spanElements : 0
    const totalMs = total * perUnitMs
    const remainingMs = remaining * perUnitMs
    const startDate = new Date(startTime)
    const baseMs = Number.isNaN(startDate.getTime()) ? Date.now() : startDate.getTime()
    const endAt = new Date(baseMs + totalMs)
    const finishFromNow = new Date(Date.now() + remainingMs)
    const progress = total > 0 ? (done / total) * 100 : 0
    const perSecond = perUnitMs > 0 ? 1000 / perUnitMs : 0

    return {
      remaining,
      totalMs,
      remainingMs,
      endAt,
      finishFromNow,
      progress,
      perSecond,
    }
  }, [totalElements, completedElements, spanElements, spanDuration, spanUnit, startTime])

  const reset = () => {
    setTotalElements(1000)
    setCompletedElements(120)
    setSpanElements(10)
    setSpanDuration(5)
    setSpanUnit('s')
    setStartTime(toLocalInputValue(new Date()))
  }

  return (
    <ToolLayout
      meta={meta}
      onReset={reset}
      outputValue={`预计剩余 ${formatDurationMs(calc.remainingMs)}，预计完成时刻 ${calc.finishFromNow.toLocaleString('zh-CN')}`}
    >
      <div className="flex flex-col gap-5 max-w-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              任务总量（条/文件/MB）
            </label>
            <input
              type="number"
              min={1}
              value={totalElements}
              onChange={(e) => setTotalElements(Math.max(0, Number(e.target.value) || 0))}
              className="tool-input font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              已完成数量
            </label>
            <input
              type="number"
              min={0}
              value={completedElements}
              onChange={(e) => setCompletedElements(Math.max(0, Number(e.target.value) || 0))}
              className="tool-input font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              每处理数量
            </label>
            <input
              type="number"
              min={1}
              value={spanElements}
              onChange={(e) => setSpanElements(Math.max(1, Number(e.target.value) || 1))}
              className="tool-input font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              耗时
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={0.1}
                step="any"
                value={spanDuration}
                onChange={(e) => setSpanDuration(Math.max(0, Number(e.target.value) || 0))}
                className="tool-input font-mono flex-1"
              />
              <select
                value={spanUnit}
                onChange={(e) => setSpanUnit(e.target.value as TimeUnit)}
                className="px-2.5 py-2 rounded-lg bg-bg-surface border border-border-base text-xs text-text-primary"
              >
                <option value="ms">毫秒</option>
                <option value="s">秒</option>
                <option value="min">分钟</option>
                <option value="h">小时</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              开始时刻
            </label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="tool-input font-mono text-xs"
            />
          </div>
        </div>

        {/* 进度条 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-muted">当前进度（剩余 {calc.remaining.toLocaleString()}）</span>
            <span className="font-mono font-semibold text-accent">{calc.progress.toFixed(1)}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-bg-raised overflow-hidden">
            <div className="h-full bg-accent transition-all" style={{ width: `${Math.min(100, calc.progress)}%` }} />
          </div>
        </div>

        {/* 估算结果 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-bg-surface border border-border-base p-4">
            <div className="text-xs text-text-muted mb-1">预计剩余耗时</div>
            <div className="font-mono text-xl font-bold text-accent">{formatDurationMs(calc.remainingMs)}</div>
            <div className="text-xs text-text-muted mt-1">
              预计完成时刻：{calc.finishFromNow.toLocaleString('zh-CN')}
            </div>
          </div>
          <div className="rounded-xl bg-bg-surface border border-border-base p-4">
            <div className="text-xs text-text-muted mb-1">总计所需耗时</div>
            <div className="font-mono text-xl font-bold text-text-primary">{formatDurationMs(calc.totalMs)}</div>
            <div className="text-xs text-text-muted mt-1">
              平均吞吐：{calc.perSecond.toFixed(2)} 单位/秒 · 从开始算至 {calc.endAt.toLocaleString('zh-CN')}
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
