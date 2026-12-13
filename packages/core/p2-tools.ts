import type { Result } from './common'

/** 1. 随机可用端口生成（避开常见端口列表） */
export function generateRandomPorts(options: {
  count?: number
  min?: number
  max?: number
  exclude?: ReadonlySet<number>
} = {}): Result<number[]> {
  const min = Math.max(1, Math.min(65535, Math.floor(options.min ?? 1024)))
  const max = Math.max(1, Math.min(65535, Math.floor(options.max ?? 65535)))
  const count = Math.max(1, Math.min(100, Math.floor(options.count ?? 1)))
  if (min > max) return { ok: false, error: '起始端口不能大于结束端口' }

  const exclude = options.exclude ?? new Set<number>()
  const rangeSize = max - min + 1
  const out = new Set<number>()
  const maxAttempts = Math.max(count * 30, 500)
  const buf = new Uint32Array(1)

  for (let i = 0; i < maxAttempts && out.size < count; i++) {
    crypto.getRandomValues(buf)
    const port = min + (buf[0] % rangeSize)
    if (!exclude.has(port)) out.add(port)
  }

  if (out.size === 0) return { ok: false, error: '当前端口范围内没有可用端口' }
  return { ok: true, value: [...out] }
}

/** 2. 基准耗时统计（均值 / 中位数 / 方差 / 标准差 / 最小 / 最大） */
export interface BenchmarkSuiteStats {
  name: string
  count: number
  min: number
  max: number
  mean: number
  median: number
  variance: number
  stdDev: number
}

export function computeBenchmarkStats(name: string, values: number[]): BenchmarkSuiteStats | null {
  const valid = values.filter((n) => Number.isFinite(n) && n >= 0)
  if (valid.length === 0) return null

  const sorted = [...valid].sort((a, b) => a - b)
  const count = sorted.length
  const mean = sorted.reduce((acc, v) => acc + v, 0) / count
  const mid = Math.floor(count / 2)
  const median = count % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count
  const stdDev = Math.sqrt(variance)

  return {
    name: name.trim() || '未命名套件',
    count,
    min: sorted[0],
    max: sorted[count - 1],
    mean,
    median,
    variance,
    stdDev,
  }
}

/** 3. Outlook SafeLink 解码 */
export interface SafeLinkDecoded {
  original: string
  targetUrl: string
  params: Record<string, string>
}

export function decodeSafeLink(input: string): Result<SafeLinkDecoded> {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '请输入 Outlook SafeLink 链接' }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, error: '输入不是合法的 URL' }
  }

  const rawUrlParam = parsed.searchParams.get('url')
  if (!rawUrlParam) {
    return { ok: false, error: '链接中未找到 url= 参数（非标准 Outlook SafeLink 格式）' }
  }

  const params: Record<string, string> = {}
  parsed.searchParams.forEach((v, k) => {
    if (k !== 'url') params[k] = v
  })

  return {
    ok: true,
    value: {
      original: trimmed,
      targetUrl: rawUrlParam,
      params,
    },
  }
}

/** 4. 北约音标字母（NATO Phonetic Alphabet） */
const NATO_MAP: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo',
  F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett',
  K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar',
  P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango',
  U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
  '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
  '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine',
}

export function textToNatoAlphabet(input: string): Array<{ char: string; phonetic: string }> {
  return Array.from(input).map((ch) => {
    const upper = ch.toUpperCase()
    if (upper in NATO_MAP) return { char: ch, phonetic: NATO_MAP[upper] }
    if (ch === ' ') return { char: ' ', phonetic: '(空格)' }
    return { char: ch, phonetic: ch }
  })
}

/** 5. 数字缩写生成（Numeronym，如 internationalization → i18n） */
export function toNumeronym(word: string): string {
  const trimmed = word.trim()
  const chars = Array.from(trimmed)
  if (chars.length <= 3) return trimmed
  return `${chars[0]}${chars.length - 2}${chars[chars.length - 1]}`
}

export function textToNumeronyms(input: string): string {
  return input
    .split(/\r?\n/)
    .map((line) =>
      line
        .split(/(\s+)/)
        .map((part) => (/^\s+$/.test(part) ? part : toNumeronym(part)))
        .join(''),
    )
    .join('\n')
}
