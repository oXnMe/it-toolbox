import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'numeronym',
  name: '数字缩写生成 (Numeronym)',
  nameEn: 'Numeronym Generator',
  description: '将英文长词转换为数字缩写形式（如 internationalization → i18n、kubernetes → k8s），支持多词批量转换',
  category: 'text',
  tags: ['numeronym', 'i18n', 'k8s', 'a11y', 'abbreviation', 'text'],
  keywords: ['数字缩写', 'Numeronym', 'i18n', 'k8s', 'a11y', 'l10n'],
  icon: 'Hash',
}
