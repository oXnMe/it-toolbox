import { useState, useCallback } from 'react'
import { RefreshCw, Copy, Check, Download, AlertCircle } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { generateMacAddresses, type MacSeparator } from '@core/mac-gen'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

export default function MacGenerator() {
  const [count, setCount] = useState(10)
  const [prefix, setPrefix] = useState('')
  const [separator, setSeparator] = useState<MacSeparator>(':')
  const [uppercase, setUppercase] = useState(true)
  const [locallyAdministered, setLocallyAdministered] = useState(false)
  const [multicast, setMulticast] = useState(false)
  const [error, setError] = useState('')
  const [list, setList] = useState<string[]>(() => {
    const init = generateMacAddresses({ count: 10 })
    return init.ok ? init.value : []
  })

  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const handleGenerate = useCallback(() => {
    addRecentTool(meta.id)
    const res = generateMacAddresses({
      count,
      prefix,
      separator,
      uppercase,
      locallyAdministered,
      multicast,
    })
    if (res.ok) {
      setList(res.value)
      setError('')
    } else {
      setError(res.error)
      setList([])
    }
  }, [count, prefix, separator, uppercase, locallyAdministered, multicast, addRecentTool])

  const outputValue = list.join('\n')

  const downloadTxt = () => {
    if (!outputValue) return
    const blob = new Blob([outputValue], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mac-addresses.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setCount(10)
    setPrefix('')
    setSeparator(':')
    setUppercase(true)
    setLocallyAdministered(false)
    setMulticast(false)
    setError('')
    const init = generateMacAddresses({ count: 10 })
    setList(init.ok ? init.value : [])
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col gap-4 max-w-4xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-text-muted">生成数量 (1-500)</label>
            <input
              type="number"
              min={1}
              max={500}
              value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
              className="px-3 py-2 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-text-muted">自定义前缀（可选，如 F0:18:98）</label>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="留空完全随机"
              spellCheck={false}
              className="px-3 py-2 rounded-lg bg-bg-surface border border-border-base font-mono text-sm text-text-primary focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-text-muted">分隔符格式</label>
            <select
              value={separator}
              onChange={(e) => setSeparator(e.target.value as MacSeparator)}
              className="px-3 py-2 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            >
              <option value=":">冒号 (AA:BB:CC:DD:EE:FF)</option>
              <option value="-">连字符 (AA-BB-CC-DD-EE-FF)</option>
              <option value=".">Cisco 点分 (AABB.CCDD.EEFF)</option>
              <option value="">无分隔符 (AABBCCDDEEFF)</option>
            </select>
          </div>

          <div className="flex items-end">
            <button onClick={handleGenerate} className="btn-primary w-full justify-center">
              <RefreshCw className="w-4 h-4" />
              重新生成
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-wrap text-xs text-text-secondary">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={uppercase}
              onChange={(e) => setUppercase(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            大写字母
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={locallyAdministered}
              onChange={(e) => setLocallyAdministered(e.target.checked)}
              disabled={Boolean(prefix.trim())}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            本地管理地址 (LAA)
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={multicast}
              onChange={(e) => setMulticast(e.target.checked)}
              disabled={Boolean(prefix.trim())}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            组播地址 (Multicast)
          </label>

          {list.length > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <button onClick={() => void copy(outputValue)} className="btn-ghost py-1.5 px-3 text-xs">
                {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '复制全部'}
              </button>
              <button onClick={downloadTxt} className="btn-ghost py-1.5 px-3 text-xs">
                <Download className="w-3.5 h-3.5" />
                下载 .txt
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="rounded-xl bg-bg-surface border border-border-base p-4 max-h-[420px] overflow-y-auto">
          <pre className="font-mono text-sm leading-relaxed text-text-primary select-all">
            {outputValue}
          </pre>
        </div>
      </div>
    </ToolLayout>
  )
}
