import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import figlet from 'figlet'
import {
  Copy,
  Check,
  Download,
  Shuffle,
  Search,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  BANNER_COMMENT_OPTIONS,
  FIGLET_LAYOUT_OPTIONS,
  buildFigFontUrl,
  filterFigFonts,
  isValidFigFontData,
  wrapAsciiBanner,
  type BannerCommentStyle,
  type FigletLayout,
  type FigletManifest,
} from '@core/ascii-art'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const FALLBACK_FONTS = [
  'Standard',
  'Big',
  'Slant',
  'ANSI Shadow',
  '3D-ASCII',
  'Doom',
  'Banner',
  'Block',
  'Small',
  'Shadow',
]

const SAMPLE_TEXTS = ['IT Toolbox', 'HELLO', '2026', 'DEV OPS', 'READY']

let manifestPromise: Promise<FigletManifest> | null = null
const fontLoadCache = new Map<string, Promise<void>>()

function loadFigletManifest(): Promise<FigletManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch('/data/figlet-fonts/manifest.json').then(async (res) => {
      if (!res.ok) throw new Error(`字体清单加载失败（HTTP ${res.status}）`)
      const ct = res.headers.get('content-type') ?? ''
      if (ct.includes('text/html')) {
        throw new Error('静态字体清单尚未生成，请先运行 pnpm data:gen')
      }
      return (await res.json()) as FigletManifest
    })
    manifestPromise.catch(() => {
      manifestPromise = null
    })
  }
  return manifestPromise
}

function ensureFigFontLoaded(fontName: string): Promise<void> {
  if (figlet.loadedFonts().includes(fontName)) {
    return Promise.resolve()
  }
  const pending = fontLoadCache.get(fontName)
  if (pending) return pending

  const promise = fetch(buildFigFontUrl(fontName)).then(async (res) => {
    if (!res.ok) throw new Error(`字体「${fontName}」加载失败（HTTP ${res.status}）`)
    const data = await res.text()
    if (!isValidFigFontData(data)) {
      throw new Error(`字体「${fontName}」格式无效或文件缺失`)
    }
    figlet.parseFont(fontName, data)
  })
  promise.catch(() => {
    fontLoadCache.delete(fontName)
  })
  fontLoadCache.set(fontName, promise)
  return promise
}

