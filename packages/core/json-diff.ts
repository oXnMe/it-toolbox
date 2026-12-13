import type { Result } from './common'

export type JsonDiffStatus = 'added' | 'removed' | 'changed' | 'unchanged'

export interface JsonDiffEntry {
  path: string
  status: JsonDiffStatus
  leftValue?: unknown
  rightValue?: unknown
}

export interface JsonDiffSummary {
  added: number
  removed: number
  changed: number
  unchanged: number
  total: number
}

export interface JsonDiffResult {
  entries: JsonDiffEntry[]
  summary: JsonDiffSummary
  equal: boolean
}

export interface JsonDiffOptions {
  ignoreArrayOrder?: boolean
  includeUnchanged?: boolean
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function joinPath(base: string, key: string | number): string {
  if (typeof key === 'number') return `${base}[${key}]`
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
    return base ? `${base}.${key}` : key
  }
  return `${base}[${JSON.stringify(key)}]`
}

function walkDiff(
  left: unknown,
  right: unknown,
  path: string,
  options: Required<JsonDiffOptions>,
  entries: JsonDiffEntry[],
  summary: JsonDiffSummary,
): void {
  const displayPath = path || '$'

  if (Object.is(left, right)) {
    summary.unchanged++
    if (options.includeUnchanged) {
      entries.push({ path: displayPath, status: 'unchanged', leftValue: left, rightValue: right })
    }
    return
  }

  if (isPlainObject(left) && isPlainObject(right)) {
    const allKeys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort()
    for (const key of allKeys) {
      const nextPath = joinPath(path, key)
      const inLeft = Object.prototype.hasOwnProperty.call(left, key)
      const inRight = Object.prototype.hasOwnProperty.call(right, key)
      if (!inLeft && inRight) {
        summary.added++
        entries.push({ path: nextPath, status: 'added', rightValue: right[key] })
      } else if (inLeft && !inRight) {
        summary.removed++
        entries.push({ path: nextPath, status: 'removed', leftValue: left[key] })
      } else {
        walkDiff(left[key], right[key], nextPath, options, entries, summary)
      }
    }
    return
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    const leftArr = options.ignoreArrayOrder
      ? [...left].sort((a, b) => stableStringify(a).localeCompare(stableStringify(b)))
      : left
    const rightArr = options.ignoreArrayOrder
      ? [...right].sort((a, b) => stableStringify(a).localeCompare(stableStringify(b)))
      : right

    const maxLen = Math.max(leftArr.length, rightArr.length)
    for (let i = 0; i < maxLen; i++) {
      const nextPath = joinPath(path, i)
      if (i >= leftArr.length) {
        summary.added++
        entries.push({ path: nextPath, status: 'added', rightValue: rightArr[i] })
      } else if (i >= rightArr.length) {
        summary.removed++
        entries.push({ path: nextPath, status: 'removed', leftValue: leftArr[i] })
      } else {
        walkDiff(leftArr[i], rightArr[i], nextPath, options, entries, summary)
      }
    }
    return
  }

  summary.changed++
  entries.push({ path: displayPath, status: 'changed', leftValue: left, rightValue: right })
}

/** 结构化对比两段 JSON 文本（默认忽略对象键顺序） */
export function diffJsonStrings(
  leftText: string,
  rightText: string,
  options: JsonDiffOptions = {},
): Result<JsonDiffResult> {
  let left: unknown
  let right: unknown
  try {
    left = JSON.parse(leftText)
  } catch (e) {
    return { ok: false, error: `左侧 JSON 解析失败：${(e as Error).message}` }
  }
  try {
    right = JSON.parse(rightText)
  } catch (e) {
    return { ok: false, error: `右侧 JSON 解析失败：${(e as Error).message}` }
  }

  const normalizedOptions: Required<JsonDiffOptions> = {
    ignoreArrayOrder: options.ignoreArrayOrder ?? false,
    includeUnchanged: options.includeUnchanged ?? false,
  }

  const entries: JsonDiffEntry[] = []
  const summary: JsonDiffSummary = { added: 0, removed: 0, changed: 0, unchanged: 0, total: 0 }
  walkDiff(left, right, '', normalizedOptions, entries, summary)
  summary.total = summary.added + summary.removed + summary.changed + summary.unchanged

  return {
    ok: true,
    value: {
      entries,
      summary,
      equal: summary.added === 0 && summary.removed === 0 && summary.changed === 0,
    },
  }
}
