import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Copy, Check, AlertCircle } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { generateIpv6Ula, type Ipv6UlaResult } from '@core/ipv4-tools'
import { generateMacAddresses } from '@core/mac-gen'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

function randomMac(): string {
  const res = generateMacAddresses({ count: 1, uppercase: true })
  return res.ok ? res.value[0] : '20:37:06:12:34:56'
}

export default function Ipv6UlaGenerator() {
  const [mac, setMac] = useState(randomMac)
  const [nonce, setNonce] = useState(0)
  const [result, setResult] = useState<Ipv6UlaResult | null>(null)
  const [error, setError] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  useEffect(() => {
    let active = true
    generateIpv6Ula(mac, Date.now()).then((res) => {
      if (!active) return
      if (res.ok) {
        setResult(res.value)
        setError('')
      } else {
        setResult(null)
        setError(res.error)
      }
    })
    return () => {
      active = false
    }
  }, [mac, nonce])

  const regenerate = useCallback(() => {
    addRecentTool(meta.id)
    setMac(randomMac())
    setNonce((n) => n + 1)
  }, [addRecentTool])

  const copyField = async (key: string, val: string) => {
    await copy(val)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
  }

  const reset = () => {
    setMac(randomMac())
    setNonce((n) => n + 1)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={result?.prefix48 ?? ''}>
      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="rounded-xl bg-bg-surface/60 border border-border-base p-3.5 text-xs text-text-secondary leading-relaxed">
          按 <span className="font-mono text-text-primary">RFC 4193</span> 规范，结合当前时间戳与网卡 MAC 地址计算 SHA-1 摘要，取低 40 位构成全局随机 ID，生成冲突概率极低的私有 IPv6 前缀（<span className="font-mono text-accent">fd00::/8</span>）。
        </div>

        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-[240px]">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              种子 MAC 地址
            </label>
            <input
              type="text"
              value={mac}
              onChange={(e) => {
                addRecentTool(meta.id)
                setMac(e.target.value)
              }}
              placeholder="20:37:06:12:34:56"
              spellCheck={false}
              className="tool-input font-mono"
            />
          </div>
          <button onClick={regenerate} className="btn-primary">
            <RefreshCw className="w-4 h-4" />
            随机 MAC 重新生成
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {result && (
          <div className="flex flex-col gap-2.5">
            {(
              [
                { key: 'prefix48', label: 'IPv6 ULA 前缀 (/48)', val: result.prefix48, highlight: true },
                { key: 'subnet64', label: '首个可分配子网 (/64)', val: result.firstSubnet64, highlight: false },
                { key: 'start', label: '地址段起始', val: result.rangeStart, highlight: false },
                { key: 'end', label: '地址段结束', val: result.rangeEnd, highlight: false },
                { key: 'globalId', label: '40-bit Global ID', val: result.globalId, highlight: false },
              ] as const
            ).map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-bg-surface border border-border-base"
              >
                <div className="min-w-0">
                  <div className="text-xs text-text-muted">{row.label}</div>
                  <div
                    className={`font-mono break-all ${
                      row.highlight ? 'text-lg font-bold text-accent' : 'text-sm text-text-primary'
                    }`}
                  >
                    {row.val}
                  </div>
                </div>
                <button
                  onClick={() => void copyField(row.key, row.val)}
                  className="p-2 rounded-lg hover:bg-bg-raised text-text-muted hover:text-accent transition-colors flex-shrink-0"
                >
                  {copiedKey === row.key ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
