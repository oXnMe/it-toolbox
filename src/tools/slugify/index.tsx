import { useState, useMemo } from 'react'
import { Copy, Check, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { slugifyText } from '@core/text-utils'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

export default function SlugifyTool() {
  const [input, setInput] = useState('')
  const [separator, setSeparator] = useState('-')
  const [lowercase, setLowercase] = useState(true)
  const [keepUnicode, setKeepUnicode] = useState(false)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const output = useMemo(() => {
    if (!input) return ''
    return input
      .split(/\r?\n/)
      .map((line) => (line.trim() ? slugifyText(line, { separator, lowercase, keepUnicode }) : ''))
      .join('\n')
  }, [input, separator, lowercase, keepUnicode])

  const loadSample = () => {
    addRecentTool(meta.id)
    setInput('Hello World! Café & Crème Brûlée 2026\nHow to Deploy on Cloudflare Workers?')
  }

  const reset = () => {
    setInput('')
    setSeparator('-')
    setLowercase(true)
    setKeepUnicode(false)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <button onClick={loadSample} className="btn-ghost text-xs">
          <ClipboardPaste className="w-3.5 h-3.5" />
          填入示例
        </button>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span className="text-text-muted">分隔符</span>
          <select
            value={separator}
            onChange={(e) => setSeparator(e.target.value)}
            className="px-2 py-1 rounded bg-bg-surface border border-border-base text-xs text-text-primary"
          >
            <option value="-">连字符 (-)</option>
            <option value="_">下划线 (_)</option>
            <option value=".">点号 (.)</option>
            <option value="">无分隔符</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={lowercase}
            onChange={(e) => setLowercase(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-accent"
          />
          转小写
        </label>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={keepUnicode}
            onChange={(e) => setKeepUnicode(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-accent"
          />
          保留中文/Unicode 字母
        </label>

        {output && (
          <button onClick={() => void copy(output)} className="btn-primary text-xs py-1.5 px-3 ml-auto">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '已复制' : '复制结果'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[300px] h-[calc(100vh-18rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">原始文本（支持多行批量）</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              if (!input && e.target.value.trim()) addRecentTool(meta.id)
              setInput(e.target.value)
            }}
            placeholder="输入文章标题、路径或文件名..."
            spellCheck={false}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">Slug 输出</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={output}
            readOnly
            placeholder="生成的 URL Slug 将实时显示..."
            spellCheck={false}
          />
        </div>
      </div>
    </ToolLayout>
  )
}
