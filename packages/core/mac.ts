import type { Result } from './common'

export interface ParsedMac {
  /** 大写纯十六进制字符（6~12 位） */
  hex: string
  /** 是否为完整 48 位（12 位十六进制）MAC 地址 */
  isFull: boolean
  /** 3 位小写十六进制分片前缀（用于定位 /data/oui/{shardPrefix}.json） */
  shardPrefix: string
  /** 6 位标准 OUI 前缀（XX:XX:XX） */
  oui: string
  /** 各类常用表示格式 */
  formatted: {
    colon: string
    hyphen: string
    dot: string
    bare: string
  }
  /** 首字节数值（0~255） */
  firstByte: number
  /** bit 0: 0=单播 Unicast，1=组播/广播 Multicast */
  isMulticast: boolean
  /** 是否为全 F 广播地址 */
  isBroadcast: boolean
  /** bit 1: 0=全球唯一 UAA（IEEE 分配），1=本地管理 LAA（随机 MAC/虚拟网卡） */
  isLocallyAdministered: boolean
}

export type OuiBlockType = 'MA-L (24-bit)' | 'MA-M (28-bit)' | 'MA-S (36-bit)'

export interface OuiMatch {
  /** 命中的前缀键（6/7/9 位大写十六进制） */
  prefix: string
  /** IEEE 分配块类型 */
  blockType: OuiBlockType
  /** 厂商名称（首行） */
  vendor: string
  /** 地址明细行（不含首行厂商名） */
  addressLines: string[]
  /** 推断的国家/地区（通常为地址末行） */
  country: string
  /** 原始多行文本 */
  raw: string
}

export interface OuiMeta {
  version: string
  totalEntries: number
  prefixLength: number
  shards: string[]
}

/**
 * 解析并规范化 MAC 地址或 OUI 前缀（支持冒号、连字符、Cisco 点分、空格、纯十六进制）
 */
export function parseMacAddress(input: string): Result<ParsedMac> {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '请输入 MAC 地址或 OUI 前缀' }

  if (!/^[0-9a-fA-F:\-.\s]+$/.test(trimmed)) {
    return { ok: false, error: '包含非法字符，仅支持十六进制字符（0-9, A-F）及分隔符 : - .' }
  }

  const hex = trimmed.replace(/[:\-.\s]/g, '').toUpperCase()
  if (hex.length < 6) {
    return { ok: false, error: `有效十六进制字符不足（当前 ${hex.length} 位，至少需要 6 位 OUI 前缀）` }
  }
  if (hex.length > 12) {
    return { ok: false, error: `有效十六进制字符过多（当前 ${hex.length} 位，标准 MAC 为 12 位）` }
  }

  const pairs = hex.match(/.{1,2}/g) ?? []
  const colon = pairs.join(':')
  const hyphen = pairs.join('-')
  const dot =
    hex.length === 12
      ? `${hex.slice(0, 4)}.${hex.slice(4, 8)}.${hex.slice(8, 12)}`.toLowerCase()
      : (hex.toLowerCase().match(/.{1,4}/g) ?? []).join('.')

  const firstByte = parseInt(hex.slice(0, 2), 16)
  const isMulticast = (firstByte & 0x01) === 1
  const isLocallyAdministered = (firstByte & 0x02) === 2
  const isBroadcast = hex === 'FFFFFFFFFFFF'

  return {
    ok: true,
    value: {
      hex,
      isFull: hex.length === 12,
      shardPrefix: hex.slice(0, 3).toLowerCase(),
      oui: `${hex.slice(0, 2)}:${hex.slice(2, 4)}:${hex.slice(4, 6)}`,
      formatted: {
        colon,
        hyphen,
        dot,
        bare: hex,
      },
      firstByte,
      isMulticast,
      isBroadcast,
      isLocallyAdministered,
    },
  }
}

/**
 * 在单个 OUI 分片字典中执行最长前缀匹配：36-bit (9) → 28-bit (7) → 24-bit (6)
 */
export function lookupOuiInShard(
  hex: string,
  shard: Record<string, string>,
): OuiMatch | null {
  const upper = hex.toUpperCase()
  const candidates: Array<{ len: number; blockType: OuiBlockType }> = [
    { len: 9, blockType: 'MA-S (36-bit)' },
    { len: 7, blockType: 'MA-M (28-bit)' },
    { len: 6, blockType: 'MA-L (24-bit)' },
  ]

  for (const { len, blockType } of candidates) {
    if (upper.length < len) continue
    const key = upper.slice(0, len)
    const raw = shard[key]
    if (!raw) continue

    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    const vendor = lines[0] ?? raw.trim()
    const addressLines = lines.slice(1)
    const country = addressLines.length > 0 ? addressLines[addressLines.length - 1] : ''

    return {
      prefix: key,
      blockType,
      vendor,
      addressLines,
      country,
      raw,
    }
  }

  return null
}

/**
 * 解析多行输入，过滤空白行与注释行，返回待查询的 MAC 列表
 */
export function splitMacBatchInput(input: string): string[] {
  return input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
}
