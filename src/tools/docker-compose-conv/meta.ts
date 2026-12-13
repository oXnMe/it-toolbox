import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'docker-compose-conv',
  name: 'Docker Run → Compose',
  nameEn: 'Docker Run to Compose',
  description: '将 docker run 命令行参数一键转换为标准 docker-compose.yml，支持端口、卷挂载、环境变量、网络与重启策略',
  category: 'devops',
  tags: ['docker', 'compose', 'yaml', 'container', 'devops'],
  keywords: ['docker run', 'docker-compose', '容器编排', 'Compose 转换'],
  icon: 'FileCode2',
}
