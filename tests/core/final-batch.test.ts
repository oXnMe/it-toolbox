import { describe, it, expect } from 'vitest'
import {
  bip39EntropyToMnemonic,
  bip39MnemonicToEntropy,
  bip39MnemonicToSeedHex,
  generateBip39Entropy,
} from '@core/bip39'
import { inspectPdfSignatures } from '@core/pdf-signature'
import { legacyDecrypt, legacyEncrypt } from '@core/legacy-cipher'

describe('bip39', () => {
  it('符合官方 BIP39 英文向量（全 0 128-bit 熵）', async () => {
    const zeroEntropy = '00000000000000000000000000000000'
    const mnemonicRes = await bip39EntropyToMnemonic(zeroEntropy, 'english')
    expect(mnemonicRes.ok).toBe(true)
    if (!mnemonicRes.ok) return
    expect(mnemonicRes.value).toBe(
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
    )

    const back = await bip39MnemonicToEntropy(mnemonicRes.value, 'english')
    expect(back.ok && back.value).toBe(zeroEntropy)

    const seed = await bip39MnemonicToSeedHex(mnemonicRes.value, 'TREZOR')
    expect(seed.ok).toBe(true)
    if (seed.ok) {
      expect(seed.value).toBe(
        'c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04',
      )
    }
  })

  it('按需动态加载简体中文词表并往返一致', async () => {
    const entropy = generateBip39Entropy(128)
    const zh = await bip39EntropyToMnemonic(entropy, 'simplified-chinese')
    expect(zh.ok).toBe(true)
    if (!zh.ok) return
    expect(zh.value.split(' ')).toHaveLength(12)

    const back = await bip39MnemonicToEntropy(zh.value, 'simplified-chinese')
    expect(back.ok && back.value).toBe(entropy)
  })
})

describe('inspectPdfSignatures', () => {
  function derWrap(tag: number, content: Uint8Array): Uint8Array {
    const len = content.length
    const lenBytes =
      len < 128
        ? [len]
        : len < 256
          ? [0x81, len]
          : [0x82, (len >> 8) & 0xff, len & 0xff]
    const out = new Uint8Array(1 + lenBytes.length + len)
    out[0] = tag
    out.set(lenBytes, 1)
    out.set(content, 1 + lenBytes.length)
    return out
  }

  function concatBytes(...parts: Uint8Array[]): Uint8Array {
    const total = parts.reduce((s, p) => s + p.length, 0)
    const out = new Uint8Array(total)
    let offset = 0
    for (const p of parts) {
      out.set(p, offset)
      offset += p.length
    }
    return out
  }

  it('解析带 ByteRange 与 CMS messageDigest 的 PDF 签名并验证摘要完整性', async () => {
    const prefix = '%PDF-1.7\n1 0 obj\n<< /Type /Sig /SubFilter /adbe.pkcs7.detached /Name (Alice Dev) /Reason (Release Approval) /Location (Shanghai) /M (D:20261207120000+08\'00\') /ByteRange ['
    const suffixStart = '] /Contents <'
    const suffixEnd = '> >>\nendobj\n%%EOF'

    // 预留固定宽度计算真实 ByteRange
    const placeholderDigest = new Uint8Array(32)
    const oidMd = new Uint8Array([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x04])
    const buildCms = (digest: Uint8Array) => {
      const attr = derWrap(0x30, concatBytes(oidMd, derWrap(0x31, derWrap(0x04, digest))))
      const signerInfos = derWrap(0x31, derWrap(0x30, derWrap(0xa0, attr)))
      const signedData = derWrap(0x30, signerInfos)
      return derWrap(0x30, derWrap(0xa0, signedData))
    }

    const dummyHex = Array.from(buildCms(placeholderDigest), (b) => b.toString(16).padStart(2, '0')).join('')
    const brStub = `0 0000 0000 0000`
    const part1Len = (prefix + brStub + suffixStart).length - 1 // 到 '<' 之前
    const contentsTotalLen = dummyHex.length + 2 // 含 '<' 和 '>'
    const part2Start = part1Len + contentsTotalLen
    const part2Len = suffixEnd.length - 1 // 从 '>' 之后开始
    const brStr = `0 ${String(part1Len).padStart(4, '0')} ${String(part2Start).padStart(4, '0')} ${String(part2Len).padStart(4, '0')}`

    const signedPart1 = new TextEncoder().encode((prefix + brStr + suffixStart).slice(0, part1Len))
    const signedPart2 = new TextEncoder().encode(suffixEnd.slice(1))
    const actualDigest = new Uint8Array(
      await crypto.subtle.digest('SHA-256', concatBytes(signedPart1, signedPart2)),
    )
    const realHex = Array.from(buildCms(actualDigest), (b) => b.toString(16).padStart(2, '0')).join('')
    const fullPdf = new TextEncoder().encode(`${prefix}${brStr}${suffixStart}${realHex}${suffixEnd}`)

    const report = await inspectPdfSignatures(fullPdf)
    expect(report.ok).toBe(true)
    if (!report.ok) return
    expect(report.value.signatures).toHaveLength(1)
    const sig = report.value.signatures[0]
    expect(sig.name).toBe('Alice Dev')
    expect(sig.reason).toBe('Release Approval')
    expect(sig.location).toBe('Shanghai')
    expect(sig.coversWholeDocument).toBe(true)
    expect(sig.digestAlgorithm).toBe('SHA-256')
    expect(sig.digestVerified).toBe(true)
  })

  it('拒绝非 PDF 文件并能识别无签名 PDF', async () => {
    expect((await inspectPdfSignatures(new TextEncoder().encode('hello world'))).ok).toBe(false)
    const unsigned = await inspectPdfSignatures(new TextEncoder().encode('%PDF-1.4\n%%EOF'))
    expect(unsigned.ok && unsigned.value.signatures.length === 0).toBe(true)
  })
})

describe('legacy-cipher (TripleDES / Rabbit / RC4)', () => {
  it('三种遗留算法均能正常加解密往返', async () => {
    for (const algo of ['TripleDES', 'Rabbit', 'RC4'] as const) {
      const enc = await legacyEncrypt('Hello IT-Toolbox 2026!', 'my-secret', algo)
      expect(enc.ok).toBe(true)
      if (!enc.ok) continue
      const dec = await legacyDecrypt(enc.value, 'my-secret', algo)
      expect(dec.ok && dec.value).toBe('Hello IT-Toolbox 2026!')
    }
  })
})
