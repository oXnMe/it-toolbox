import { useState, useMemo } from 'react'
import { Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { obfuscateString } from '@core/text-utils'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const PRESETS = [
  { label: 'API Token', text: 'sk-proj-9f8e7d6c5b4a3210fedcba9876543210', keepFirst: 7, keepLast: 4 },
  { label: '手机号', text: '13800138000', keepFirst: 3, keepLast: 4 },
  { label: '银行卡号', text: '6222 0210 0112 3456 789', keepFirst: 4, keepLast: 4 },
  { label: '身份证号', text: '110101199001011234', keepFirst: 6, keepLast: 4 },
]

export default function StringObfuscator() {
  const [input, setInput] = useState('')
  const [keepFirst, setKeepFirst] = useState(4)
  const [keepLast, setKeepLast] = useState(4)
  const [maskChar, setMaskChar] = useState('*')
  const [keepSpaces, setKeepSpaces] = useState(true)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const output = useMemo(() => {
    if (!input) return ''
    return input
      .split(/\r?\n/)
      .map((line) => obfuscateString(line, { keepFirst, keepLast, maskChar, keepSpaces }))
      .join('\n')
  }, [input, keepFirst, keepLast, maskChar, keepSpaces])

  const reset = () => {
    setInput('')
    setKeepFirst(4)
    setKeepLast(4)
    setMaskChar('*')
    setKeepSpaces(true)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted">常用场景:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                addRecentTool(meta.id)
                setInput(p.text)
                setKeepFirst(p.keepFirst)
                setKeepLast(p.keepLast)
              }}
              className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 flex-wrap text-xs text-text-secondary">
          <label className="flex items-center gap-1.5">
            <span className="text-text-muted">保留前</span>
            <input
              type="number"
              min={0}
              max={64}
              value={keepFirst}
              onChange={(e) => setKeepFirst(Math.max(0, Number(e.target.value) || 0))}
              className="w-16 px-2 py-1 rounded bg-bg-surface border border-border-base text-text-primary"
            />
            <span className="text-text-muted">位</span>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-text-muted">保留后</span>
            <input
              type="number"
              min={0}
              max={64}
              value={keepLast}
              onChange={(e) => setKeepLast(Math.max(0, Number(e.target.value) || 0))}
              className="w-16 px-2 py-1 rounded bg-bg-surface border border-border-base text-text-primary"
            />
            <span className="text-text-muted">位</span>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-text-muted">遮蔽字符</span>
            <select
              value={maskChar}
              onChange={(e) => setMaskChar(e.target.value)}
              className="px-2 py-1 rounded bg-bg-surface border border-border-base text-text-primary"
            >
              <option value="*">星号 (*)</option>
              <option value="•">圆点 (•)</option>
              <option value="#">井号 (#)</option>
              <option value="x">字母 (x)</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={keepSpaces}
              onChange={(e) => setKeepSpaces(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            保留空格
          </label>

          {output && (
            <button onClick={() => void copy(output)} className="btn-primary py-1.5 px-3 text-xs ml-auto">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制' : '复制结果'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[280px] h-[calc(100vh-20rem)]">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">原始敏感文本（支持多行）</label>
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={input}
              onChange={(e) => {
                if (!input && e.target.value.trim()) addRecentTool(meta.id)
                setInput(e.target.value)
              }}
              placeholder="粘贴 API Key、Token、手机号或密钥..."
              spellCheck={false}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">脱敏输出</label>
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="脱敏结果将实时显示..."
              spellCheck={false}
            />
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
