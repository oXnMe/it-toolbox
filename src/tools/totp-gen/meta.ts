import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'totp-gen',
  name: 'OTP / 2FA 验证码',
  nameEn: 'TOTP / 2FA Code Generator',
  description: '基于 RFC 6238 生成与校验 TOTP 两步验证动态码，支持 SHA-1/256/512、otpauth:// URI 解析与二维码生成',
  category: 'crypto',
  tags: ['totp', 'otp', '2fa', 'mfa', 'authenticator', 'rfc6238'],
  keywords: ['两步验证', '动态验证码', '2FA', 'Google Authenticator', 'TOTP', 'OTP'],
  icon: 'LockKeyhole',
}
