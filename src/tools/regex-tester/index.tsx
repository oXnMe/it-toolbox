import { useState, useMemo } from 'react'
import { AlertCircle, BookOpen, ChevronDown, ChevronUp } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { meta } from './meta'
import { useSafeRegex } from './useSafeRegex'

const REGEX_CHEATSHEET: Array<{
  group: string
  items: Array<{ token: string; desc: string }>
}> = [
  {
    group: '字符类',
    items: [
      { token: '.', desc: '任意字符（s 标志下含换行）' },
      { token: '\\d', desc: '数字 [0-9]' },
      { token: '\\D', desc: '非数字 [^0-9]' },
      { token: '\\w', desc: '单词字符 [A-Za-z0-9_]' },
      { token: '\\W', desc: '非单词字符' },
      { token: '\\s', desc: '空白符（空格/Tab/换行）' },
      { token: '\\S', desc: '非空白符' },
      { token: '[abc]', desc: '匹配 a、b 或 c' },
      { token: '[^abc]', desc: '排除 a、b、c' },
      { token: '[a-z]', desc: '小写字母范围' },
    ],
  },
  {
    group: '量词',
    items: [
      { token: '*', desc: '0 次或多次（贪婪）' },
      { token: '+', desc: '1 次或多次（贪婪）' },
      { token: '?', desc: '0 次或 1 次（可选）' },
      { token: '{n}', desc: '恰好匹配 n 次' },
      { token: '{n,}', desc: '至少匹配 n 次' },
      { token: '{n,m}', desc: '匹配 n 到 m 次' },
      { token: '*?', desc: '非贪婪（最少匹配）' },
      { token: '+?', desc: '非贪婪 1 次或多次' },
    ],
  },
  {
    group: '边界与锚点',
    items: [
      { token: '^', desc: '字符串/行开头' },
      { token: '$', desc: '字符串/行结尾' },
      { token: '\\b', desc: '单词边界' },
      { token: '\\B', desc: '非单词边界' },
    ],
  },
  {
    group: '分组与断言',
    items: [
      { token: '(abc)', desc: '捕获分组' },
      { token: '(?:abc)', desc: '非捕获分组' },
      { token: '(?<name>abc)', desc: '命名捕获组' },
      { token: 'a|b', desc: '匹配 a 或 b' },
      { token: '(?=abc)', desc: '正向先行断言（后跟 abc）' },
      { token: '(?!abc)', desc: '负向先行断言（后不跟 abc）' },
      { token: '(?<=abc)', desc: '正向后行断言（前为 abc）' },
      { token: '(?<!abc)', desc: '负向后行断言（前不为 abc）' },
    ],
  },
]

const COMMON_REGEX = [
  { name: '邮箱', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}' },
  { name: '手机号(中国)', pattern: '1[3-9]\\d{9}' },
  { name: 'URL', pattern: 'https?://[\\w.-]+(?:/[\\w./-]*)?' },
  { name: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b' },
  { name: '日期 YYYY-MM-DD', pattern: '\\d{4}-\\d{2}-\\d{2}' },
  { name: '时间 HH:MM:SS', pattern: '\\d{2}:\\d{2}:\\d{2}' },
  { name: '身份证号', pattern: '\\d{17}[\\dXx]' },
  { name: '十六进制颜色', pattern: '#[0-9a-fA-F]{6}' },
]

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch] as string)

const MAX_DETAIL_ROWS = 200

