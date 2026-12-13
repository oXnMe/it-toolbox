import { useState, useEffect, useMemo } from 'react'
import { Search, Copy, Check, Loader2, AlertCircle } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

interface EmojiDataset {
  version: string
  groups: string[]
  /** [emoji, name, groupIdx, keywords] */
  items: Array<[string, string, number, string]>
}

const GROUP_LABELS: Record<string, string> = {
  'Smileys & Emotion': '笑脸与情感',
  'People & Body': '人物与身体',
  'Animals & Nature': '动物与自然',
  'Food & Drink': '食物与饮料',
  'Travel & Places': '旅行与地点',
  Activities: '活动',
  Objects: '物品',
  Symbols: '符号',
  Flags: '旗帜',
}

let datasetPromise: Promise<EmojiDataset> | null = null

function loadEmojiDataset(): Promise<EmojiDataset> {
  if (!datasetPromise) {
    datasetPromise = fetch('/data/emoji/emojis.json').then(async (res) => {
      if (!res.ok) throw new Error(`无法加载 Emoji 索引（HTTP ${res.status}）`)
      const ct = res.headers.get('content-type') ?? ''
      if (ct.includes('text/html')) {
        throw new Error('静态 Emoji 索引尚未生成，请先运行 pnpm data:gen')
      }
      return (await res.json()) as EmojiDataset
    })
    datasetPromise.catch(() => {
      datasetPromise = null
    })
  }
  return datasetPromise
}

function toUnicodeCodepoints(emoji: string): string {
  return Array.from(emoji)
    .map((ch) => `U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`)
    .join(' ')
}

function toHtmlEntity(emoji: string): string {
  return Array.from(emoji)
    .map((ch) => `&#x${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase()};`)
    .join('')
}

export default function EmojiPicker() {
  const [dataset, setDataset] = useState<EmojiDataset | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [selectedGroup, setSelectedGroup] = useState<number>(-1)
  const [selected, setSelected] = useState<[string, string, number, string] | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  useEffect(() => {
    let active = true
    loadEmojiDataset()
      .then((data) => {
        if (active) setDataset(data)
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : '加载失败')
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    if (!dataset) return []
    const q = query.trim().toLowerCase()
    return dataset.items.filter(([char, name, gIdx, kw]) => {
      if (selectedGroup !== -1 && gIdx !== selectedGroup) return false
      if (!q) return true
      return char.includes(q) || name.toLowerCase().includes(q) || kw.toLowerCase().includes(q)
    })
  }, [dataset, query, selectedGroup])

  const copyText = async (id: string, text: string) => {
    addRecentTool(meta.id)
    await copy(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500)
  }

  const reset = () => {
    setQuery('')
    setSelectedGroup(-1)
    setSelected(null)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={selected?.[0] ?? ''}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索英文名称或关键词（如 rocket / fire / heart / check）..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
          {dataset && <span className="text-xs text-text-muted">显示 {filtered.length} / {dataset.items.length} 个</span>}
        </div>

        {dataset && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setSelectedGroup(-1)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                selectedGroup === -1
                  ? 'bg-accent text-bg-base'
                  : 'bg-bg-surface border border-border-base text-text-secondary hover:text-text-primary'
              }`}
            >
              全部
            </button>
            {dataset.groups.map((g, idx) => (
              <button
                key={g}
                onClick={() => setSelectedGroup(idx)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  selectedGroup === idx
                    ? 'bg-accent text-bg-base'
                    : 'bg-bg-surface border border-border-base text-text-secondary hover:text-text-primary'
                }`}
              >
                {GROUP_LABELS[g] ?? g}
              </button>
            ))}
          </div>
        )}

        {/* 选中详情栏 */}
        {selected && (
          <div className="rounded-xl bg-bg-surface border border-accent/40 p-3.5 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <span className="text-4xl leading-none">{selected[0]}</span>
              <div>
                <div className="text-sm font-semibold text-text-primary">{selected[1]}</div>
                <div className="font-mono text-xs text-text-muted mt-0.5">
                  {toUnicodeCodepoints(selected[0])} · {toHtmlEntity(selected[0])}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => void copyText('char', selected[0])} className="btn-primary py-1.5 px-3 text-xs">
                {copiedId === 'char' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                复制 Emoji
              </button>
              <button
                onClick={() => void copyText('uni', toUnicodeCodepoints(selected[0]))}
                className="btn-ghost py-1.5 px-2.5 text-xs"
              >
                {copiedId === 'uni' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                Unicode
              </button>
              <button
                onClick={() => void copyText('html', toHtmlEntity(selected[0]))}
                className="btn-ghost py-1.5 px-2.5 text-xs"
              >
                {copiedId === 'html' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                HTML 实体
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-center gap-2 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {!dataset && !error && (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-text-muted">
            <Loader2 className="w-4 h-4 animate-spin text-accent" />
            按需加载 Emoji 索引...
          </div>
        )}

        {dataset && (
          <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-12 lg:grid-cols-14 gap-1.5 max-h-[460px] overflow-y-auto p-2 rounded-xl bg-bg-surface border border-border-base">
            {filtered.slice(0, 600).map((item) => (
              <button
                key={item[0]}
                onClick={() => {
                  setSelected(item)
                  void copyText(`grid-${item[0]}`, item[0])
                }}
                title={`${item[1]}（点击复制）`}
                className={`h-11 rounded-lg flex items-center justify-center text-2xl transition-colors ${
                  selected?.[0] === item[0]
                    ? 'bg-accent/20 ring-1 ring-accent'
                    : 'hover:bg-bg-raised'
                }`}
              >
                {item[0]}
              </button>
            ))}
            {filtered.length > 600 && (
              <div className="col-span-full py-2 text-center text-xs text-text-muted">
                仅渲染前 600 项，请输入关键词或切换分类缩小范围
              </div>
            )}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
