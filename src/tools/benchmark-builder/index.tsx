import { useState, useMemo } from 'react'
import { Plus, Trash2, Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { computeBenchmarkStats } from '@core/p2-tools'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

interface SuiteInput {
  id: number
  name: string
  rawValues: string
}

const INITIAL_SUITES: SuiteInput[] = [
  { id: 1, name: '方案 A (JSON.parse)', rawValues: '12.4, 11.8, 12.1, 12.9, 11.9' },
  { id: 2, name: '方案 B (流式解析)', rawValues: '18.2, 17.6, 19.1, 18.0, 18.5' },
]

function parseNumbers(raw: string): number[] {
  return raw
    .split(/[\s,;，；]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0)
}

export default function BenchmarkBuilder() {
  const [suites, setSuites] = useState<SuiteInput[]>(INITIAL_SUITES)
  const [unit, setUnit] = useState('ms')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const statsList = useMemo(() => {
    const computed = suites
      .map((s) => computeBenchmarkStats(s.name, parseNumbers(s.rawValues)))
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.mean - b.mean)
    return computed
  }, [suites])

  const fastestMean = statsList[0]?.mean ?? 0

  const markdownTable = useMemo(() => {
    if (statsList.length === 0) return ''
    const header = `| 排名 | 方案 | 样本数 | 均值 (${unit}) | 中位数 (${unit}) | 标准差 | 相对最速 |`
    const sep = '|---:|---|---:|---:|---:|---:|---:|'
    const rows = statsList.map((s, i) => {
      const ratio = fastestMean > 0 ? `${(s.mean / fastestMean).toFixed(2)}x` : '1.00x'
      return `| #${i + 1} | ${s.name} | ${s.count} | ${s.mean.toFixed(2)} | ${s.median.toFixed(2)} | ±${s.stdDev.toFixed(2)} | ${ratio} |`
    })
    return [header, sep, ...rows].join('\n')
  }, [statsList, unit, fastestMean])

  const addSuite = () => {
    addRecentTool(meta.id)
    setSuites((prev) => [
      ...prev,
      { id: Date.now(), name: `方案 ${String.fromCharCode(65 + prev.length)}`, rawValues: '' },
    ])
  }

  const updateSuite = (id: number, patch: Partial<SuiteInput>) => {
    setSuites((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  const removeSuite = (id: number) => {
    setSuites((prev) => prev.filter((s) => s.id !== id))
  }

  const reset = () => {
    setSuites(INITIAL_SUITES)
    setUnit('ms')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={markdownTable}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={addSuite} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            新增对比组
          </button>
          <label className="flex items-center gap-1.5 text-xs text-text-muted">
            耗时单位
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-16 px-2 py-1 rounded bg-bg-surface border border-border-base font-mono text-xs text-text-primary"
            />
          </label>
          {markdownTable && (
            <button onClick={() => void copy(markdownTable)} className="btn-ghost text-xs ml-auto">
              {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制 Markdown 表格' : '复制 Markdown 表格'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {suites.map((suite) => (
            <div key={suite.id} className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={suite.name}
                  onChange={(e) => updateSuite(suite.id, { name: e.target.value })}
                  placeholder="测试方案名称"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-sm font-medium text-text-primary focus:outline-none focus:border-accent"
                />
                {suites.length > 1 && (
                  <button
                    onClick={() => removeSuite(suite.id)}
                    className="p-1.5 rounded-lg text-text-muted hover:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={suite.rawValues}
                onChange={(e) => updateSuite(suite.id, { rawValues: e.target.value })}
                placeholder={`输入多次实测耗时（逗号/空格/换行分隔，单位 ${unit}）`}
                spellCheck={false}
                className="w-full p-2.5 rounded-lg bg-bg-raised border border-border-base font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
          ))}
        </div>

        {statsList.length > 0 && (
          <div className="rounded-xl bg-bg-surface border border-border-base overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-bg-raised text-text-muted">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">排名</th>
                  <th className="px-4 py-2.5 text-left font-medium">方案</th>
                  <th className="px-4 py-2.5 text-right font-medium">样本数</th>
                  <th className="px-4 py-2.5 text-right font-medium">均值 ({unit})</th>
                  <th className="px-4 py-2.5 text-right font-medium">中位数</th>
                  <th className="px-4 py-2.5 text-right font-medium">标准差</th>
                  <th className="px-4 py-2.5 text-right font-medium">最小 / 最大</th>
                  <th className="px-4 py-2.5 text-right font-medium">相对最速</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-base font-mono">
                {statsList.map((s, idx) => (
                  <tr key={`${s.name}-${idx}`}>
                    <td className="px-4 py-2.5 text-text-muted">#{idx + 1}</td>
                    <td className="px-4 py-2.5 font-sans font-medium text-text-primary">{s.name}</td>
                    <td className="px-4 py-2.5 text-right text-text-secondary">{s.count}</td>
                    <td className="px-4 py-2.5 text-right text-accent font-semibold">{s.mean.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right text-text-primary">{s.median.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right text-text-secondary">±{s.stdDev.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right text-text-muted">
                      {s.min.toFixed(2)} / {s.max.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-text-primary">
                      {fastestMean > 0 ? `${(s.mean / fastestMean).toFixed(2)}x` : '1.00x'}
                    </td>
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
