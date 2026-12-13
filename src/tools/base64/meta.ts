import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'base64',
  name: 'Base64 编解码',
  nameEn: 'Base64 Encoder/Decoder',
  description: '文本 Base64/Base64URL 编解码，支持文件与 Base64 双向转换、图片预览与文件下载',
  category: 'encoding',
  tags: ['base64', 'encode', 'decode', 'base64url', 'file'],
  keywords: ['编码', '解码', '二进制', '文件转Base64', 'Base64转文件', 'Data URI'],
  icon: 'Binary',
}
