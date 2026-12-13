import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'eta-calc',
  name: 'ETA 预计完成时间',
  nameEn: 'ETA Calculator',
  description: '输入任务总量、单位处理耗时或吞吐速率，快速估算总耗时、剩余时间与预计完成时刻',
  category: 'datetime',
  tags: ['eta', 'time', 'estimate', 'progress', 'duration'],
  keywords: ['ETA', '预计完成时间', '剩余时间', '进度估算', '耗时'],
  icon: 'Clock',
}
