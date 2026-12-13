import { useState, useCallback } from 'react'
import { ArrowRightLeft, AlertCircle, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { yamlToToml, tomlToYaml } from '@core/format-yaml-toml'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Mode = 'yaml2toml' | 'toml2yaml'

const SAMPLE_YAML = `title: IT Toolbox Config
server:
  host: 127.0.0.1
  port: 8080
  tls: true
tags:
  - devtools
  - cloudflare
`

const SAMPLE_TOML = `title = "IT Toolbox Config"
tags = ["devtools", "cloudflare"]

[server]
host = "127.0.0.1"
port = 8080
tls = true
`

export default function YamlTomlConverter() {
  const [mode, setMode] = useState<Mode>('yaml2toml')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [indent, setIndent] = useState(2)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const handleConvert = useCallback(() => {
    setError('')
    if (!input.trim()) {
      setOutput('')
      return
    }
    addRecentTool(meta.id)
    const res = mode === 'yaml2toml' ? yamlToToml(input) : tomlToYaml(input, indent)
    if (res.ok) {
      setOutput(res.value)
    } else {
      setError(res.error)
      setOutput('')
    }
  }, [input, mode, indent, addRecentTool])

  const loadSample = () => {
    const sample = mode === 'yaml2toml' ? SAMPLE_YAML : SAMPLE_TOML
    setInput(sample)
    setError('')
    addRecentTool(meta.id)
    const res = mode === 'yaml2toml' ? yamlToToml(sample) : tomlToYaml(sample, indent)
    if (res.ok) setOutput(res.value)
  }

  const swapDirection = () => {
    const next: Mode = mode === 'yaml2toml' ? 'toml2yaml' : 'yaml2toml'
    setMode(next)
    if (output) {
      setInput(output)
      setOutput('')
    }
    setError('')
  }

  const reset = () => {
    setInput('')
    setOutput('')
    setError('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button onClick={handleConvert} className="btn-primary">
          <ArrowRightLeft className="w-4 h-4" />
          转换
        </button>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1">
          {(['yaml2toml', 'toml2yaml'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m)
                setOutput('')
                setError('')
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                mode === m ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {m === 'yaml2toml' ? 'YAML → TOML' : 'TOML → YAML'}
            </button>
          ))}
        </div>

        <button onClick={loadSample} className="btn-ghost text-xs">
          <ClipboardPaste className="w-3.5 h-3.5" />
          填入示例
        </button>

        {output && (
          <button onClick={swapDirection} className="btn-ghost text-xs">
            结果反向转换
          </button>
        )}

        {mode === 'toml2yaml' && (
          <label className="flex items-center gap-1.5 ml-auto text-xs text-text-muted">
            YAML 缩进
            <select
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
              className="px-2 py-1 rounded bg-bg-surface border border-border-base text-xs text-text-primary"
            >
              <option value={2}>2 空格</option>
              <option value={4}>4 空格</option>
            </select>
          </label>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[340px] h-[calc(100vh-17rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'yaml2toml' ? 'YAML 输入' : 'TOML 输入'}
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError('')
            }}
            placeholder={
              mode === 'yaml2toml'
                ? 'server:\n  host: 127.0.0.1\n  port: 8080'
                : '[server]\nhost = "127.0.0.1"\nport = 8080'
            }
            spellCheck={false}
          />
          <div className="text-xs text-text-muted">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'yaml2toml' ? 'TOML 输出' : 'YAML 输出'}
          </label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">转换错误</p>
                <p className="text-xs text-rose-400/80 font-mono leading-relaxed">{error}</p>
              </div>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="转换结果将在这里显示..."
              spellCheck={false}
            />
          )}
          {output && !error && <div className="text-xs text-text-muted">{output.length} 字符</div>}
        </div>
      </div>
    </ToolLayout>
  )
}
