import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'json-diff',
  name: 'JSON 结构对比',
  nameEn: 'JSON Diff',
  description: '结构化对比两段 JSON 的差异，自动忽略对象键顺序，支持忽略数组顺序与路径级增删改高亮',
  category: 'format',
  tags: ['json', 'diff', 'compare', 'patch', 'object'],
  keywords: ['JSON 对比', 'JSON Diff', '差异比较', '结构对比'],
  icon: 'Diff',
}
