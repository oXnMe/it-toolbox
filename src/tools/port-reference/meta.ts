import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'port-reference',
  name: '常用端口与随机端口',
  nameEn: 'Port Reference & Random Port Generator',
  description: '常见服务端口号查询（按协议/服务分类），以及随机可用端口号生成（自动避开已知端口）',
  category: 'network',
  tags: ['port', 'network', 'protocol', 'service', 'reference', 'random'],
  keywords: ['端口', '随机端口', '网络', '协议', '服务', 'TCP', 'UDP'],
  icon: 'Network',
}