export default function AsciiArtGenerator() {
  const [text, setText] = useState('IT Toolbox')
  const [font, setFont] = useState('Standard')
  const [width, setWidth] = useState(80)
  const [horizontalLayout, setHorizontalLayout] = useState<FigletLayout>('default')
  const [verticalLayout, setVerticalLayout] = useState<FigletLayout>('default')
  const [commentStyle, setCommentStyle] = useState<BannerCommentStyle>('none')
  const [fontScope, setFontScope] = useState<'featured' | 'all'>('featured')
  const [fontSearch, setFontSearch] = useState('')
  const [manifest, setManifest] = useState<FigletManifest | null>(null)
  const [rawArt, setRawArt] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const renderSeqRef = useRef(0)
  const trackedRef = useRef(false)

  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  useEffect(() => {
    let active = true
    loadFigletManifest()
      .then((data) => {
        if (active) setManifest(data)
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : '无法加载字体清单')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const seq = ++renderSeqRef.current
    if (!text.trim()) {
      setRawArt('')
      setError('')
      setLoading(false)
      return
    }

    if (!trackedRef.current) {
      trackedRef.current = true
      addRecentTool(meta.id)
    }

    setLoading(true)
    setError('')

    ensureFigFontLoaded(font)
      .then(() => {
        if (renderSeqRef.current !== seq) return
        const rendered = figlet.textSync(text, {
          font,
          width: width > 0 ? width : undefined,
          horizontalLayout,
          verticalLayout,
          whitespaceBreak: true,
        })
        setRawArt(rendered)
      })
      .catch((e: unknown) => {
        if (renderSeqRef.current !== seq) return
        setRawArt('')
        setError(e instanceof Error ? e.message : '生成失败')
      })
      .finally(() => {
        if (renderSeqRef.current === seq) setLoading(false)
      })
  }, [text, font, width, horizontalLayout, verticalLayout, addRecentTool])

  const output = useMemo(() => wrapAsciiBanner(rawArt, commentStyle), [rawArt, commentStyle])

  const availableFonts = useMemo(() => {
    if (!manifest) return FALLBACK_FONTS
    const base = fontScope === 'featured' && !fontSearch.trim() ? manifest.featured : manifest.fonts
    return filterFigFonts(base, fontSearch)
  }, [manifest, fontScope, fontSearch])

  const pickRandomFont = useCallback(() => {
    const pool = manifest
      ? fontScope === 'featured'
        ? manifest.featured
        : manifest.fonts
      : FALLBACK_FONTS
    if (pool.length === 0) return
    const next = pool[Math.floor(Math.random() * pool.length)]
    setFont(next)
  }, [manifest, fontScope])

  const downloadTxt = () => {
    if (!output) return
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ascii-art-${font.toLowerCase().replace(/\s+/g, '-')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setText('IT Toolbox')
    setFont('Standard')
    setWidth(80)
    setHorizontalLayout('default')
    setVerticalLayout('default')
    setCommentStyle('none')
    setFontSearch('')
  }

  const lineCount = output ? output.split('\n').length : 0
  const maxCols = output ? Math.max(...output.split('\n').map((l) => l.length)) : 0

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex flex-col gap-4">
        {/* 输入与快捷操作 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 左侧：输入 + 参数 */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
                  输入文本（支持多行，仅 ASCII 字符）
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  {SAMPLE_TEXTS.map((s) => (
                    <button
                      key={s}
                      onClick={() => setText(s)}
                      className="px-2 py-0.5 rounded text-[11px] bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                spellCheck={false}
                placeholder="输入要生成的英文/数字/符号..."
                className="w-full p-3 rounded-xl bg-bg-surface border border-border-base font-mono text-sm text-text-primary resize-y focus:outline-none focus:border-accent"
              />
            </div>

            {/* 参数控制 */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">最大行宽（0 = 不限）</label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  step={10}
                  value={width}
                  onChange={(e) => setWidth(Math.max(0, Math.min(300, Number(e.target.value) || 0)))}
                  className="px-3 py-1.5 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">注释包裹格式</label>
                <select
                  value={commentStyle}
                  onChange={(e) => setCommentStyle(e.target.value as BannerCommentStyle)}
                  className="px-3 py-1.5 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
                >
                  {BANNER_COMMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">水平排布</label>
                <select
                  value={horizontalLayout}
                  onChange={(e) => setHorizontalLayout(e.target.value as FigletLayout)}
                  className="px-3 py-1.5 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
                >
                  {FIGLET_LAYOUT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">垂直排布</label>
                <select
                  value={verticalLayout}
                  onChange={(e) => setVerticalLayout(e.target.value as FigletLayout)}
                  className="px-3 py-1.5 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
                >
                  {FIGLET_LAYOUT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 字体选择器 */}
            <div className="rounded-xl bg-bg-surface border border-border-base p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-0.5">
                  <button
                    onClick={() => setFontScope('featured')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      fontScope === 'featured'
                        ? 'bg-accent text-bg-base'
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    精选 ({manifest?.featured.length ?? FALLBACK_FONTS.length})
                  </button>
                  <button
                    onClick={() => setFontScope('all')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      fontScope === 'all'
                        ? 'bg-accent text-bg-base'
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    全部 ({manifest?.totalFonts ?? FALLBACK_FONTS.length})
                  </button>
                </div>

                <button onClick={pickRandomFont} className="btn-ghost py-1 px-2.5 text-xs">
                  <Shuffle className="w-3.5 h-3.5" />
                  随机字体
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder="搜索全部 332 种字体（如 Shadow / 3D / Slant）..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>

              <div className="max-h-52 overflow-y-auto grid grid-cols-2 gap-1.5 pr-1">
                {availableFonts.map((name) => (
                  <button
                    key={name}
                    onClick={() => setFont(name)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs text-left truncate transition-colors ${
                      font === name
                        ? 'bg-accent text-bg-base font-medium'
                        : 'bg-bg-raised/60 text-text-secondary hover:bg-bg-raised hover:text-text-primary'
                    }`}
                    title={name}
                  >
                    {name}
                  </button>
                ))}
                {availableFonts.length === 0 && (
                  <div className="col-span-2 py-4 text-center text-xs text-text-muted">
                    未找到匹配的字体
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 右侧：实时输出预览 */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <span className="font-medium text-text-primary">当前字体：{font}</span>
                {loading && (
                  <span className="flex items-center gap-1 text-accent">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    按需加载字体...
                  </span>
                )}
                {!loading && output && (
                  <span>
                    {lineCount} 行 · 最宽 {maxCols} 列
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => void copy(output)}
                  disabled={!output}
                  className="btn-primary py-1.5 px-3 text-xs disabled:opacity-50"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? '已复制' : '复制结果'}
                </button>
                <button
                  onClick={downloadTxt}
                  disabled={!output}
                  className="btn-ghost py-1.5 px-3 text-xs disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  导出 .txt
                </button>
              </div>
            </div>

            {error ? (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-rose-400">{error}</p>
              </div>
            ) : (
              <div className="flex-1 min-h-[340px] rounded-xl bg-bg-surface border border-border-base p-4 overflow-auto">
                {output ? (
                  <pre className="font-mono text-xs sm:text-sm leading-tight text-text-primary whitespace-pre select-all">
                    {output}
                  </pre>
                ) : (
                  <div className="h-full min-h-[280px] flex items-center justify-center text-xs text-text-muted">
                    输入 ASCII 文本即可实时生成艺术字横幅
                  </div>
                )}
              </div>
            )}

            <div className="text-[11px] text-text-muted flex items-center justify-between flex-wrap gap-1">
              <span>提示：Figlet 标准字体仅支持 ASCII 字符（英文字母、数字、标点）。</span>
              {manifest && (
                <span>Figlet v{manifest.version} · {manifest.totalFonts} 字体按需加载</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
