import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'device-info',
  name: '设备与浏览器信息',
  nameEn: 'Device Information',
  description: '一页汇总当前屏幕分辨率、视口尺寸、像素比 DPR、色深、CPU 核数、时区、语言与 User-Agent 信息',
  category: 'network',
  tags: ['device', 'browser', 'screen', 'viewport', 'dpr', 'info'],
  keywords: ['设备信息', '屏幕分辨率', 'DPR', '浏览器信息', '视口'],
  icon: 'Monitor',
}
