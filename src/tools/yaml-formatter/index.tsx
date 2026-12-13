import { useState, useMemo } from 'react'
import { AlertCircle, CheckCircle2, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { formatYaml } from '@core/format-yaml'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

const SAMPLE_YAML = `version: '3.9'
services:
  web:
    ports: ['8080:80', '8443:443']
    image: nginx:alpine
    restart: always
    environment: {NODE_ENV: production, TZ: Asia/Shanghai}
  redis:
    image: redis:7-alpine
`

export default function YamlFormatter() {
  const [input, setInput] = useState('')
  const [indent, setIndent] = useState(2)
  const [sortKeys, setSortKeys] = useState(false)
  const [quotingType, setQuotingType] = useState<"'" | '"'>("'")
  const [lineWidth, setLineWidth] = useState(-1)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const result = useMemo(() => {
    if (!input.trim()) return null
    return formatYaml(input, { indent, sortKeys, quotingType, lineWidth })
  }, [input, indent, sortKeys, quotingType, lineWidth])

  const output = result?.ok ? result.value : ''

  const loadSample = () => {
    addRecentTool(meta.id)
    setInput(SAMPLE_YAML)
  }

  const reset = () => {
    setInput('')
    setIndent(2)
    setSortKeys(false)
    setQuotingType("'")
    setLineWidth(-1)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <button onClick={loadSample} className="btn-ghost text-xs">
          <ClipboardPaste className="w-3.5 h-3.5" />
          填入示例
        </button>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span className="text-text-muted">缩进</span>
          <select
            value={indent}
            onChange={(e) => setIndent(Number(e.target.value))}
            className="px-2 py-1 rounded bg-bg-surface border border-border-base text-xs text-text-primary"
          >
            <option value={2}>2 空格</option>
            <option value={4}>4 空格</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span className="text-text-muted">引号风格</span>
          <select
            value={quotingType}
            onChange={(e) => setQuotingType(e.target.value as "'" | '"')}
            className="px-2 py-1 rounded bg-bg-surface border border-border-base text-xs text-text-primary"
          >
            <option value="'">单引号 (&apos;)</option>
            <option value='"'>双引号 (&quot;)</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span className="text-text-muted">折行宽度</span>
          <select
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            className="px-2 py-1 rounded bg-bg-surface border border-border-base text-xs text-text-primary"
          >
            <option value={-1}>不自动折行</option>
            <option value={80}>80 列</option>
            <option value={120}>120 列</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={sortKeys}
            onChange={(e) => setSortKeys(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-accent"
          />
          按键名排序 (A-Z)
        </label>

        {result && (
          <div className="ml-auto flex items-center gap-1.5 text-xs">
            {result.ok ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                YAML 语法合法
              </span>
            ) : (
              <span className="flex items-center gap-1 text-rose-400">
                <AlertCircle className="w-3.5 h-3.5" />
                语法错误
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[340px] h-[calc(100vh-17rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">YAML 输入</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              if (!input && e.target.value.trim()) addRecentTool(meta.id)
              setInput(e.target.value)
            }}
            placeholder="粘贴要校验和美化的 YAML（支持 --- 多文档）..."
            spellCheck={false}
          />
          <div className="text-xs text-text-muted">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">格式化输出</label>
          {result && !result.ok ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">YAML 语法错误</p>
                <p className="text-xs text-rose-400/80 font-mono leading-relaxed whitespace-pre-wrap">
                  {result.error}
                </p>
              </div>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="美化后的 YAML 将实时显示在这里..."
              spellCheck={false}
            />
          )}
          {output && <div className="text-xs text-text-muted">{output.length} 字符</div>}
        </div>
      </div>
    </ToolLayout>
  )
}
