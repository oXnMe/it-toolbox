import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'ipv6-ula',
  name: 'IPv6 ULA 地址生成',
  nameEn: 'IPv6 ULA Generator',
  description: '按 RFC 4193 标准生成本地唯一不可路由的 IPv6 ULA 私有地址段（fd00::/8）及首个 /64 子网',
  category: 'network',
  tags: ['ipv6', 'ula', 'rfc4193', 'network', 'subnet', 'private'],
  keywords: ['IPv6 ULA', 'RFC 4193', 'fd00', '私有 IPv6', '内网地址'],
  icon: 'Globe',
}
