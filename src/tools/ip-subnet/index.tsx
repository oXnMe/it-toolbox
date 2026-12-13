import { useState, useCallback, useMemo } from 'react'
import { Calculator, Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { meta } from './meta'
import { calculateSubnet, type SubnetResult } from '@core/network'
import { convertIpv4Address, expandIpv4Range } from '@core/ipv4-tools'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'

type Tab = 'subnet' | 'convert' | 'range'

export default function IpSubnetTool() {
  const [tab, setTab] = useState<Tab>('subnet')

  // Tab 1: Subnet
  const [ip, setIp] = useState('192.168.1.100')
  const [cidr, setCidr] = useState(24)
  const [result, setResult] = useState<SubnetResult | null>(null)
  const [error, setError] = useState('')

  // Tab 2: IPv4 Converter
  const [convInput, setConvInput] = useState('192.168.1.1')

  // Tab 3: IPv4 Range Expander
  const [rangeStart, setRangeStart] = useState('192.168.1.1')
  const [rangeEnd, setRangeEnd] = useState('192.168.1.100')

  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  const copyField = async (key: string, val: string) => {
    await copy(val)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
  }

  const handleCalculate = useCallback(() => {
    addRecentTool(meta.id)
    setError('')
    const calcResult = calculateSubnet(ip, cidr)
    if (calcResult.ok) {
      setResult(calcResult.value)
    } else {
      setError(calcResult.error)
      setResult(null)
    }
  }, [ip, cidr, addRecentTool])

  const convResult = useMemo(() => {
    if (!convInput.trim()) return null
    return convertIpv4Address(convInput)
  }, [convInput])

  const rangeResult = useMemo(() => {
    if (!rangeStart.trim() || !rangeEnd.trim()) return null
    return expandIpv4Range(rangeStart, rangeEnd)
  }, [rangeStart, rangeEnd])

  const reset = () => {
    setIp('192.168.1.100')
    setCidr(24)
    setResult(null)
    setError('')
    setConvInput('192.168.1.1')
    setRangeStart('192.168.1.1')
    setRangeEnd('192.168.1.100')
  }

  const outputValue =
    tab === 'convert' && convResult?.ok
      ? `${convResult.value.ipv4} / ${convResult.value.decimal} / ${convResult.value.hex} / ${convResult.value.ipv6Short}`
      : tab === 'range' && rangeResult?.ok
        ? rangeResult.value.cidr
        : result
          ? `${result.networkAddress}/${result.cidr}`
          : ''

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      {/* 功能页签 */}
      <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 w-fit mb-5 flex-wrap">
        {(
          [
            { id: 'subnet', label: '子网计算' },
            { id: 'convert', label: 'IPv4 格式转换' },
            { id: 'range', label: 'IP 范围转 CIDR' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab === item.id ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'subnet' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={handleCalculate} className="btn-primary">
              <Calculator className="w-4 h-4" />
              计算
            </button>
          </div>

          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-48">
              <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1">IP 地址</label>
              <input
                type="text"
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                placeholder="192.168.1.100"
                className="tool-input font-mono"
              />
            </div>

            <div className="w-32">
              <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1">CIDR</label>
              <input
                type="number"
                value={cidr}
                onChange={(e) => setCidr(Number(e.target.value))}
                min={0}
                max={32}
                className="tool-input font-mono"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-400 text-sm">
              {error}
            </div>
          )}

          {result && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">网络地址</div>
                <div className="font-mono text-text-primary">{result.networkAddress}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">广播地址</div>
                <div className="font-mono text-text-primary">{result.broadcastAddress}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">子网掩码</div>
                <div className="font-mono text-text-primary">{result.subnetMask}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">第一个可用主机</div>
                <div className="font-mono text-text-primary">{result.firstHost}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">最后一个可用主机</div>
                <div className="font-mono text-text-primary">{result.lastHost}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">可用主机数</div>
                <div className="font-mono text-text-primary">{result.usableHosts.toLocaleString()}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">总主机数</div>
                <div className="font-mono text-text-primary">{result.totalHosts.toLocaleString()}</div>
              </div>
              <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
                <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">CIDR 表示</div>
                <div className="font-mono text-text-primary">/{result.cidr}</div>
              </div>
            </div>
          )}

          <div className="p-4 bg-bg-surface border border-border-base rounded-lg">
            <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2">常用 CIDR 参考</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              {[
                ['/24', '256 个地址'],
                ['/25', '128 个地址'],
                ['/26', '64 个地址'],
                ['/27', '32 个地址'],
                ['/28', '16 个地址'],
                ['/29', '8 个地址'],
                ['/30', '4 个地址'],
                ['/16', '65536 个地址'],
              ].map(([mask, count]) => (
                <div key={mask} className="flex justify-between">
                  <span className="text-text-muted">{mask}</span>
                  <span className="text-text-primary">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'convert' && (
        <div className="space-y-4 max-w-3xl">
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              输入 IPv4（支持点分十进制、十进制整数、0x 十六进制或 32 位二进制）
            </label>
            <input
              type="text"
              value={convInput}
              onChange={(e) => {
                addRecentTool(meta.id)
                setConvInput(e.target.value)
              }}
              placeholder="192.168.1.1 或 3232235777 或 0xC0A80101"
              className="tool-input font-mono"
            />
          </div>

          {convResult && !convResult.ok && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-400 text-xs">
              {convResult.error}
            </div>
          )}

          {convResult && convResult.ok && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded bg-bg-surface border border-border-base text-text-secondary">
                  {convResult.value.ipClass}
                </span>
                <span
                  className={`px-2 py-0.5 rounded ${
                    convResult.value.isPrivate
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-sky-500/15 text-sky-400'
                  }`}
                >
                  {convResult.value.isPrivate ? '内网/保留地址' : '公网地址'}
                </span>
              </div>

              {(
                [
                  { key: 'ipv4', label: '点分十进制', val: convResult.value.ipv4 },
                  { key: 'dec', label: '十进制整数 (32-bit)', val: String(convResult.value.decimal) },
                  { key: 'hex', label: '十六进制', val: convResult.value.hex },
                  { key: 'binDot', label: '二进制（分段）', val: convResult.value.binaryDotted },
                  { key: 'bin', label: '二进制（连续 32 位）', val: convResult.value.binary },
                  { key: 'v6Short', label: 'IPv6 映射（简写）', val: convResult.value.ipv6Short },
                  { key: 'v6Full', label: 'IPv6 映射（完整）', val: convResult.value.ipv6Mapped },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-bg-surface border border-border-base"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-text-muted">{row.label}</div>
                    <div className="font-mono text-sm text-text-primary break-all">{row.val}</div>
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
      )}

      {tab === 'range' && (
        <div className="space-y-4 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
                起始 IPv4 地址
              </label>
              <input
                type="text"
                value={rangeStart}
                onChange={(e) => {
                  addRecentTool(meta.id)
                  setRangeStart(e.target.value)
                }}
                placeholder="192.168.1.1"
                className="tool-input font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
                结束 IPv4 地址
              </label>
              <input
                type="text"
                value={rangeEnd}
                onChange={(e) => {
                  addRecentTool(meta.id)
                  setRangeEnd(e.target.value)
                }}
                placeholder="192.168.1.100"
                className="tool-input font-mono"
              />
            </div>
          </div>

          {rangeResult && !rangeResult.ok && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-400 text-xs">
              {rangeResult.error}
            </div>
          )}

          {rangeResult && rangeResult.ok && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-bg-surface border border-border-base flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-text-muted mb-1">最小覆盖 CIDR 网段</div>
                  <div className="font-mono text-2xl font-bold text-accent">{rangeResult.value.cidr}</div>
                </div>
                <button
                  onClick={() => void copyField('cidr', rangeResult.value.cidr)}
                  className="btn-primary text-xs"
                >
                  {copiedKey === 'cidr' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  复制 CIDR
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-bg-surface border border-border-base">
                  <div className="text-xs text-text-muted mb-1">扩展后起始 IP</div>
                  <div className="font-mono text-sm text-text-primary">{rangeResult.value.newStart}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface border border-border-base">
                  <div className="text-xs text-text-muted mb-1">扩展后结束 IP</div>
                  <div className="font-mono text-sm text-text-primary">{rangeResult.value.newEnd}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface border border-border-base">
                  <div className="text-xs text-text-muted mb-1">子网掩码</div>
                  <div className="font-mono text-sm text-text-primary">{rangeResult.value.netmask}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface border border-border-base">
                  <div className="text-xs text-text-muted mb-1">原范围地址数</div>
                  <div className="font-mono text-sm text-text-primary">{rangeResult.value.oldSize.toLocaleString()}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface border border-border-base">
                  <div className="text-xs text-text-muted mb-1">CIDR 包含地址数</div>
                  <div className="font-mono text-sm text-text-primary">{rangeResult.value.newSize.toLocaleString()}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface border border-border-base">
                  <div className="text-xs text-text-muted mb-1">前缀长度</div>
                  <div className="font-mono text-sm text-text-primary">/{rangeResult.value.prefixLength}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  )
}
