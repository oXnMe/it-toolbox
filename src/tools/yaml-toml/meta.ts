import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'yaml-toml',
  name: 'YAML ↔ TOML',
  nameEn: 'YAML / TOML Converter',
  description: 'YAML 与 TOML 配置文件格式双向直接互转，支持缩进配置与一键反向验证',
  category: 'format',
  tags: ['yaml', 'toml', 'convert', 'config', 'format'],
  keywords: ['YAML 转 TOML', 'TOML 转 YAML', '配置转换', 'YAML', 'TOML'],
  icon: 'ArrowLeftRight',
}
