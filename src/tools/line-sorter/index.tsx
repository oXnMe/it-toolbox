import { useState, useMemo } from 'react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { meta } from './meta'

type SortMode = 'none' | 'asc' | 'desc' | 'natural' | 'shuffle' | 'reverse'
type FilterMode = 'none' | 'unique' | 'empty' | 'non-empty' | 'duplicates'
type QuoteMode = 'none' | 'single' | 'double' | 'backtick'
type SepPreset = 'newline' | 'comma' | 'comma-space' | 'semicolon' | 'space' | 'custom'

function resolveSeparator(preset: SepPreset, custom: string): string {
  switch (preset) {
    case 'newline':
      return '\n'
    case 'comma':
      return ','
    case 'comma-space':
      return ', '
    case 'semicolon':
      return ';'
    case 'space':
      return ' '
    case 'custom':
      return custom.replace(/\\n/g, '\n').replace(/\\t/g, '\t')
  }
}

export default function LineSorter() {
  const [input, setInput] = useState('')
  const [sortMode, setSortMode] = useState<SortMode>('none')
  const [filterMode, setFilterMode] = useState<FilterMode>('none')
  const [trimItems, setTrimItems] = useState(false)
  const [addLineNumbers, setAddLineNumbers] = useState(false)
  const [extractLine, setExtractLine] = useState('')
  const [lineRange, setLineRange] = useState({ start: '', end: '' })

  // List Converter 扩展：分隔符 / 引号 / 前后缀
  const [inputSep, setInputSep] = useState<SepPreset>('newline')
  const [customInputSep, setCustomInputSep] = useState(',')
  const [outputSep, setOutputSep] = useState<SepPreset>('newline')
  const [customOutputSep, setCustomOutputSep] = useState(', ')
  const [quoteMode, setQuoteMode] = useState<QuoteMode>('none')
  const [itemPrefix, setItemPrefix] = useState('')
  const [itemSuffix, setItemSuffix] = useState('')
  const [listPrefix, setListPrefix] = useState('')
  const [listSuffix, setListSuffix] = useState('')

  const output = useMemo(() => {
    if (!input.trim()) return ''

    const inSep = resolveSeparator(inputSep, customInputSep)
    let lines = inSep ? input.split(inSep) : input.split('\n')

    if (trimItems) {
      lines = lines.map((line) => line.trim())
    }

    if (filterMode !== 'none') {
      switch (filterMode) {
        case 'unique':
          lines = [...new Set(lines)]
          break
        case 'empty':
          lines = lines.filter((line) => line.trim() === '')
          break
        case 'non-empty':
          lines = lines.filter((line) => line.trim() !== '')
          break
        case 'duplicates': {
          const seen = new Set<string>()
          const duplicates = new Set<string>()
          lines.forEach((line) => {
            if (seen.has(line)) duplicates.add(line)
            else seen.add(line)
          })
          lines = lines.filter((line) => duplicates.has(line))
          break
        }
      }
    }

    if (sortMode !== 'none') {
      switch (sortMode) {
        case 'asc':
          lines = [...lines].sort((a, b) => a.localeCompare(b))
          break
        case 'desc':
          lines = [...lines].sort((a, b) => b.localeCompare(a))
          break
        case 'natural':
          lines = [...lines].sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
          )
          break
        case 'shuffle':
          lines = [...lines]
          for (let i = lines.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[lines[i], lines[j]] = [lines[j], lines[i]]
          }
          break
        case 'reverse':
          lines = [...lines].reverse()
          break
      }
    }

    if (lineRange.start || lineRange.end) {
      const start = parseInt(lineRange.start) || 1
      const end = lineRange.end ? parseInt(lineRange.end) : lines.length
      lines = lines.slice(start - 1, end)
    }

    if (extractLine) {
      const lineNum = parseInt(extractLine)
      if (lineNum > 0 && lineNum <= lines.length) {
        lines = [lines[lineNum - 1]]
      } else {
        lines = []
      }
    }

    const quoteChar =
      quoteMode === 'single' ? "'" : quoteMode === 'double' ? '"' : quoteMode === 'backtick' ? '`' : ''

    lines = lines.map((line, i) => {
      const numbered = addLineNumbers ? `${i + 1}. ${line}` : line
      const quoted = quoteChar ? `${quoteChar}${numbered}${quoteChar}` : numbered
      return `${itemPrefix}${quoted}${itemSuffix}`
    })

    const outSep = resolveSeparator(outputSep, customOutputSep)
    return `${listPrefix}${lines.join(outSep)}${listSuffix}`
  }, [
    input,
    inputSep,
    customInputSep,
    outputSep,
    customOutputSep,
    trimItems,
    sortMode,
    filterMode,
    addLineNumbers,
    extractLine,
    lineRange,
    quoteMode,
    itemPrefix,
    itemSuffix,
    listPrefix,
    listSuffix,
  ])

  const stats = useMemo(() => {
    const inSep = resolveSeparator(inputSep, customInputSep)
    const lines = input ? (inSep ? input.split(inSep) : input.split('\n')) : []
    return {
      total: lines.length,
      nonEmpty: lines.filter((l) => l.trim()).length,
      empty: lines.filter((l) => !l.trim()).length,
      unique: new Set(lines).size,
    }
  }, [input, inputSep, customInputSep])

  const applyPreset = (preset: 'sql-in' | 'json-array' | 'csv' | 'markdown-list') => {
    setTrimItems(true)
    setFilterMode('non-empty')
    setAddLineNumbers(false)
    if (preset === 'sql-in') {
      setQuoteMode('single')
      setOutputSep('comma-space')
      setItemPrefix('')
      setItemSuffix('')
      setListPrefix('(')
      setListSuffix(')')
    } else if (preset === 'json-array') {
      setQuoteMode('double')
      setOutputSep('comma-space')
      setItemPrefix('')
      setItemSuffix('')
      setListPrefix('[')
      setListSuffix(']')
    } else if (preset === 'csv') {
      setQuoteMode('none')
      setOutputSep('comma')
      setItemPrefix('')
      setItemSuffix('')
      setListPrefix('')
      setListSuffix('')
    } else {
      setQuoteMode('none')
      setOutputSep('newline')
      setItemPrefix('- ')
      setItemSuffix('')
      setListPrefix('')
      setListSuffix('')
    }
  }

  const reset = () => {
    setInput('')
    setSortMode('none')
    setFilterMode('none')
    setTrimItems(false)
    setAddLineNumbers(false)
    setExtractLine('')
    setLineRange({ start: '', end: '' })
    setInputSep('newline')
    setOutputSep('newline')
    setQuoteMode('none')
    setItemPrefix('')
    setItemSuffix('')
    setListPrefix('')
    setListSuffix('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      {/* 快捷列表模板 */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <span className="text-xs text-text-muted">快捷模板:</span>
        <button
          onClick={() => applyPreset('sql-in')}
          className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
        >
          SQL IN (&apos;a&apos;, &apos;b&apos;)
        </button>
        <button
          onClick={() => applyPreset('json-array')}
          className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
        >
          JSON 数组 [&quot;a&quot;, &quot;b&quot;]
        </button>
        <button
          onClick={() => applyPreset('csv')}
          className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
        >
          逗号拼接 a,b,c
        </button>
        <button
          onClick={() => applyPreset('markdown-list')}
          className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
        >
          Markdown 列表
        </button>
      </div>

      {/* 第一行：排序 / 过滤 / 复选 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            排序方式
          </label>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="w-full px-3 py-2 bg-bg-surface border border-border-base rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="none">不排序</option>
            <option value="asc">升序 (A-Z)</option>
            <option value="desc">降序 (Z-A)</option>
            <option value="natural">自然排序</option>
            <option value="shuffle">随机打乱</option>
            <option value="reverse">反转顺序</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            过滤方式
          </label>
          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as FilterMode)}
            className="w-full px-3 py-2 bg-bg-surface border border-border-base rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="none">不过滤</option>
            <option value="unique">去重</option>
            <option value="non-empty">去除空项</option>
            <option value="empty">只保留空项</option>
            <option value="duplicates">只保留重复项</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            引号包裹
          </label>
          <select
            value={quoteMode}
            onChange={(e) => setQuoteMode(e.target.value as QuoteMode)}
            className="w-full px-3 py-2 bg-bg-surface border border-border-base rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="none">无引号</option>
            <option value="single">单引号 (&apos;...&apos;)</option>
            <option value="double">双引号 (&quot;...&quot;)</option>
            <option value="backtick">反引号 (`...`)</option>
          </select>
        </div>

        <div className="flex items-end gap-4 pb-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={trimItems}
              onChange={(e) => setTrimItems(e.target.checked)}
              className="w-4 h-4 rounded border-border-base accent-accent"
            />
            <span className="text-sm text-text-secondary">去首尾空白</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={addLineNumbers}
              onChange={(e) => setAddLineNumbers(e.target.checked)}
              className="w-4 h-4 rounded border-border-base accent-accent"
            />
            <span className="text-sm text-text-secondary">加行号</span>
          </label>
        </div>
      </div>

      {/* 第二行：输入/输出分隔符 & 前后缀 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            输入分隔符
          </label>
          <div className="flex gap-1.5">
            <select
              value={inputSep}
              onChange={(e) => setInputSep(e.target.value as SepPreset)}
              className="flex-1 px-2.5 py-2 bg-bg-surface border border-border-base rounded-lg text-text-primary text-xs focus:outline-none focus:border-accent"
            >
              <option value="newline">换行 (\n)</option>
              <option value="comma">逗号 (,)</option>
              <option value="semicolon">分号 (;)</option>
              <option value="space">空格</option>
              <option value="custom">自定义</option>
            </select>
            {inputSep === 'custom' && (
              <input
                type="text"
                value={customInputSep}
                onChange={(e) => setCustomInputSep(e.target.value)}
                className="w-20 px-2 py-1.5 bg-bg-surface border border-border-base rounded-lg font-mono text-xs text-text-primary"
                placeholder="分隔符"
              />
            )}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            输出拼接符
          </label>
          <div className="flex gap-1.5">
            <select
              value={outputSep}
              onChange={(e) => setOutputSep(e.target.value as SepPreset)}
              className="flex-1 px-2.5 py-2 bg-bg-surface border border-border-base rounded-lg text-text-primary text-xs focus:outline-none focus:border-accent"
            >
              <option value="newline">换行 (\n)</option>
              <option value="comma">逗号 (,)</option>
              <option value="comma-space">逗号+空格 (, )</option>
              <option value="semicolon">分号 (;)</option>
              <option value="space">空格</option>
              <option value="custom">自定义</option>
            </select>
            {outputSep === 'custom' && (
              <input
                type="text"
                value={customOutputSep}
                onChange={(e) => setCustomOutputSep(e.target.value)}
                className="w-20 px-2 py-1.5 bg-bg-surface border border-border-base rounded-lg font-mono text-xs text-text-primary"
                placeholder="拼接符"
              />
            )}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            每项前 / 后缀
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={itemPrefix}
              onChange={(e) => setItemPrefix(e.target.value)}
              placeholder="前缀"
              className="w-1/2 px-2.5 py-1.5 bg-bg-surface border border-border-base rounded-lg font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            />
            <input
              type="text"
              value={itemSuffix}
              onChange={(e) => setItemSuffix(e.target.value)}
              placeholder="后缀"
              className="w-1/2 px-2.5 py-1.5 bg-bg-surface border border-border-base rounded-lg font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            整体包裹 / 行范围
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={listPrefix}
              onChange={(e) => setListPrefix(e.target.value)}
              placeholder="头 ["
              className="w-1/4 px-2 py-1.5 bg-bg-surface border border-border-base rounded-lg font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            />
            <input
              type="text"
              value={listSuffix}
              onChange={(e) => setListSuffix(e.target.value)}
              placeholder="尾 ]"
              className="w-1/4 px-2 py-1.5 bg-bg-surface border border-border-base rounded-lg font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            />
            <input
              type="number"
              value={lineRange.start}
              onChange={(e) => setLineRange((prev) => ({ ...prev, start: e.target.value }))}
              placeholder="起"
              min="1"
              className="w-1/4 px-2 py-1.5 bg-bg-surface border border-border-base rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
            />
            <input
              type="number"
              value={lineRange.end}
              onChange={(e) => setLineRange((prev) => ({ ...prev, end: e.target.value }))}
              placeholder="止"
              min="1"
              className="w-1/4 px-2 py-1.5 bg-bg-surface border border-border-base rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
        </div>
      </div>

      {/* 统计 + 提取第 N 行 */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 text-xs mb-4">
        <div className="bg-bg-raised border border-border-base rounded-lg p-2 text-center">
          <div className="text-text-muted">总项数</div>
          <div className="text-base font-bold text-text-primary">{stats.total}</div>
        </div>
        <div className="bg-bg-raised border border-border-base rounded-lg p-2 text-center">
          <div className="text-text-muted">非空项</div>
          <div className="text-base font-bold text-text-primary">{stats.nonEmpty}</div>
        </div>
        <div className="bg-bg-raised border border-border-base rounded-lg p-2 text-center">
          <div className="text-text-muted">空项</div>
          <div className="text-base font-bold text-text-primary">{stats.empty}</div>
        </div>
        <div className="bg-bg-raised border border-border-base rounded-lg p-2 text-center">
          <div className="text-text-muted">唯一项</div>
          <div className="text-base font-bold text-text-primary">{stats.unique}</div>
        </div>
        <div className="bg-bg-raised border border-border-base rounded-lg p-2 flex items-center justify-center gap-1.5 col-span-2 lg:col-span-1">
          <span className="text-text-muted whitespace-nowrap">仅提取第</span>
          <input
            type="number"
            value={extractLine}
            onChange={(e) => setExtractLine(e.target.value)}
            placeholder="N"
            min="1"
            className="w-14 px-1.5 py-0.5 rounded bg-bg-surface border border-border-base text-center text-text-primary text-xs"
          />
          <span className="text-text-muted">项</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[280px] h-[calc(100vh-34rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输入</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入列表内容，默认每行一项..."
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输出</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={output}
            readOnly
            placeholder="转换结果将在这里显示..."
            spellCheck={false}
          />
        </div>
      </div>
    </ToolLayout>
  )
}
