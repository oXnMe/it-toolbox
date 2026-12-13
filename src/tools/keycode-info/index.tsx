import { useState, useEffect, useCallback } from 'react'
import { Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

interface KeySnapshot {
  key: string
  code: string
  keyCode: number
  location: number
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
  repeat: boolean
  timestamp: number
}

const LOCATION_LABELS: Record<number, string> = {
  0: '0 (Standard 标准键区)',
  1: '1 (Left 左侧修饰键)',
  2: '2 (Right 右侧修饰键)',
  3: '3 (Numpad 小键盘)',
}

export default function KeycodeInfo() {
  const [current, setCurrent] = useState<KeySnapshot | null>(null)
  const [history, setHistory] = useState<KeySnapshot[]>([])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  const copyField = useCallback(
    async (id: string, val: string) => {
      await copy(val)
      setCopiedKey(id)
      setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 1500)
    },
    [copy],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      e.preventDefault()

      const snap: KeySnapshot = {
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
        location: e.location,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        repeat: e.repeat,
        timestamp: Date.now(),
      }
      addRecentTool(meta.id)
      setCurrent(snap)
      setHistory((prev) => [snap, ...prev].slice(0, 12))
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [addRecentTool])

  const reset = () => {
    setCurrent(null)
    setHistory([])
  }

  const outputValue = current
    ? JSON.stringify(
        {
          key: current.key,
          code: current.code,
          keyCode: current.keyCode,
          location: current.location,
        },
        null,
        2,
      )
    : ''

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col gap-5 max-w-4xl">
        {/* 实时主展示卡 */}
        <div className="rounded-2xl bg-bg-surface border border-border-base p-8 flex flex-col items-center justify-center gap-3 text-center">
          {current ? (
            <>
              <div className="text-xs text-text-muted uppercase tracking-wider">按下任意键实时捕获</div>
              <div className="px-6 py-3 rounded-xl bg-bg-raised border border-accent/40 font-mono text-4xl font-bold text-accent">
                {current.key === ' ' ? 'Space' : current.key}
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-center mt-1">
                {(
                  [
                    ['Ctrl', current.ctrlKey],
                    ['Shift', current.shiftKey],
                    ['Alt', current.altKey],
                    ['Meta / Cmd', current.metaKey],
                  ] as const
                ).map(([name, active]) => (
                  <span
                    key={name}
                    className={`px-2.5 py-0.5 rounded-md text-xs font-mono ${
                      active
                        ? 'bg-accent text-bg-base font-semibold'
                        : 'bg-bg-raised text-text-muted border border-border-base'
                    }`}
                  >
                    {name}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="py-6 flex flex-col items-center gap-2">
              <div className="text-lg font-medium text-text-primary">按下键盘上的任意按键</div>
              <div className="text-xs text-text-muted">
                将实时展示 event.key、event.code、keyCode、location 与组合修饰键状态
              </div>
            </div>
          )}
        </div>

        {/* 详细字段卡片 */}
        {current && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                { id: 'key', label: 'event.key', val: current.key === ' ' ? '" " (Space)' : current.key, copyVal: current.key },
                { id: 'code', label: 'event.code', val: current.code, copyVal: current.code },
                { id: 'keyCode', label: 'event.keyCode (已弃用)', val: String(current.keyCode), copyVal: String(current.keyCode) },
                { id: 'loc', label: 'event.location', val: LOCATION_LABELS[current.location] ?? String(current.location), copyVal: String(current.location) },
              ] as const
            ).map((card) => (
              <div
                key={card.id}
                className="rounded-xl bg-bg-surface border border-border-base p-3.5 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-text-muted">{card.label}</div>
                  <div className="font-mono text-sm font-semibold text-text-primary mt-1 break-all">
                    {card.val}
                  </div>
                </div>
                <button
                  onClick={() => void copyField(card.id, card.copyVal)}
                  className="p-1.5 rounded-lg hover:bg-bg-raised text-text-muted hover:text-accent transition-colors flex-shrink-0"
                >
                  {copiedKey === card.id ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 最近按键历史 */}
        {history.length > 0 && (
          <div className="rounded-xl bg-bg-surface border border-border-base p-4">
            <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2.5">
              最近按键历史（最多 12 条）
            </div>
            <div className="flex flex-wrap gap-2">
              {history.map((h, i) => (
                <button
                  key={`${h.timestamp}-${i}`}
                  onClick={() => setCurrent(h)}
                  className="px-2.5 py-1 rounded-lg bg-bg-raised hover:border-accent/50 border border-border-base font-mono text-xs text-text-primary transition-colors"
                >
                  {h.key === ' ' ? 'Space' : h.key}
                  <span className="text-text-muted ml-1.5">({h.code})</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
