import { useState, useMemo } from 'react'
import { AlertCircle, CheckCircle2, ClipboardPaste, ArrowLeftRight } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { diffJsonStrings, type JsonDiffStatus } from '@core/json-diff'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

const SAMPLE_LEFT = JSON.stringify(
  {
    name: 'it-toolbox',
    version: '1.6.0',
    features: ['json', 'base64', 'regex'],
    config: { darkMode: true, timeout: 5000, legacy: true },
  },
  null,
  2,
)

const SAMPLE_RIGHT = JSON.stringify(
  {
    version: '1.7.0',
    name: 'it-toolbox',
    features: ['regex', 'json', 'base64'],
    config: { timeout: 3000, darkMode: true, cache: 'edge' },
    newField: 42,
  },
  null,
  2,
)

function formatPreview(value: unknown): string {
  if (value === undefined) return ''
  if (typeof value === 'string') return JSON.stringify(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

const STATUS_STYLE: Record<JsonDiffStatus, { label: string; badge: string; row: string }> = {
  added: {
    label: '新增',
    badge: 'bg-emerald-500/15 text-emerald-400',
    row: 'border-emerald-500/30 bg-emerald-500/5',
  },
  removed: {
    label: '删除',
    badge: 'bg-rose-500/15 text-rose-400',
    row: 'border-rose-500/30 bg-rose-500/5',
  },
  changed: {
    label: '修改',
    badge: 'bg-amber-500/15 text-amber-400',
    row: 'border-amber-500/30 bg-amber-500/5',
  },
  unchanged: {
    label: '相同',
    badge: 'bg-bg-raised text-text-muted',
    row: 'border-border-base bg-bg-surface/40',
  },
}

export default function JsonDiffTool() {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [ignoreArrayOrder, setIgnoreArrayOrder] = useState(false)
  const [includeUnchanged, setIncludeUnchanged] = useState(false)
  const [filterStatus, setFilterStatus] = useState<'all' | JsonDiffStatus>('all')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const diffResult = useMemo(() => {
    if (!left.trim() || !right.trim()) return null
    return diffJsonStrings(left, right, { ignoreArrayOrder, includeUnchanged })
  }, [left, right, ignoreArrayOrder, includeUnchanged])

  const visibleEntries = useMemo(() => {
    if (!diffResult || !diffResult.ok) return []
    if (filterStatus === 'all') return diffResult.value.entries
    return diffResult.value.entries.filter((e) => e.status === filterStatus)
  }, [diffResult, filterStatus])

  const outputValue = useMemo(() => {
    if (!diffResult || !diffResult.ok) return ''
    return JSON.stringify(diffResult.value.entries, null, 2)
  }, [diffResult])

  const loadSample = () => {
    addRecentTool(meta.id)
    setLeft(SAMPLE_LEFT)
    setRight(SAMPLE_RIGHT)
  }

  const swap = () => {
    setLeft(right)
    setRight(left)
  }

  const reset = () => {
    setLeft('')
    setRight('')
    setIgnoreArrayOrder(false)
    setIncludeUnchanged(false)
    setFilterStatus('all')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col gap-4">
        {/* 工具栏 */}
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={loadSample} className="btn-ghost text-xs">
            <ClipboardPaste className="w-3.5 h-3.5" />
            填入示例
          </button>
          <button onClick={swap} disabled={!left && !right} className="btn-ghost text-xs disabled:opacity-50">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            交换左右
          </button>

          <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreArrayOrder}
              onChange={(e) => setIgnoreArrayOrder(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            忽略数组顺序
          </label>
          <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={includeUnchanged}
              onChange={(e) => setIncludeUnchanged(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            显示未变更字段
          </label>
        </div>

        {/* 双栏 JSON 输入 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">左侧 JSON（原始）</label>
            <textarea
              value={left}
              onChange={(e) => {
                if (!left && e.target.value.trim()) addRecentTool(meta.id)
                setLeft(e.target.value)
              }}
              rows={9}
              spellCheck={false}
              placeholder='{"name": "demo", "version": 1}'
              className="w-full p-3 rounded-xl bg-bg-surface border border-border-base font-mono text-xs leading-relaxed text-text-primary resize-y focus:outline-none focus:border-accent"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">右侧 JSON（目标）</label>
            <textarea
              value={right}
              onChange={(e) => {
                if (!right && e.target.value.trim()) addRecentTool(meta.id)
                setRight(e.target.value)
              }}
              rows={9}
              spellCheck={false}
              placeholder='{"name": "demo", "version": 2}'
              className="w-full p-3 rounded-xl bg-bg-surface border border-border-base font-mono text-xs leading-relaxed text-text-primary resize-y focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {/* 错误提示 */}
        {diffResult && !diffResult.ok && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-rose-400 font-mono">{diffResult.error}</p>
          </div>
        )}

        {/* 差异结果 */}
        {diffResult && diffResult.ok && (
          <div className="flex flex-col gap-3">
            {/* 摘要统计 + 过滤 */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                {(
                  [
                    { key: 'all', label: `全部 (${diffResult.value.entries.length})` },
                    { key: 'added', label: `新增 +${diffResult.value.summary.added}` },
                    { key: 'removed', label: `删除 -${diffResult.value.summary.removed}` },
                    { key: 'changed', label: `修改 ~${diffResult.value.summary.changed}` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setFilterStatus(tab.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      filterStatus === tab.key
                        ? 'bg-accent text-bg-base'
                        : 'bg-bg-surface border border-border-base text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-text-muted">
                相同字段：{diffResult.value.summary.unchanged}
              </span>
            </div>

            {diffResult.value.equal && !includeUnchanged ? (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center gap-2.5 text-emerald-400 text-sm">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                两段 JSON 在结构与值上完全一致（已自动忽略对象键顺序）。
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {visibleEntries.map((entry, idx) => {
                  const style = STATUS_STYLE[entry.status]
                  return (
                    <div
                      key={`${entry.path}-${idx}`}
                      className={`rounded-xl border p-3 flex flex-col gap-1.5 ${style.row}`}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${style.badge}`}>
                          {style.label}
                        </span>
                        <code className="font-mono text-xs font-semibold text-text-primary">
                          {entry.path}
                        </code>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-xs">
                        {entry.status !== 'added' && (
                          <div className="px-2.5 py-1.5 rounded-lg bg-bg-base/60 border border-border-base/60 overflow-x-auto">
                            <span className="text-rose-400 select-none mr-1.5">-</span>
                            <span className="text-text-secondary">{formatPreview(entry.leftValue)}</span>
                          </div>
                        )}
                        {entry.status !== 'removed' && (
                          <div className="px-2.5 py-1.5 rounded-lg bg-bg-base/60 border border-border-base/60 overflow-x-auto">
                            <span className="text-emerald-400 select-none mr-1.5">+</span>
                            <span className="text-text-primary">{formatPreview(entry.rightValue)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
                {visibleEntries.length === 0 && (
                  <div className="rounded-xl bg-bg-surface border border-border-base p-4 text-center text-xs text-text-muted">
                    当前筛选条件下无差异项
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
