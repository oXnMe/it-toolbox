import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'pdf-signature-checker',
  name: 'PDF 签名校验',
  nameEn: 'PDF Signature Checker',
  description: '纯浏览器本地解析 PDF 数字签名，校验 ByteRange 摘要完整性并提取内嵌 X.509 签发证书、有效期与指纹',
  category: 'crypto',
  tags: ['pdf', 'signature', 'x509', 'certificate', 'verify', 'pkcs7'],
  keywords: ['PDF 签名', '电子签章', '签名验证', 'X.509 证书', 'CMS'],
  icon: 'FileCheck',
}
