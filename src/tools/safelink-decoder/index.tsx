import { useState, useMemo } from 'react'
import { Copy, Check, ExternalLink, AlertCircle, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { decodeSafeLink } from '@core/p2-tools'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const SAMPLE =
  'https://nam02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fgithub.com%2FZoroaaa%2Fit-toolbox&data=05%7C01%7Cuser%40example.com&sdata=demoToken123&reserved=0'

export default function SafeLinkDecoder() {
  const [input, setInput] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const decoded = useMemo(() => {
    if (!input.trim()) return null
    return decodeSafeLink(input)
  }, [input])

  const reset = () => setInput('')

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={decoded?.ok ? decoded.value.targetUrl : ''}>
      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            粘贴 Outlook SafeLink 链接
          </label>
          <button
            onClick={() => {
              addRecentTool(meta.id)
              setInput(SAMPLE)
            }}
            className="text-xs text-text-secondary hover:text-accent flex items-center gap-1"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            填入示例
          </button>
        </div>

        <textarea
          rows={4}
          value={input}
          onChange={(e) => {
            if (!input && e.target.value.trim()) addRecentTool(meta.id)
            setInput(e.target.value)
          }}
          placeholder="https://*.safelinks.protection.outlook.com/?url=..."
          spellCheck={false}
          className="tool-input font-mono text-xs leading-relaxed"
        />

        {decoded && !decoded.ok && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {decoded.error}
          </div>
        )}

        {decoded && decoded.ok && (
          <div className="flex flex-col gap-3">
            <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-text-muted">原始目标 URL</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => void copy(decoded.value.targetUrl)} className="btn-primary py-1 px-2.5 text-xs">
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? '已复制' : '复制 URL'}
                  </button>
                  {/^https?:\/\//i.test(decoded.value.targetUrl) && (
                    <a
                      href={decoded.value.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost py-1 px-2.5 text-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      打开
                    </a>
                  )}
                </div>
              </div>
              <code className="font-mono text-sm text-accent break-all bg-bg-raised/60 p-3 rounded-lg">
                {decoded.value.targetUrl}
              </code>
            </div>

            {Object.keys(decoded.value.params).length > 0 && (
              <div className="rounded-xl bg-bg-surface border border-border-base p-4">
                <div className="text-xs text-text-muted mb-2">其余 SafeLink 追踪参数</div>
                <div className="space-y-1.5 font-mono text-xs">
                  {Object.entries(decoded.value.params).map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-text-muted w-24 flex-shrink-0">{k}:</span>
                      <span className="text-text-secondary break-all">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
