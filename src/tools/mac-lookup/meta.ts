import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'mac-lookup',
  name: 'MAC 厂商查询',
  nameEn: 'MAC Address Lookup',
  description: '查询 MAC 地址对应的 IEEE OUI 厂商与注册地址，支持冒号/连字符/Cisco 点分格式、批量查询及随机 MAC (LAA) 识别',
  category: 'network',
  tags: ['mac', 'oui', 'vendor', 'network', 'hardware', 'ieee'],
  keywords: ['MAC 地址', '厂商查询', 'OUI', '网卡', '物理地址', 'IEEE', '批量查询'],
  icon: 'Radio',
}
