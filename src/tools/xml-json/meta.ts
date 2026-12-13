import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'xml-json',
  name: 'XML ↔ JSON',
  nameEn: 'XML / JSON Converter',
  description: 'XML 与 JSON 格式双向互转，支持属性前缀保留、CDATA、实体编解码与类型推断',
  category: 'format',
  tags: ['xml', 'json', 'convert', 'format', 'data'],
  keywords: ['XML 转 JSON', 'JSON 转 XML', '格式互转', 'XML', 'JSON'],
  icon: 'ArrowLeftRight',
}
