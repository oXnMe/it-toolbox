import type { Result } from './common'

export interface XmlToJsonOptions {
  attributePrefix?: string
  ignoreAttributes?: boolean
  parsePrimitives?: boolean
  indent?: number
}

export interface JsonToXmlOptions {
  attributePrefix?: string
  rootName?: string
  declaration?: boolean
  indent?: number
}

interface XmlElementNode {
  tag: string
  attrs: Record<string, string>
  children: XmlElementNode[]
  textParts: string[]
}

function decodeXmlEntities(str: string): string {
  return str.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (match, entity: string) => {
    switch (entity) {
      case 'amp':
        return '&'
      case 'lt':
        return '<'
      case 'gt':
        return '>'
      case 'quot':
        return '"'
      case 'apos':
        return "'"
      default:
        if (entity.startsWith('#x') || entity.startsWith('#X')) {
          const code = parseInt(entity.slice(2), 16)
          return Number.isFinite(code) ? String.fromCodePoint(code) : match
        }
        if (entity.startsWith('#')) {
          const code = parseInt(entity.slice(1), 10)
          return Number.isFinite(code) ? String.fromCodePoint(code) : match
        }
        return match
    }
  })
}

function escapeXmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeXmlAttr(str: string): string {
  return escapeXmlText(str)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const re = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
  let m: RegExpExecArray | null
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2] ?? m[3] ?? '')
  }
  return attrs
}

function parsePrimitive(raw: string): unknown {
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (raw === 'null') return null
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(raw)) {
    const n = Number(raw)
    if (Number.isSafeInteger(n) || raw.includes('.')) return n
  }
  return raw
}

function parseXmlTree(xml: string): Result<XmlElementNode> {
  const input = xml.replace(/^\uFEFF/, '').trim()
  if (!input) return { ok: false, error: '请输入 XML 内容' }

  const stack: XmlElementNode[] = []
  let root: XmlElementNode | null = null
  let pos = 0
  const len = input.length

  while (pos < len) {
    const lt = input.indexOf('<', pos)
    if (lt === -1) {
      const trailing = input.slice(pos).trim()
      if (trailing && stack.length > 0) {
        stack[stack.length - 1].textParts.push(decodeXmlEntities(trailing))
      } else if (trailing) {
        return { ok: false, error: `根节点外存在多余文本：${trailing.slice(0, 30)}` }
      }
      break
    }

    if (lt > pos) {
      const text = input.slice(pos, lt)
      if (stack.length > 0 && text.trim()) {
        stack[stack.length - 1].textParts.push(decodeXmlEntities(text.trim()))
      }
    }

    if (input.startsWith('<!--', lt)) {
      const end = input.indexOf('-->', lt + 4)
      if (end === -1) return { ok: false, error: 'XML 注释未闭合（缺少 -->）' }
      pos = end + 3
      continue
    }

    if (input.startsWith('<![CDATA[', lt)) {
      const end = input.indexOf(']]>', lt + 9)
      if (end === -1) return { ok: false, error: 'CDATA 区块未闭合（缺少 ]]>）' }
      if (stack.length > 0) {
        stack[stack.length - 1].textParts.push(input.slice(lt + 9, end))
      }
      pos = end + 3
      continue
    }

    if (input.startsWith('<?', lt)) {
      const end = input.indexOf('?>', lt + 2)
      if (end === -1) return { ok: false, error: 'XML 处理指令未闭合（缺少 ?>）' }
      pos = end + 2
      continue
    }

    if (input.startsWith('<!DOCTYPE', lt) || input.startsWith('<!doctype', lt)) {
      const end = input.indexOf('>', lt + 9)
      if (end === -1) return { ok: false, error: 'DOCTYPE 声明未闭合' }
      pos = end + 1
      continue
    }

    // 定位标签闭合 '>'（跳过引号内的 '>'）
    let gt = -1
    let quote: string | null = null
    for (let i = lt + 1; i < len; i++) {
      const ch = input[i]
      if (quote) {
        if (ch === quote) quote = null
      } else if (ch === '"' || ch === "'") {
        quote = ch
      } else if (ch === '>') {
        gt = i
        break
      }
    }
    if (gt === -1) return { ok: false, error: 'XML 标签未闭合（缺少 >）' }

    const inner = input.slice(lt + 1, gt).trim()
    pos = gt + 1

    if (!inner) return { ok: false, error: '发现空 XML 标签 <>' }

    // 闭合标签 </tag>
    if (inner.startsWith('/')) {
      const closeTag = inner.slice(1).trim()
      const current = stack.pop()
      if (!current) {
        return { ok: false, error: `多余的闭合标签 </${closeTag}>` }
      }
      if (current.tag !== closeTag) {
        return { ok: false, error: `标签不匹配：期望 </${current.tag}>，实际 </${closeTag}>` }
      }
      continue
    }

    const selfClosing = inner.endsWith('/')
    const body = selfClosing ? inner.slice(0, -1).trim() : inner
    const tagMatch = body.match(/^([^\s/>]+)([\s\S]*)$/)
    if (!tagMatch) return { ok: false, error: `无效的标签名称：<${inner}>` }

    const node: XmlElementNode = {
      tag: tagMatch[1],
      attrs: parseAttributes(tagMatch[2]),
      children: [],
      textParts: [],
    }

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(node)
    } else {
      if (root) return { ok: false, error: `XML 只能有一个根元素（检测到多余根节点 <${node.tag}>）` }
      root = node
    }

    if (!selfClosing) {
      stack.push(node)
    }
  }

  if (stack.length > 0) {
    return { ok: false, error: `标签 <${stack[stack.length - 1].tag}> 未闭合` }
  }
  if (!root) {
    return { ok: false, error: '未找到有效的 XML 根元素' }
  }

  return { ok: true, value: root }
}

