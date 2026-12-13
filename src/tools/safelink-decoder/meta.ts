import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'safelink-decoder',
  name: 'Outlook SafeLink 解码',
  nameEn: 'Outlook SafeLink Decoder',
  description: '提取并解码 Microsoft Outlook SafeLink 包装链接中的真实目标 URL 及附加参数',
  category: 'encoding',
  tags: ['safelink', 'outlook', 'microsoft', 'url', 'decode'],
  keywords: ['SafeLink', 'Outlook 链接解码', '邮件安全链接', 'URL 提取'],
  icon: 'Unlink',
}
