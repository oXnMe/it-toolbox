import type { Result } from './common'

export interface Ipv4Converted {
  ipv4: string
  decimal: number
  hex: string
  hexCompact: string
  binary: string
  binaryDotted: string
  ipv6Mapped: string
  ipv6Short: string
  ipClass: string
  isPrivate: boolean
}

export interface Ipv4RangeExpanded {
  oldStart: string
  oldEnd: string
  oldSize: number
  newStart: string
  newEnd: string
  newSize: number
  cidr: string
  prefixLength: number
  netmask: string
}

export interface Ipv6UlaResult {
  mac: string
  globalId: string
  prefix48: string
  firstSubnet64: string
  rangeStart: string
  rangeEnd: string
}

export function ipv4ToInt(ip: string): Result<number> {
  const trimmed = ip.trim()
  const parts = trimmed.split('.')
  if (parts.length !== 4) {
    return { ok: false, error: '请输入合法的 IPv4 地址（例如 192.168.1.1）' }
  }
  let num = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return { ok: false, error: `非法段「${part}」，每段必须为 0-255 的整数` }
    }
    const n = Number(part)
    if (n < 0 || n > 255) {
      return { ok: false, error: `数值越界「${part}」，每段必须在 0-255 之间` }
    }
    num = ((num << 8) | n) >>> 0
  }
  return { ok: true, value: num }
}

export function intToIpv4(num: number): string {
  const u = num >>> 0
  return [
    (u >>> 24) & 0xff,
    (u >>> 16) & 0xff,
    (u >>> 8) & 0xff,
    u & 0xff,
  ].join('.')
}

/** 支持点分十进制、32 位无符号整数、0x 十六进制或 32 位二进制输入 */
export function convertIpv4Address(input: string): Result<Ipv4Converted> {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '请输入 IPv4 地址、十进制整数或十六进制值' }

  let num: number
  if (/^\d+\.\d+\.\d+\.\d+$/.test(trimmed)) {
    const parsed = ipv4ToInt(trimmed)
    if (!parsed.ok) return parsed
    num = parsed.value
  } else if (/^0x[0-9a-fA-F]{1,8}$/.test(trimmed)) {
    num = parseInt(trimmed.slice(2), 16) >>> 0
  } else if (/^[01]{32}$/.test(trimmed.replace(/[.\s]/g, ''))) {
    num = parseInt(trimmed.replace(/[.\s]/g, ''), 2) >>> 0
  } else if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed)
    if (!Number.isSafeInteger(n) || n < 0 || n > 0xffffffff) {
      return { ok: false, error: '十进制 IPv4 数值必须在 0 到 4294967295 之间' }
    }
    num = n >>> 0
  } else {
    return { ok: false, error: '无法识别的 IPv4 格式（支持点分十进制、十进制整数、0x 十六进制或 32 位二进制）' }
  }

  const ipv4 = intToIpv4(num)
  const octets = [
    (num >>> 24) & 0xff,
    (num >>> 16) & 0xff,
    (num >>> 8) & 0xff,
    num & 0xff,
  ]
  const hexCompact = num.toString(16).toUpperCase().padStart(8, '0')
  const hex = `0x${hexCompact}`
  const binary = num.toString(2).padStart(32, '0')
  const binaryDotted = octets.map((o) => o.toString(2).padStart(8, '0')).join('.')

  const high16 = ((octets[0] << 8) | octets[1]).toString(16).padStart(4, '0')
  const low16 = ((octets[2] << 8) | octets[3]).toString(16).padStart(4, '0')
  const ipv6Short = `::ffff:${high16}:${low16}`
  const ipv6Mapped = `0000:0000:0000:0000:0000:ffff:${high16}:${low16}`

  const first = octets[0]
  const ipClass =
    first < 128 ? 'A 类' : first < 192 ? 'B 类' : first < 224 ? 'C 类' : first < 240 ? 'D 类（组播）' : 'E 类（保留）'

  const isPrivate =
    first === 10 ||
    (first === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (first === 192 && octets[1] === 168) ||
    first === 127

  return {
    ok: true,
    value: {
      ipv4,
      decimal: num,
      hex,
      hexCompact,
      binary,
      binaryDotted,
      ipv6Mapped,
      ipv6Short,
      ipClass,
      isPrivate,
    },
  }
}

/** 根据起止 IPv4 计算最小覆盖 CIDR 网段 */
export function expandIpv4Range(startIp: string, endIp: string): Result<Ipv4RangeExpanded> {
  const s = ipv4ToInt(startIp)
  if (!s.ok) return { ok: false, error: `起始 IP 错误：${s.error}` }
  const e = ipv4ToInt(endIp)
  if (!e.ok) return { ok: false, error: `结束 IP 错误：${e.error}` }

  if (s.value > e.value) {
    return { ok: false, error: '起始 IP 不能大于结束 IP' }
  }

  const diff = (s.value ^ e.value) >>> 0
  let prefixLength = 32
  let tmp = diff
  while (tmp !== 0) {
    tmp >>>= 1
    prefixLength--
  }

  const mask = prefixLength === 0 ? 0 : (0xffffffff << (32 - prefixLength)) >>> 0
  const network = (s.value & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const newSize = prefixLength === 0 ? 4294967296 : 2 ** (32 - prefixLength)

  return {
    ok: true,
    value: {
      oldStart: intToIpv4(s.value),
      oldEnd: intToIpv4(e.value),
      oldSize: e.value - s.value + 1,
      newStart: intToIpv4(network),
      newEnd: intToIpv4(broadcast),
      newSize,
      cidr: `${intToIpv4(network)}/${prefixLength}`,
      prefixLength,
      netmask: intToIpv4(mask),
    },
  }
}

/** 按 RFC 4193 使用时间戳 + MAC 地址的 SHA-1 摘要生成 IPv6 ULA 地址段 */
export async function generateIpv6Ula(
  macInput: string,
  timestampMs = Date.now(),
): Promise<Result<Ipv6UlaResult>> {
  const hex = macInput.trim().replace(/[:\-.\s]/g, '').toUpperCase()
  if (!/^[0-9A-F]{12}$/.test(hex)) {
    return { ok: false, error: '请输入合法的 12 位十六进制 MAC 地址（如 20:37:06:12:34:56）' }
  }

  const formattedMac = (hex.match(/.{2}/g) ?? []).join(':')
  // 构造 EUI-64（在中间插入 FFFE，翻转 U/L 位）
  const firstByte = (parseInt(hex.slice(0, 2), 16) ^ 0x02).toString(16).padStart(2, '0')
  const eui64 = `${firstByte}${hex.slice(2, 6)}fffe${hex.slice(6, 12)}`
  const payload = new TextEncoder().encode(`${timestampMs}:${eui64}`)

  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', payload))
  // 取 SHA-1 最后 5 字节（40 bit）作为 Global ID
  const tail = Array.from(digest.slice(15, 20))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  const g1 = tail.slice(0, 2)
  const g2 = tail.slice(2, 6)
  const g3 = tail.slice(6, 10)
  const prefixBase = `fd${g1}:${g2}:${g3}`

  return {
    ok: true,
    value: {
      mac: formattedMac,
      globalId: tail,
      prefix48: `${prefixBase}::/48`,
      firstSubnet64: `${prefixBase}:0000::/64`,
      rangeStart: `${prefixBase}:0000:0000:0000:0000:0000`,
      rangeEnd: `${prefixBase}:ffff:ffff:ffff:ffff:ffff`,
    },
  }
}