function nodeToJsonValue(
  node: XmlElementNode,
  opts: Required<XmlToJsonOptions>,
): unknown {
  const attrKeys = opts.ignoreAttributes ? [] : Object.keys(node.attrs)
  const text = node.textParts.join('')
  const hasChildren = node.children.length > 0
  const hasAttrs = attrKeys.length > 0

  if (!hasChildren && !hasAttrs) {
    if (!text) return ''
    return opts.parsePrimitives ? parsePrimitive(text) : text
  }

  const obj: Record<string, unknown> = {}
  for (const key of attrKeys) {
    const val = node.attrs[key]
    obj[`${opts.attributePrefix}${key}`] = opts.parsePrimitives ? parsePrimitive(val) : val
  }

  for (const child of node.children) {
    const childVal = nodeToJsonValue(child, opts)
    const existing = obj[child.tag]
    if (existing === undefined) {
      obj[child.tag] = childVal
    } else if (Array.isArray(existing)) {
      existing.push(childVal)
    } else {
      obj[child.tag] = [existing, childVal]
    }
  }

  if (text) {
    obj['#text'] = opts.parsePrimitives ? parsePrimitive(text) : text
  }

  return obj
}

/** 将 XML 字符串转换为 JSON 字符串 */
export function xmlToJson(xml: string, options: XmlToJsonOptions = {}): Result<string> {
  const parsed = parseXmlTree(xml)
  if (!parsed.ok) return parsed

  const opts: Required<XmlToJsonOptions> = {
    attributePrefix: options.attributePrefix ?? '@_',
    ignoreAttributes: options.ignoreAttributes ?? false,
    parsePrimitives: options.parsePrimitives ?? true,
    indent: options.indent ?? 2,
  }

  const result = { [parsed.value.tag]: nodeToJsonValue(parsed.value, opts) }
  return { ok: true, value: JSON.stringify(result, null, opts.indent) }
}

function sanitizeTagName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9_.:-]/g, '_')
  return /^[A-Za-z_:]/.test(cleaned) ? cleaned : `_${cleaned || 'item'}`
}

function serializeXmlNode(
  tagName: string,
  value: unknown,
  depth: number,
  opts: Required<JsonToXmlOptions>,
): string {
  const tag = sanitizeTagName(tagName)
  const pad = opts.indent > 0 ? ' '.repeat(depth * opts.indent) : ''
  const nl = opts.indent > 0 ? '\n' : ''

  if (value === null || value === undefined || value === '') {
    return `${pad}<${tag}/>`
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeXmlNode(tag, item, depth, opts)).join(nl)
  }

  if (typeof value !== 'object') {
    return `${pad}<${tag}>${escapeXmlText(String(value))}</${tag}>`
  }

  const record = value as Record<string, unknown>
  const attrs: string[] = []
  const childEntries: Array<[string, unknown]> = []
  let textContent: string | null = null

  for (const [k, v] of Object.entries(record)) {
    if (k === '#text') {
      textContent = v === null || v === undefined ? '' : String(v)
    } else if (opts.attributePrefix && k.startsWith(opts.attributePrefix)) {
      const attrName = sanitizeTagName(k.slice(opts.attributePrefix.length))
      attrs.push(`${attrName}="${escapeXmlAttr(String(v ?? ''))}"`)
    } else {
      childEntries.push([k, v])
    }
  }

  const attrPart = attrs.length > 0 ? ` ${attrs.join(' ')}` : ''

  if (childEntries.length === 0 && (textContent === null || textContent === '')) {
    return `${pad}<${tag}${attrPart}/>`
  }

  if (childEntries.length === 0 && textContent !== null) {
    return `${pad}<${tag}${attrPart}>${escapeXmlText(textContent)}</${tag}>`
  }

  const childrenXml = childEntries
    .map(([childKey, childVal]) => serializeXmlNode(childKey, childVal, depth + 1, opts))
    .join(nl)

  const textPart =
    textContent !== null && textContent !== ''
      ? `${opts.indent > 0 ? ' '.repeat((depth + 1) * opts.indent) : ''}${escapeXmlText(textContent)}${nl}`
      : ''

  return `${pad}<${tag}${attrPart}>${nl}${textPart}${childrenXml}${nl}${pad}</${tag}>`
}

/** 将 JSON 字符串转换为 XML 字符串 */
export function jsonToXml(json: string, options: JsonToXmlOptions = {}): Result<string> {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch (e) {
    return { ok: false, error: `JSON 解析失败：${(e as Error).message}` }
  }

  const opts: Required<JsonToXmlOptions> = {
    attributePrefix: options.attributePrefix ?? '@_',
    rootName: options.rootName ?? 'root',
    declaration: options.declaration ?? true,
    indent: options.indent ?? 2,
  }

  const decl = opts.declaration ? '<?xml version="1.0" encoding="UTF-8"?>\n' : ''

  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    !Array.isArray(parsed) &&
    Object.keys(parsed).length === 1
  ) {
    const [onlyKey, onlyVal] = Object.entries(parsed as Record<string, unknown>)[0]
    if (!onlyKey.startsWith(opts.attributePrefix) && onlyKey !== '#text') {
      return { ok: true, value: `${decl}${serializeXmlNode(onlyKey, onlyVal, 0, opts)}` }
    }
  }

  return { ok: true, value: `${decl}${serializeXmlNode(opts.rootName, parsed, 0, opts)}` }
}
