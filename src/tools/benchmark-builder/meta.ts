import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'benchmark-builder',
  name: '基准耗时对比器',
  nameEn: 'Benchmark Builder',
  description: '录入多组任务耗时数据，自动计算均值、中位数、标准差与相对倍率，一键导出 Markdown 对比表格',
  category: 'devops',
  tags: ['benchmark', 'performance', 'stats', 'mean', 'variance', 'markdown'],
  keywords: ['基准测试', '性能对比', '耗时统计', '均值方差', 'Markdown 表格'],
  icon: 'Activity',
}
