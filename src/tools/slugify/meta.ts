import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'slugify',
  name: 'URL Slug 生成器',
  nameEn: 'Slugify String',
  description: '将标题或任意文本转换为 URL / 文件名安全的 Slug，自动去除重音符号，支持自定义分隔符与多行批量转换',
  category: 'text',
  tags: ['slug', 'slugify', 'url', 'seo', 'filename', 'text'],
  keywords: ['Slug', 'URL 别名', '文件名安全', '去重音', 'SEO'],
  icon: 'Link',
}
