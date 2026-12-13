import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'basic-auth',
  name: 'Basic Auth 生成/解析',
  nameEn: 'HTTP Basic Auth Generator',
  description: '生成或解码 HTTP Authorization Basic 认证请求头，支持 UTF-8 字符与 cURL 片段一键复制',
  category: 'network',
  tags: ['http', 'basic', 'auth', 'authorization', 'header', 'base64'],
  keywords: ['Basic Auth', 'Authorization', 'HTTP 认证', '请求头', '凭据'],
  icon: 'KeyRound',
}