export default function RegexTester() {
  const [pattern, setPattern] = useState('')
  const [input, setInput] = useState('')
  const [flags, setFlags] = useState('g')
  const [showCheatsheet, setShowCheatsheet] = useState(false)

  const { result, pending, timedOut } = useSafeRegex(pattern, input, flags)

  const highlightedText = useMemo(() => {
    if (!pattern || result.error || result.matches.length === 0) return escapeHtml(input)

    let highlighted = ''
    let lastIndex = 0

    result.matches.forEach(match => {
      highlighted += escapeHtml(input.slice(lastIndex, match.start))
      highlighted += `<mark class="bg-accent/30 text-accent rounded px-0.5">${escapeHtml(input.slice(match.start, match.end))}</mark>`
      lastIndex = match.end
    })

    highlighted += escapeHtml(input.slice(lastIndex))
    return highlighted
  }, [pattern, input, result])

  const toggleFlag = (flag: string) => {
    setFlags(prev => prev.includes(flag) ? prev.replace(flag, '') : prev + flag)
  }

  const reset = () => {
    setPattern('')
    setInput('')
    setFlags('g')
  }

  const outputValue = result.matches.map(m => m.match).join('\n')

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="flex-1 min-w-64">
          <input
            type="text"
            value={pattern}
            onChange={e => setPattern(e.target.value)}
            placeholder="输入正则表达式..."
            className="w-full px-3 py-2 rounded-lg bg-bg-surface border border-border-base font-mono text-sm text-text-primary focus:outline-none focus:border-accent"
          />
        </div>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1">
          {['g', 'i', 'm', 's'].map(f => (
            <button
              key={f}
              onClick={() => toggleFlag(f)}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-colors
                ${flags.includes(f) ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'}`}
              title={f === 'g' ? '全局匹配' : f === 'i' ? '忽略大小写' : f === 'm' ? '多行模式' : 'dotAll'}
            >
              {f}
            </button>
          ))}
        </div>

        <select
          onChange={e => setPattern(e.target.value)}
          className="px-3 py-2 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
          defaultValue=""
        >
          <option value="" disabled>常用正则</option>
          {COMMON_REGEX.map(r => (
            <option key={r.name} value={r.pattern}>{r.name}</option>
          ))}
        </select>

        <button
          onClick={() => setShowCheatsheet((prev) => !prev)}
          className="btn-ghost text-xs py-2 px-3"
        >
          <BookOpen className="w-3.5 h-3.5" />
          语法速查
          {showCheatsheet ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {showCheatsheet && (
        <div className="mb-4 rounded-xl bg-bg-surface border border-border-base p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-text-primary">正则表达式语法速查表（点击任意语法直接追加到表达式）</span>
            <span className="text-[11px] text-text-muted">标志位: g 全局 · i 忽略大小写 · m 多行 · s 点号匹配换行</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {REGEX_CHEATSHEET.map((section) => (
              <div key={section.group} className="flex flex-col gap-1.5">
                <div className="text-[11px] font-semibold text-accent uppercase tracking-wider">
                  {section.group}
                </div>
                <div className="flex flex-col gap-1">
                  {section.items.map((item) => (
                    <button
                      key={item.token}
                      onClick={() => setPattern((prev) => prev + item.token)}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-bg-raised/60 hover:bg-bg-raised border border-border-base/50 text-left transition-colors"
                    >
                      <code className="font-mono text-xs text-accent flex-shrink-0">{item.token}</code>
                      <span className="text-[11px] text-text-secondary truncate">{item.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-20rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">测试文本</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="输入要测试的文本..."
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            匹配结果
            {pending && <span className="ml-2 text-text-muted">检测中...</span>}
            {!pending && result.matches.length > 0 && (
              <span className="ml-2 text-accent">{result.matches.length} 个匹配</span>
            )}
          </label>
          {result.error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">
                  {timedOut ? '执行超时' : '正则表达式错误'}
                </p>
                <p className="text-xs text-rose-400/80">{result.error}</p>
              </div>
            </div>
          ) : (
            <div
              className="tool-input flex-1 font-mono text-xs leading-relaxed whitespace-pre-wrap"
              dangerouslySetInnerHTML={{ __html: highlightedText || '<span class="text-text-muted">匹配结果将在这里高亮显示...</span>' }}
            />
          )}
        </div>
      </div>

      {result.matches.length > 0 && !result.error && (
        <div className="mt-4">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2 block">匹配详情</label>
          {result.matches.length > MAX_DETAIL_ROWS && (
            <p className="text-xs text-text-muted mb-2">
              仅显示前 {MAX_DETAIL_ROWS} 条{result.truncated ? `，结果已达 ${result.matches.length} 条上限` : ''}
            </p>
          )}
          <div className="max-h-40 overflow-y-auto space-y-2">
            {result.matches.slice(0, MAX_DETAIL_ROWS).map((m, i) => (
              <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-bg-surface border border-border-base">
                <span className="text-xs text-text-muted w-8">#{i + 1}</span>
                <span className="font-mono text-sm text-text-primary flex-1 truncate">{m.match}</span>
                <span className="text-xs text-text-muted">[{m.start}-{m.end}]</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
