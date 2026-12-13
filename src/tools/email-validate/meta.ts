import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'email-validate',
  name: '邮箱验证与规范化',
  nameEn: 'Email Validator & Normalizer',
  description: 'RFC 5322 合规验证、批量验证，以及邮箱地址规范化去重（支持 Gmail 去点、去 +alias 与域名统一）',
  category: 'network',
  tags: ['email', 'validate', 'normalize', 'dedupe', 'rfc5322'],
  keywords: ['邮箱', '验证', '邮箱规范化', '去重', 'Gmail', '电子邮件'],
  icon: 'Mail',
}
