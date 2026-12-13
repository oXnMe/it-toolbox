import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Search,
  Copy,
  Check,
  AlertCircle,
  ClipboardPaste,
  Download,
  Loader2,
  Building2,
  MapPin,
  Info,
} from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  lookupOuiInShard,
  parseMacAddress,
  splitMacBatchInput,
  type OuiMatch,
  type OuiMeta,
  type ParsedMac,
} from '@core/mac'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

interface LookupItem {
  raw: string
  parsed: ParsedMac | null
  error?: string
  match: OuiMatch | null
}

const SAMPLES: Array<{ label: string; value: string }> = [
  { label: 'Apple', value: 'F0:18:98:00:11:22' },
  { label: 'Raspberry Pi', value: 'DC-A6-32-12-34-56' },
  { label: 'MA-S (36-bit)', value: '001b.c500.0123' },
  { label: '随机 MAC (LAA)', value: '02:42:AC:11:00:02' },
  {
    label: '批量示例',
    value: [
      'F0:18:98:00:11:22',
      'DC-A6-32-12-34-56',
      '001b.c500.0123',
      '02:42:AC:11:00:02',
    ].join('\n'),
  },
]

let ouiMetaPromise: Promise<OuiMeta> | null = null
const shardCache = new Map<string, Promise<Record<string, string>>>()

function loadOuiMeta(): Promise<OuiMeta> {
  if (!ouiMetaPromise) {
    ouiMetaPromise = fetch('/data/oui/meta.json').then(async (res) => {
      if (!res.ok) throw new Error(`无法加载 OUI 索引（HTTP ${res.status}）`)
      const ct = res.headers.get('content-type') ?? ''
      if (ct.includes('text/html')) {
        throw new Error('静态 OUI 索引尚未生成，请先运行 pnpm data:gen')
      }
      return (await res.json()) as OuiMeta
    })
    ouiMetaPromise.catch(() => {
      ouiMetaPromise = null
    })
  }
  return ouiMetaPromise
}

function loadOuiShard(prefix: string): Promise<Record<string, string>> {
  const cached = shardCache.get(prefix)
  if (cached) return cached

  const promise = fetch(`/data/oui/${prefix}.json`).then(async (res) => {
    if (!res.ok) throw new Error(`分片 ${prefix} 加载失败（HTTP ${res.status}）`)
    const ct = res.headers.get('content-type') ?? ''
    if (ct.includes('text/html')) {
      throw new Error(`分片 ${prefix} 不存在`)
    }
    return (await res.json()) as Record<string, string>
  })
  promise.catch(() => {
    shardCache.delete(prefix)
  })
  shardCache.set(prefix, promise)
  return promise
}

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""')
  return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped
}

