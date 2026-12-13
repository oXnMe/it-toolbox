import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'line-sorter',
  name: '列表/行处理工具',
  nameEn: 'Line Sorter & List Converter',
  description: '排序/去重/随机打乱/前后缀包裹/引号与分隔符转换/一键生成 SQL IN 与数组',
  category: 'text',
  tags: ['line', 'list', 'sort', 'dedupe', 'shuffle', 'extract', 'prefix', 'suffix'],
  keywords: ['行', '列表转换', '排序', '去重', '前缀', '后缀', '分隔符', 'SQL IN'],
  icon: 'ListOrdered',
}
