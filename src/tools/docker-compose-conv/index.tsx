import { useState, useMemo } from 'react'
import { AlertCircle, AlertTriangle, ClipboardPaste, Copy, Check, Download } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { dockerRunToCompose } from '@core/docker-compose'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const SAMPLE_CMD = `docker run -d \\
  --name postgres-db \\
  --restart unless-stopped \\
  -p 5432:5432 \\
  -e POSTGRES_USER=admin \\
  -e POSTGRES_PASSWORD=secret \\
  -e POSTGRES_DB=app \\
  -v pgdata:/var/lib/postgresql/data \\
  --network backend \\
  postgres:16-alpine`

export default function DockerComposeConverter() {
  const [input, setInput] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const result = useMemo(() => {
    if (!input.trim()) return null
    return dockerRunToCompose(input)
  }, [input])

  const output = result?.ok ? result.value.yaml : ''

  const downloadCompose = () => {
    if (!output) return
    const blob = new Blob([output], { type: 'text/yaml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'docker-compose.yml'
    a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setInput('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button
          onClick={() => {
            addRecentTool(meta.id)
            setInput(SAMPLE_CMD)
          }}
          className="btn-ghost text-xs"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          填入示例
        </button>

        {output && (
          <div className="flex items-center gap-2 ml-auto">
            <button onClick={() => void copy(output)} className="btn-primary py-1.5 px-3 text-xs">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制' : '复制 YAML'}
            </button>
            <button onClick={downloadCompose} className="btn-ghost py-1.5 px-3 text-xs">
              <Download className="w-3.5 h-3.5" />
              下载 docker-compose.yml
            </button>
          </div>
        )}
      </div>

      {result && result.ok && result.value.warnings.length > 0 && (
        <div className="mb-4 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2 text-xs text-amber-400">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {result.value.warnings.map((w, i) => (
              <div key={i}>{w}</div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[340px] h-[calc(100vh-17rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            docker run 命令（支持反斜杠 \ 多行续行）
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              if (!input && e.target.value.trim()) addRecentTool(meta.id)
              setInput(e.target.value)
            }}
            placeholder="docker run -d --name web -p 8080:80 nginx:alpine"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            docker-compose.yml 输出
          </label>
          {result && !result.ok ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-rose-400">{result.error}</p>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="生成的 docker-compose.yml 将实时显示..."
              spellCheck={false}
            />
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