export default function MacLookup() {
  const [input, setInput] = useState('')
  const [items, setItems] = useState<LookupItem[]>([])
  const [loading, setLoading] = useState(false)
  const [globalError, setGlobalError] = useState('')
  const [ouiMeta, setOuiMeta] = useState<OuiMeta | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const reqIdRef = useRef(0)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  useEffect(() => {
    let active = true
    loadOuiMeta()
      .then((data) => {
        if (active) setOuiMeta(data)
      })
      .catch((e: unknown) => {
        if (active) setGlobalError(e instanceof Error ? e.message : '无法加载 OUI 数据库索引')
      })
    return () => {
      active = false
    }
  }, [])

  const copyField = useCallback(
    async (key: string, text: string) => {
      await copy(text)
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 1500)
    },
    [copy],
  )

  const runLookup = useCallback(
    async (rawInput: string) => {
      const currentReq = ++reqIdRef.current
      const lines = splitMacBatchInput(rawInput)
      if (lines.length === 0) {
        setItems([])
        setGlobalError('')
        setLoading(false)
        return
      }

      addRecentTool(meta.id)
      setLoading(true)
      setGlobalError('')

      try {
        const metaData = await loadOuiMeta()
        if (reqIdRef.current !== currentReq) return
        setOuiMeta(metaData)

        const validShards = new Set(metaData.shards)
        const parsedLines = lines.map((line) => ({
          raw: line,
          result: parseMacAddress(line),
        }))

        const neededPrefixes = [
          ...new Set(
            parsedLines
              .filter(
                (entry): entry is { raw: string; result: { ok: true; value: ParsedMac } } =>
                  entry.result.ok && validShards.has(entry.result.value.shardPrefix),
              )
              .map((entry) => entry.result.value.shardPrefix),
          ),
        ]

        const loadedShards = new Map<string, Record<string, string>>()
        await Promise.all(
          neededPrefixes.map(async (prefix) => {
            const shard = await loadOuiShard(prefix)
            loadedShards.set(prefix, shard)
          }),
        )

        if (reqIdRef.current !== currentReq) return

        const results: LookupItem[] = parsedLines.map(({ raw, result }) => {
          if (!result.ok) {
            return { raw, parsed: null, error: result.error, match: null }
          }
          const shard = loadedShards.get(result.value.shardPrefix)
          const match = shard ? lookupOuiInShard(result.value.hex, shard) : null
          return { raw, parsed: result.value, match }
        })

        setItems(results)
      } catch (e: unknown) {
        if (reqIdRef.current !== currentReq) return
        setGlobalError(e instanceof Error ? e.message : '查询失败')
      } finally {
        if (reqIdRef.current === currentReq) setLoading(false)
      }
    },
    [addRecentTool],
  )

  const outputValue = useMemo(() => {
    if (items.length === 0) return ''
    return items
      .map((item) => {
        if (!item.parsed) return `${item.raw}\t[格式错误] ${item.error ?? ''}`
        if (!item.match) return `${item.parsed.formatted.colon}\t未找到匹配厂商`
        const address = item.match.addressLines.join(', ')
        return [item.parsed.formatted.colon, item.match.vendor, address].filter(Boolean).join('\t')
      })
      .join('\n')
  }, [items])

  const exportCsv = () => {
    if (items.length === 0) return
    const header = ['MAC', 'OUI', 'BlockType', 'Type', 'Scope', 'Vendor', 'Address']
    const rows = items.map((item) => {
      if (!item.parsed) {
        return [item.raw, '', '', '', '', '', item.error ?? 'Invalid']
      }
      return [
        item.parsed.formatted.colon,
        item.parsed.oui,
        item.match?.blockType ?? '',
        item.parsed.isBroadcast ? 'Broadcast' : item.parsed.isMulticast ? 'Multicast' : 'Unicast',
        item.parsed.isLocallyAdministered ? 'LAA (Local)' : 'UAA (Global)',
        item.match?.vendor ?? 'Unknown',
        item.match?.addressLines.join(' ') ?? '',
      ]
    })
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mac-lookup-results.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    reqIdRef.current++
    setInput('')
    setItems([])
    setGlobalError('')
    setLoading(false)
  }

  const applySample = (value: string) => {
    setInput(value)
    void runLookup(value)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col gap-4">
        {/* 工具栏与示例 */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => void runLookup(input)}
            disabled={loading || !input.trim()}
            className="btn-primary disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            查询厂商
          </button>

          {items.length > 0 && (
            <button onClick={exportCsv} className="btn-ghost">
              <Download className="w-4 h-4" />
              导出 CSV
            </button>
          )}

          <div className="flex items-center gap-1.5 flex-wrap ml-auto">
            <span className="text-xs text-text-muted flex items-center gap-1">
              <ClipboardPaste className="w-3.5 h-3.5" />
              示例:
            </span>
            {SAMPLES.map((s) => (
              <button
                key={s.label}
                onClick={() => applySample(s.value)}
                className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* 输入区 */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            MAC 地址或 OUI 前缀（支持单条或每行一条批量查询）
          </label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault()
                void runLookup(input)
              }
            }}
            rows={3}
            spellCheck={false}
            placeholder={'支持冒号 (F0:18:98:00:11:22)、连字符 (DC-A6-32-12-34-56)、Cisco 点分 (001b.c500.0123)、纯十六进制或 6 位 OUI 前缀\n按 Ctrl/Cmd + Enter 快速查询'}
            className="w-full p-3 rounded-xl bg-bg-surface border border-border-base font-mono text-sm text-text-primary resize-y focus:outline-none focus:border-accent"
          />
        </div>

        {globalError && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-rose-400">{globalError}</p>
          </div>
        )}

        {/* 结果列表 */}
        {items.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>
                共解析 {items.length} 条 · 命中厂商 {items.filter((i) => i.match).length} 条
              </span>
              {ouiMeta && (
                <span>
                  IEEE OUI v{ouiMeta.version} · {ouiMeta.totalEntries.toLocaleString()} 条记录（{ouiMeta.shards.length} 静态分片按需加载）
                </span>
              )}
            </div>

            {items.map((item, idx) => (
              <div
                key={`${item.raw}-${idx}`}
                className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3"
              >
                {!item.parsed ? (
                  <div className="flex items-start gap-2.5 text-rose-400">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-mono text-sm text-text-primary">{item.raw}</div>
                      <div className="text-xs mt-0.5">{item.error}</div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 顶部：主地址 + 属性徽章 */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-base font-semibold text-text-primary">
                          {item.parsed.formatted.colon}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-xs bg-bg-raised text-text-secondary font-mono">
                          OUI {item.parsed.oui}
                        </span>
                        {item.match && (
                          <span className="px-2 py-0.5 rounded-md text-xs bg-accent/15 text-accent font-mono">
                            {item.match.blockType}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                            item.parsed.isBroadcast
                              ? 'bg-amber-500/15 text-amber-400'
                              : item.parsed.isMulticast
                                ? 'bg-purple-500/15 text-purple-400'
                                : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {item.parsed.isBroadcast
                            ? '广播 Broadcast'
                            : item.parsed.isMulticast
                              ? '组播 Multicast'
                              : '单播 Unicast'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                            item.parsed.isLocallyAdministered
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-sky-500/15 text-sky-400'
                          }`}
                        >
                          {item.parsed.isLocallyAdministered
                            ? '本地管理 LAA（随机/虚拟）'
                            : '全球唯一 UAA（IEEE）'}
                        </span>
                      </div>
                    </div>

                    {/* 厂商与地址 */}
                    {item.match ? (
                      <div className="rounded-lg bg-bg-raised/70 border border-border-base/70 p-3 flex flex-col gap-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-accent flex-shrink-0" />
                            <span className="text-sm font-semibold text-text-primary">
                              {item.match.vendor}
                            </span>
                          </div>
                          <button
                            onClick={() => void copyField(`vendor-${idx}`, item.match!.raw)}
                            className="text-xs text-text-muted hover:text-accent flex items-center gap-1 transition-colors flex-shrink-0"
                          >
                            {copiedKey === `vendor-${idx}` ? (
                              <Check className="w-3.5 h-3.5 text-accent" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            复制厂商
                          </button>
                        </div>
                        {item.match.addressLines.length > 0 && (
                          <div className="flex items-start gap-2 text-xs text-text-secondary pl-0.5">
                            <MapPin className="w-3.5 h-3.5 text-text-muted flex-shrink-0 mt-0.5" />
                            <div className="leading-relaxed">
                              {item.match.addressLines.map((line, i) => (
                                <div key={i}>{line}</div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-lg bg-bg-raised/60 border border-border-base/70 p-3 flex items-start gap-2 text-xs text-text-secondary">
                        <Info className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <div className="font-medium text-text-primary">未在 IEEE OUI 数据库中找到匹配厂商</div>
                          {item.parsed.isLocallyAdministered && (
                            <p className="mt-1 text-text-muted">
                              该地址首字节第 2 位为 1，属于本地管理地址（LAA），通常由手机 Wi-Fi 隐私随机 MAC、Docker 容器或虚拟机自动生成，不会出现在 IEEE 全球分配表中。
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 多格式快捷复制 */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {(
                        [
                          { key: 'colon', label: '冒号格式', val: item.parsed.formatted.colon },
                          { key: 'hyphen', label: '连字符格式', val: item.parsed.formatted.hyphen },
                          { key: 'dot', label: 'Cisco 点分', val: item.parsed.formatted.dot },
                          { key: 'bare', label: '纯十六进制', val: item.parsed.formatted.bare },
                        ] as const
                      ).map((fmt) => {
                        const fieldId = `${idx}-${fmt.key}`
                        return (
                          <button
                            key={fmt.key}
                            onClick={() => void copyField(fieldId, fmt.val)}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-bg-raised/50 hover:bg-bg-raised border border-border-base/60 text-left transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-[10px] text-text-muted">{fmt.label}</div>
                              <div className="font-mono text-xs text-text-primary truncate">{fmt.val}</div>
                            </div>
                            {copiedKey === fieldId ? (
                              <Check className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 空状态说明 */}
        {items.length === 0 && !globalError && (
          <div className="rounded-xl bg-bg-surface/60 border border-border-base p-6 text-center text-xs text-text-muted">
            输入任意 MAC 地址或 6 位 OUI 前缀开始查询，支持单条与批量粘贴。
            {ouiMeta && (
              <div className="mt-1.5 text-text-secondary">
                已就绪：IEEE OUI v{ouiMeta.version}（{ouiMeta.totalEntries.toLocaleString()} 条记录，按 3 位前缀拆分为 {ouiMeta.shards.length} 个静态分片按需加载）
              </div>
            )}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
