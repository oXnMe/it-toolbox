import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'bip39-generator',
  name: 'BIP39 助记词生成',
  nameEn: 'BIP39 Passphrase Generator',
  description: '纯本地生成与校验 BIP39 助记词（12/15/18/21/24 词），支持 10 国词表按需加载、熵值双向转换与 512-bit 种子派生',
  category: 'crypto',
  tags: ['bip39', 'mnemonic', 'seed', 'wallet', 'entropy', 'crypto'],
  keywords: ['BIP39', '助记词', '钱包种子', '熵', 'Mnemonic'],
  icon: 'KeySquare',
}
