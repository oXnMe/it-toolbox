import { useState, useMemo } from 'react'
import { Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { textToNatoAlphabet } from '@core/p2-tools'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

export default function NatoAlphabetTool() {
  const [input, setInput] = useState('IT Toolbox 2026')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const items = useMemo(() => textToNatoAlphabet(input), [input])
  const output = useMemo(() => items.map((i) => i.phonetic).join(' '), [items])

  const reset = () => setInput('')

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex flex-col gap-4 max-w-3xl">
        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            输入文本
          </label>
          <input
            type="text"
            value={input}
            onChange={(e) => {
              if (!input && e.target.value) addRecentTool(meta.id)
              setInput(e.target.value)
            }}
            placeholder="输入要拼读的英文或数字..."
            className="tool-input font-mono"
          />
        </div>

        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-muted">北约音标拼读结果</span>
            <button onClick={() => void copy(output)} disabled={!output} className="btn-primary py-1 px-2.5 text-xs disabled:opacity-50">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制' : '复制'}
            </button>
          </div>
          <div className="font-mono text-sm text-text-primary leading-relaxed bg-bg-raised/60 p-3 rounded-lg min-h-[3rem]">
            {output || '结果将实时显示...'}
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-center min-w-[3.2rem]"
                >
                  <div className="font-mono text-xs font-bold text-accent">
                    {item.char === ' ' ? '␣' : item.char}
                  </div>
                  <div className="text-[11px] text-text-secondary">{item.phonetic}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
