import {
  entropyToMnemonic,
  mnemonicToEntropy,
  mnemonicToSeed,
  validateMnemonic,
} from '@scure/bip39'
import { wordlist as englishWordlist } from '@scure/bip39/wordlists/english'
import type { Result } from './common'

export type Bip39Language =
  | 'english'
  | 'simplified-chinese'
  | 'traditional-chinese'
  | 'japanese'
  | 'korean'
  | 'french'
  | 'spanish'
  | 'italian'
  | 'portuguese'
  | 'czech'

export const BIP39_LANGUAGES: Array<{ id: Bip39Language; label: string }> = [
  { id: 'english', label: 'English (英语)' },
  { id: 'simplified-chinese', label: '简体中文' },
  { id: 'traditional-chinese', label: '繁體中文' },
  { id: 'japanese', label: '日本語' },
  { id: 'korean', label: '한국어' },
  { id: 'french', label: 'Français' },
  { id: 'spanish', label: 'Español' },
  { id: 'italian', label: 'Italiano' },
  { id: 'portuguese', label: 'Português' },
  { id: 'czech', label: 'Čeština' },
]

export type Bip39Strength = 128 | 160 | 192 | 224 | 256

const wordlistCache = new Map<Bip39Language, string[]>([['english', englishWordlist]])

/** 按需动态加载 BIP39 词表（默认仅英文打入工具包，其余 9 种语言按需懒加载） */
export async function loadBip39Wordlist(lang: Bip39Language): Promise<string[]> {
  const cached = wordlistCache.get(lang)
  if (cached) return cached

  let list: string[]
  switch (lang) {
    case 'simplified-chinese':
      list = (await import('@scure/bip39/wordlists/simplified-chinese')).wordlist
      break
    case 'traditional-chinese':
      list = (await import('@scure/bip39/wordlists/traditional-chinese')).wordlist
      break
    case 'japanese':
      list = (await import('@scure/bip39/wordlists/japanese')).wordlist
      break
    case 'korean':
      list = (await import('@scure/bip39/wordlists/korean')).wordlist
      break
    case 'french':
      list = (await import('@scure/bip39/wordlists/french')).wordlist
      break
    case 'spanish':
      list = (await import('@scure/bip39/wordlists/spanish')).wordlist
      break
    case 'italian':
      list = (await import('@scure/bip39/wordlists/italian')).wordlist
      break
    case 'portuguese':
      list = (await import('@scure/bip39/wordlists/portuguese')).wordlist
      break
    case 'czech':
      list = (await import('@scure/bip39/wordlists/czech')).wordlist
      break
    default:
      list = englishWordlist
  }

  wordlistCache.set(lang, list)
  return list
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function hexToBytes(hex: string): Result<Uint8Array> {
  const clean = hex.trim().replace(/^0x/i, '').replace(/\s+/g, '')
  if (!/^[0-9a-fA-F]+$/.test(clean)) {
    return { ok: false, error: '熵值必须为合法十六进制字符串（0-9, a-f）' }
  }
  const allowedLengths = [32, 40, 48, 56, 64]
  if (!allowedLengths.includes(clean.length)) {
    return {
      ok: false,
      error: `熵值长度需为 32/40/48/56/64 位十六进制（对应 12/15/18/21/24 词），当前为 ${clean.length} 位`,
    }
  }
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return { ok: true, value: bytes }
}

/** 随机生成指定强度的十六进制熵（128–256 bit） */
export function generateBip39Entropy(strength: Bip39Strength = 128): string {
  const bytes = new Uint8Array(strength / 8)
  crypto.getRandomValues(bytes)
  return bytesToHex(bytes)
}

/** 十六进制熵 → BIP39 助记词 */
export async function bip39EntropyToMnemonic(
  entropyHex: string,
  lang: Bip39Language = 'english',
): Promise<Result<string>> {
  const bytesRes = hexToBytes(entropyHex)
  if (!bytesRes.ok) return bytesRes
  try {
    const wordlist = await loadBip39Wordlist(lang)
    return { ok: true, value: entropyToMnemonic(bytesRes.value, wordlist) }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/** BIP39 助记词 → 十六进制熵 */
export async function bip39MnemonicToEntropy(
  mnemonic: string,
  lang: Bip39Language = 'english',
): Promise<Result<string>> {
  const normalized = mnemonic.trim().replace(/\s+/g, ' ')
  if (!normalized) return { ok: false, error: '请输入 BIP39 助记词' }
  try {
    const wordlist = await loadBip39Wordlist(lang)
    if (!validateMnemonic(normalized, wordlist)) {
      return { ok: false, error: '助记词校验和无效或包含不属于所选词表的单词' }
    }
    const bytes = mnemonicToEntropy(normalized, wordlist)
    return { ok: true, value: bytesToHex(bytes) }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/** BIP39 助记词 + 可选 Passphrase → 512-bit 十六进制种子 */
export async function bip39MnemonicToSeedHex(
  mnemonic: string,
  passphrase = '',
): Promise<Result<string>> {
  const normalized = mnemonic.trim().replace(/\s+/g, ' ')
  if (!normalized) return { ok: false, error: '请输入助记词' }
  try {
    const seed = await mnemonicToSeed(normalized, passphrase)
    return { ok: true, value: bytesToHex(seed) }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}
