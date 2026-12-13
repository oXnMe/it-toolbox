import { useState, useMemo } from 'react'
import { Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { textToNumeronyms } from '@core/p2-tools'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const EXAMPLES = ['internationalization', 'localization', 'accessibility', 'kubernetes', 'observability']

export default function NumeronymGenerator() {
  const [input, setInput] = useState('internationalization\nkubernetes\naccessibility')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const output = useMemo(() => textToNumeronyms(input), [input])
  const reset = () => setInput('')

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted">经典词:</span>
          {EXAMPLES.map((w) => (
            <button
              key={w}
              onClick={() => {
                addRecentTool(meta.id)
                setInput(w)
              }}
              className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
            >
              {w}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输入单词（支持多词/多行）</label>
            <textarea
              rows={6}
              value={input}
              onChange={(e) => {
                if (!input && e.target.value) addRecentTool(meta.id)
                setInput(e.target.value)
              }}
              placeholder="internationalization"
              spellCheck={false}
              className="tool-input font-mono text-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-text-muted uppercase tracking-wider">数字缩写结果</label>
              <button onClick={() => void copy(output)} disabled={!output} className="text-xs text-text-secondary hover:text-accent flex items-center gap-1 disabled:opacity-50">
                {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <textarea
              rows={6}
              value={output}
              readOnly
              className="tool-input font-mono text-lg font-bold text-accent"
            />
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
