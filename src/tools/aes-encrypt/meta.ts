import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'aes-encrypt',
  name: '对称加密解密',
  nameEn: 'Symmetric Encrypt/Decrypt (AES / 3DES / Rabbit / RC4)',
  description: 'AES-GCM（推荐，Web Crypto）对称加密解密，并按需兼容 TripleDES、Rabbit、RC4 遗留算法',
  category: 'crypto',
  tags: ['aes', 'tripledes', 'rabbit', 'rc4', 'encrypt', 'decrypt', 'crypto', 'symmetric'],
  keywords: ['加密', '解密', '密码', 'AES', 'TripleDES', 'RC4', 'Rabbit'],
  icon: 'Lock',
}
