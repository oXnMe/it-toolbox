import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'mac-gen',
  name: 'MAC 地址生成器',
  nameEn: 'MAC Address Generator',
  description: '批量生成随机 MAC 地址，支持自定义 OUI 前缀、分隔符（冒号/连字符/Cisco 点分）、大小写及 UAA/LAA 标志控制',
  category: 'generator',
  tags: ['mac', 'generator', 'random', 'network', 'hardware'],
  keywords: ['MAC 生成', '随机 MAC', '网卡地址', 'OUI 前缀'],
  icon: 'Shuffle',
}
