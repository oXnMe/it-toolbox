export interface SlugifyOptions {
  separator?: string
  lowercase?: boolean
  keepUnicode?: boolean
}

/** 将任意文本转换为 URL / 文件名安全的 Slug */
export function slugifyText(input: string, options: SlugifyOptions = {}): string {
  const sep = options.separator ?? '-'
  const lowercase = options.lowercase ?? true
  const keepUnicode = options.keepUnicode ?? false

  // 拆解拉丁重音符号（如 é -> e）
  let str = input.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  if (lowercase) str = str.toLowerCase()

  const pattern = keepUnicode ? /[^\p{L}\p{N}]+/gu : /[^a-zA-Z0-9]+/g
  const escapedSep = sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  str = str.replace(pattern, sep)
  if (sep) {
    const trimRe = new RegExp(`^${escapedSep}+|${escapedSep}+$`, 'g')
    str = str.replace(trimRe, '')
  }
  return str
}

export interface ObfuscateOptions {
  keepFirst?: number
  keepLast?: number
  maskChar?: string
  keepSpaces?: boolean
}

/** 对敏感字符串（Token、手机号、密钥等）进行星号遮蔽脱敏 */
export function obfuscateString(input: string, options: ObfuscateOptions = {}): string {
  const keepFirst = Math.max(0, Math.floor(options.keepFirst ?? 4))
  const keepLast = Math.max(0, Math.floor(options.keepLast ?? 4))
  const maskChar = (options.maskChar ?? '*').slice(0, 1) || '*'
  const keepSpaces = options.keepSpaces ?? true

  const chars = Array.from(input)
  const len = chars.length
  if (len === 0) return ''

  return chars
    .map((ch, idx) => {
      if (keepSpaces && /\s/.test(ch)) return ch
      if (idx < keepFirst || idx >= len - keepLast) return ch
      return maskChar
    })
    .join('')
}

export interface NormalizeEmailOptions {
  lowercase?: boolean
  removePlusAlias?: boolean
  gmailRemoveDots?: boolean
  gmailUnifyDomain?: boolean
}

export interface NormalizedEmailResult {
  original: string
  normalized: string
  valid: boolean
}

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com'])

/** 规范化单个邮箱地址（小写化、Gmail 去点/去 +alias、统一 googlemail.com） */
export function normalizeEmail(
  email: string,
  options: NormalizeEmailOptions = {},
): NormalizedEmailResult {
  const original = email.trim()
  const atIdx = original.indexOf('@')
  if (!original || atIdx <= 0 || atIdx !== original.lastIndexOf('@') || atIdx === original.length - 1) {
    return { original, normalized: original, valid: false }
  }

  let local = original.slice(0, atIdx)
  let domain = original.slice(atIdx + 1)

  const lowercase = options.lowercase ?? true
  const removePlusAlias = options.removePlusAlias ?? true
  const gmailRemoveDots = options.gmailRemoveDots ?? true
  const gmailUnifyDomain = options.gmailUnifyDomain ?? true

  if (lowercase) {
    local = local.toLowerCase()
    domain = domain.toLowerCase()
  }

  const isGmail = GMAIL_DOMAINS.has(domain.toLowerCase())
  if (isGmail && gmailUnifyDomain) {
    domain = 'gmail.com'
  }

  if (removePlusAlias) {
    const plusIdx = local.indexOf('+')
    if (plusIdx > 0) local = local.slice(0, plusIdx)
  }

  if (isGmail && gmailRemoveDots) {
    local = local.replace(/\./g, '')
  }

  return {
    original,
    normalized: `${local}@${domain}`,
    valid: true,
  }
}
