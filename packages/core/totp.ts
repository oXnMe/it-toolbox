import type { Result } from './common'

export type TotpAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-512'

export interface TotpConfig {
  secret: string
  algorithm?: TotpAlgorithm
  digits?: 6 | 8
  period?: number
  timestampMs?: number
}

export interface ParsedOtpAuthUri {
  type: 'totp' | 'hotp'
  label: string
  issuer: string
  account: string
  secret: string
  algorithm: TotpAlgorithm
  digits: 6 | 8
  period: number
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** 生成随机 Base32 密钥（默认 20 字节 = 160 位，32 个 Base32 字符） */
export function generateBase32Secret(byteLength = 20): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return encodeBase32(bytes)
}

/** RFC 4648 Base32 编码（无填充） */
export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let output = ''

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i]
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }
  return output
}

/** RFC 4648 Base32 解码（忽略空格、连字符与尾部填充 =） */
export function decodeBase32(input: string): Result<Uint8Array> {
  const clean = input.toUpperCase().replace(/[\s\-=]+/g, '')
  if (!clean) return { ok: false, error: '请输入 Base32 密钥' }

  let bits = 0
  let value = 0
  const out: number[] = []

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i])
    if (idx === -1) {
      return { ok: false, error: `包含非法 Base32 字符「${clean[i]}」（仅允许 A-Z 与 2-7）` }
    }
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }

  if (out.length === 0) return { ok: false, error: 'Base32 密钥过短' }
  return { ok: true, value: new Uint8Array(out) }
}

/** RFC 4226 HOTP：基于计数器的 HMAC 一次性密码（使用 Web Crypto API） */
export async function generateHotp(
  secret: string,
  counter: number,
  options: { algorithm?: TotpAlgorithm; digits?: 6 | 8 } = {},
): Promise<Result<string>> {
  const decoded = decodeBase32(secret)
  if (!decoded.ok) return decoded

  const algorithm = options.algorithm ?? 'SHA-1'
  const digits = options.digits ?? 6

  const counterBuf = new ArrayBuffer(8)
  const view = new DataView(counterBuf)
  const high = Math.floor(counter / 0x100000000)
  const low = counter >>> 0
  view.setUint32(0, high, false)
  view.setUint32(4, low, false)

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      decoded.value as BufferSource,
      { name: 'HMAC', hash: algorithm },
      false,
      ['sign'],
    )
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBuf))
    const offset = sig[sig.length - 1] & 0x0f
    const binary =
      ((sig[offset] & 0x7f) << 24) |
      ((sig[offset + 1] & 0xff) << 16) |
      ((sig[offset + 2] & 0xff) << 8) |
      (sig[offset + 3] & 0xff)
    const mod = 10 ** digits
    const code = String(binary % mod).padStart(digits, '0')
    return { ok: true, value: code }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/** RFC 6238 TOTP：基于时间戳的一次性动态验证码 */
export async function generateTotp(config: TotpConfig): Promise<Result<string>> {
  const period = config.period ?? 30
  if (!Number.isFinite(period) || period <= 0) {
    return { ok: false, error: '时间步长必须大于 0 秒' }
  }
  const ts = config.timestampMs ?? Date.now()
  const counter = Math.floor(ts / 1000 / period)
  return generateHotp(config.secret, counter, {
    algorithm: config.algorithm,
    digits: config.digits,
  })
}

/** 校验用户输入的 TOTP 验证码，支持 ±window 个周期的时钟偏移容忍 */
export async function verifyTotp(
  token: string,
  config: TotpConfig,
  window = 1,
): Promise<Result<{ valid: boolean; delta: number | null }>> {
  const cleanToken = token.replace(/\s+/g, '')
  const digits = config.digits ?? 6
  if (!/^\d+$/.test(cleanToken) || cleanToken.length !== digits) {
    return { ok: true, value: { valid: false, delta: null } }
  }

  const period = config.period ?? 30
  const ts = config.timestampMs ?? Date.now()
  const baseCounter = Math.floor(ts / 1000 / period)

  for (let delta = -window; delta <= window; delta++) {
    const res = await generateHotp(config.secret, baseCounter + delta, {
      algorithm: config.algorithm,
      digits,
    })
    if (!res.ok) return res
    if (res.value === cleanToken) {
      return { ok: true, value: { valid: true, delta } }
    }
  }

  return { ok: true, value: { valid: false, delta: null } }
}

/** 生成标准 otpauth://totp/... 二维码 URI */
export function buildOtpAuthUri(params: {
  secret: string
  issuer?: string
  account?: string
  algorithm?: TotpAlgorithm
  digits?: 6 | 8
  period?: number
}): string {
  const cleanSecret = params.secret.toUpperCase().replace(/[\s\-=]+/g, '')
  const issuer = (params.issuer ?? '').trim()
  const account = (params.account ?? 'user@example.com').trim() || 'user'
  const label = issuer ? `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}` : encodeURIComponent(account)

  const algoParam = (params.algorithm ?? 'SHA-1').replace('-', '')
  const query = new URLSearchParams({
    secret: cleanSecret,
    algorithm: algoParam,
    digits: String(params.digits ?? 6),
    period: String(params.period ?? 30),
  })
  if (issuer) query.set('issuer', issuer)

  return `otpauth://totp/${label}?${query.toString()}`
}

/** 解析 otpauth://totp/... URI */
export function parseOtpAuthUri(uri: string): Result<ParsedOtpAuthUri> {
  const trimmed = uri.trim()
  if (!trimmed.toLowerCase().startsWith('otpauth://')) {
    return { ok: false, error: 'URI 必须以 otpauth:// 开头' }
  }

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return { ok: false, error: 'otpauth URI 格式无效' }
  }

  const type = url.hostname.toLowerCase()
  if (type !== 'totp' && type !== 'hotp') {
    return { ok: false, error: `不支持的 OTP 类型：${type}` }
  }

  const secret = url.searchParams.get('secret') ?? ''
  const secretCheck = decodeBase32(secret)
  if (!secretCheck.ok) return secretCheck

  const rawLabel = decodeURIComponent(url.pathname.replace(/^\//, ''))
  const [labelIssuer, labelAccount] = rawLabel.includes(':')
    ? rawLabel.split(/:(.*)/, 2)
    : ['', rawLabel]

  const issuer = url.searchParams.get('issuer') ?? labelIssuer
  const account = labelAccount || rawLabel

  const algoRaw = (url.searchParams.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', '')
  const algorithm: TotpAlgorithm =
    algoRaw === 'SHA256' ? 'SHA-256' : algoRaw === 'SHA512' ? 'SHA-512' : 'SHA-1'

  const digitsParam = Number(url.searchParams.get('digits') ?? 6)
  const digits: 6 | 8 = digitsParam === 8 ? 8 : 6

  const periodParam = Number(url.searchParams.get('period') ?? 30)
  const period = Number.isFinite(periodParam) && periodParam > 0 ? Math.floor(periodParam) : 30

  return {
    ok: true,
    value: {
      type,
      label: rawLabel,
      issuer,
      account,
      secret: secret.toUpperCase().replace(/[\s\-=]+/g, ''),
      algorithm,
      digits,
      period,
    },
  }
}
