import type { Result } from './common'
import { encodeBase64, decodeBase64 } from './encoding'

export interface BasicAuthEncoded {
  token: string
  header: string
  curlHeader: string
}

export interface BasicAuthDecoded {
  username: string
  password: string
  token: string
}

/** 将用户名与密码编码为 HTTP Basic Auth 请求头（UTF-8 安全） */
export function encodeBasicAuth(username: string, password: string): Result<BasicAuthEncoded> {
  if (username.includes(':')) {
    return { ok: false, error: '按 RFC 7617 规范，Basic Auth 用户名不能包含冒号（:）' }
  }
  const encoded = encodeBase64(`${username}:${password}`)
  if (!encoded.ok) return encoded

  const header = `Authorization: Basic ${encoded.value}`
  return {
    ok: true,
    value: {
      token: encoded.value,
      header,
      curlHeader: `-H "${header}"`,
    },
  }
}

/** 解码 Authorization: Basic <token> 或纯 Base64 凭据 */
export function decodeBasicAuth(input: string): Result<BasicAuthDecoded> {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '请输入 Authorization 头或 Basic Token' }

  const token = trimmed
    .replace(/^authorization\s*:\s*/i, '')
    .replace(/^basic\s+/i, '')
    .trim()

  if (!token) return { ok: false, error: '未提取到有效的 Base64 Token' }

  const decoded = decodeBase64(token)
  if (!decoded.ok) return { ok: false, error: 'Base64 解码失败，请检查输入格式' }

  const colonIdx = decoded.value.indexOf(':')
  if (colonIdx === -1) {
    return { ok: false, error: '解码结果缺少冒号分隔符（应为 username:password）' }
  }

  return {
    ok: true,
    value: {
      username: decoded.value.slice(0, colonIdx),
      password: decoded.value.slice(colonIdx + 1),
      token,
    },
  }
}
