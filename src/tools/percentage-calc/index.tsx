import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '—'
  return Number(n.toFixed(6)).toString()
}

export default function PercentageCalculator() {
  // 1: X% of Y
  const [p1, setP1] = useState('15')
  const [v1, setV1] = useState('240')
  // 2: X is what % of Y
  const [x2, setX2] = useState('45')
  const [y2, setY2] = useState('180')
  // 3: % change from X to Y
  const [from3, setFrom3] = useState('120')
  const [to3, setTo3] = useState('150')
  // 4: X + / - Y%
  const [base4, setBase4] = useState('200')
  const [rate4, setRate4] = useState('20')

  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  const r1 = (Number(p1) / 100) * Number(v1)
  const r2 = Number(y2) !== 0 ? (Number(x2) / Number(y2)) * 100 : NaN
  const r3 = Number(from3) !== 0 ? ((Number(to3) - Number(from3)) / Number(from3)) * 100 : NaN
  const r4Add = Number(base4) * (1 + Number(rate4) / 100)
  const r4Sub = Number(base4) * (1 - Number(rate4) / 100)

  const copyRes = async (key: string, val: string) => {
    addRecentTool(meta.id)
    await copy(val)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
  }

  const reset = () => {
    setP1('15')
    setV1('240')
    setX2('45')
    setY2('180')
    setFrom3('120')
    setTo3('150')
    setBase4('200')
    setRate4('20')
  }

  return (
    <ToolLayout meta={meta} onReset={reset}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
        {/* 卡片 1 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="text-xs font-semibold text-accent">1. 求数值的百分比</div>
          <div className="flex items-center gap-2 flex-wrap text-sm">
            <input
              type="number"
              value={v1}
              onChange={(e) => setV1(e.target.value)}
              className="w-28 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">的</span>
            <input
              type="number"
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">% 是多少？</span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-border-base">
            <span className="font-mono text-2xl font-bold text-text-primary">{fmt(r1)}</span>
            <button onClick={() => void copyRes('r1', fmt(r1))} className="btn-ghost py-1 px-2.5 text-xs">
              {copiedKey === 'r1' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              复制
            </button>
          </div>
        </div>

        {/* 卡片 2 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="text-xs font-semibold text-accent">2. 求占比百分比</div>
          <div className="flex items-center gap-2 flex-wrap text-sm">
            <input
              type="number"
              value={x2}
              onChange={(e) => setX2(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">占</span>
            <input
              type="number"
              value={y2}
              onChange={(e) => setY2(e.target.value)}
              className="w-28 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">的百分之几？</span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-border-base">
            <span className="font-mono text-2xl font-bold text-text-primary">{fmt(r2)}%</span>
            <button onClick={() => void copyRes('r2', `${fmt(r2)}%`)} className="btn-ghost py-1 px-2.5 text-xs">
              {copiedKey === 'r2' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              复制
            </button>
          </div>
        </div>

        {/* 卡片 3 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="text-xs font-semibold text-accent">3. 增减幅 / 涨跌幅计算</div>
          <div className="flex items-center gap-2 flex-wrap text-sm">
            <span className="text-text-muted">从</span>
            <input
              type="number"
              value={from3}
              onChange={(e) => setFrom3(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">变化到</span>
            <input
              type="number"
              value={to3}
              onChange={(e) => setTo3(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-border-base">
            <span
              className={`font-mono text-2xl font-bold ${
                r3 > 0 ? 'text-emerald-400' : r3 < 0 ? 'text-rose-400' : 'text-text-primary'
              }`}
            >
              {Number.isFinite(r3) && r3 > 0 ? '+' : ''}
              {fmt(r3)}%
            </span>
            <button onClick={() => void copyRes('r3', `${fmt(r3)}%`)} className="btn-ghost py-1 px-2.5 text-xs">
              {copiedKey === 'r3' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              复制
            </button>
          </div>
        </div>

        {/* 卡片 4 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="text-xs font-semibold text-accent">4. 数值增减指定百分比</div>
          <div className="flex items-center gap-2 flex-wrap text-sm">
            <input
              type="number"
              value={base4}
              onChange={(e) => setBase4(e.target.value)}
              className="w-28 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">±</span>
            <input
              type="number"
              value={rate4}
              onChange={(e) => setRate4(e.target.value)}
              className="w-20 px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base font-mono text-text-primary focus:outline-none focus:border-accent"
            />
            <span className="text-text-muted">%</span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-base text-xs">
            <div className="rounded-lg bg-bg-raised px-3 py-2 flex items-center justify-between">
              <span className="text-text-muted">增加后</span>
              <span className="font-mono text-sm font-bold text-emerald-400">{fmt(r4Add)}</span>
            </div>
            <div className="rounded-lg bg-bg-raised px-3 py-2 flex items-center justify-between">
              <span className="text-text-muted">减少后</span>
              <span className="font-mono text-sm font-bold text-rose-400">{fmt(r4Sub)}</span>
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
