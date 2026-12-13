import type { Result } from './common'

export type LegacyCipherAlgorithm = 'TripleDES' | 'Rabbit' | 'RC4'

/**
 * 遗留对称加密算法兼容实现（按需动态加载 crypto-js 子模块，不影响默认 AES-GCM 包体积）
 * 输出与 CryptoJS / OpenSSL Salted__ 格式兼容。
 */
export async function legacyEncrypt(
  plaintext: string,
  secret: string,
  algorithm: LegacyCipherAlgorithm,
): Promise<Result<string>> {
  try {
    if (algorithm === 'TripleDES') {
      const mod = (await import('crypto-js/tripledes')).default
      return { ok: true, value: mod.encrypt(plaintext, secret).toString() }
    }
    if (algorithm === 'Rabbit') {
      const mod = (await import('crypto-js/rabbit')).default
      return { ok: true, value: mod.encrypt(plaintext, secret).toString() }
    }
    const mod = (await import('crypto-js/rc4')).default
    return { ok: true, value: mod.encrypt(plaintext, secret).toString() }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export async function legacyDecrypt(
  ciphertext: string,
  secret: string,
  algorithm: LegacyCipherAlgorithm,
): Promise<Result<string>> {
  try {
    const encUtf8 = (await import('crypto-js/enc-utf8')).default
    let bytes
    if (algorithm === 'TripleDES') {
      const mod = (await import('crypto-js/tripledes')).default
      bytes = mod.decrypt(ciphertext.trim(), secret)
    } else if (algorithm === 'Rabbit') {
      const mod = (await import('crypto-js/rabbit')).default
      bytes = mod.decrypt(ciphertext.trim(), secret)
    } else {
      const mod = (await import('crypto-js/rc4')).default
      bytes = mod.decrypt(ciphertext.trim(), secret)
    }
    const text = bytes.toString(encUtf8)
    if (!text) {
      return { ok: false, error: '解密失败，请检查密钥、算法或密文格式是否正确' }
    }
    return { ok: true, value: text }
  } catch {
    return { ok: false, error: '解密失败，请检查密钥、算法或密文格式是否正确' }
  }
}
