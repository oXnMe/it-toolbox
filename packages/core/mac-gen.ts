import type { Result } from './common'

export type MacSeparator = ':' | '-' | '.' | ''

export interface MacGenOptions {
  count?: number
  prefix?: string
  separator?: MacSeparator
  uppercase?: boolean
  locallyAdministered?: boolean
  multicast?: boolean
}

function randomByte(): number {
  const arr = new Uint8Array(1)
  crypto.getRandomValues(arr)
  return arr[0]
}

/** 批量生成随机 MAC 地址（支持自定义前缀、分隔符、大小写与 UAA/LAA 标志） */
export function generateMacAddresses(options: MacGenOptions = {}): Result<string[]> {
  const count = Math.max(1, Math.min(500, Math.floor(options.count ?? 5)))
  const sep = options.separator ?? ':'
  const uppercase = options.uppercase ?? true
  const rawPrefix = (options.prefix ?? '').trim().replace(/[:\-.\s]/g, '')

  if (rawPrefix && !/^[0-9a-fA-F]+$/.test(rawPrefix)) {
    return { ok: false, error: '前缀只能包含十六进制字符（0-9, A-F）及分隔符' }
  }
  if (rawPrefix.length > 12) {
    return { ok: false, error: '前缀长度不能超过 12 位十六进制字符' }
  }
  if (rawPrefix.length % 2 !== 0) {
    return { ok: false, error: '前缀需为偶数位十六进制字符（如 AA:BB:CC）' }
  }

  const fixedBytes: number[] = []
  for (let i = 0; i < rawPrefix.length; i += 2) {
    fixedBytes.push(parseInt(rawPrefix.slice(i, i + 2), 16))
  }

  const results: string[] = []
  for (let i = 0; i < count; i++) {
    const bytes = new Array<number>(6)
    for (let b = 0; b < 6; b++) {
      bytes[b] = b < fixedBytes.length ? fixedBytes[b] : randomByte()
    }

    // 仅在未锁定首字节时按选项调整单播/组播与 UAA/LAA 位
    if (fixedBytes.length === 0) {
      if (options.multicast) bytes[0] |= 0x01
      else bytes[0] &= 0xfe

      if (options.locallyAdministered) bytes[0] |= 0x02
      else bytes[0] &= 0xfd
    }

    const hexBytes = bytes.map((v) => {
      const h = v.toString(16).padStart(2, '0')
      return uppercase ? h.toUpperCase() : h
    })

    if (sep === '.') {
      results.push(`${hexBytes[0]}${hexBytes[1]}.${hexBytes[2]}${hexBytes[3]}.${hexBytes[4]}${hexBytes[5]}`)
    } else {
      results.push(hexBytes.join(sep))
    }
  }

  return { ok: true, value: results }
}
