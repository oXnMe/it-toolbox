import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'string-obfuscator',
  name: '敏感字符串脱敏',
  nameEn: 'String Obfuscator',
  description: '保留首尾指定位数、中间打星号遮蔽，快速脱敏 API Key、Token、手机号、银行卡号等敏感信息',
  category: 'text',
  tags: ['obfuscate', 'mask', 'secret', 'privacy', 'redact', 'text'],
  keywords: ['字符串脱敏', '打码', '密钥脱敏', 'Token 隐藏', '敏感信息'],
  icon: 'Eye',
}
