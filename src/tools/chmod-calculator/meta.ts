import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'chmod-calculator',
  name: 'Chmod 权限计算器',
  nameEn: 'Chmod Calculator',
  description: 'Linux 文件权限计算器，支持 rwx 勾选、SUID/SGID/Sticky 特殊位、八进制与符号双向同步及 chmod 命令生成',
  category: 'devops',
  tags: ['chmod', 'linux', 'permission', 'unix', 'octal', 'shell'],
  keywords: ['Linux 权限', 'chmod', '755', '644', 'rwx', 'SUID', 'SGID'],
  icon: 'Shield',
}
