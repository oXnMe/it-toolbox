import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'iban-validator',
  name: 'IBAN 银行账号校验',
  nameEn: 'IBAN Validator & Parser',
  description: '按 ISO 13616 与 Mod-97 算法校验 70+ 国家/地区国际银行账号 IBAN，解析国家码、BBAN 并生成分组格式',
  category: 'converter',
  tags: ['iban', 'bank', 'finance', 'validate', 'mod97', 'iso13616'],
  keywords: ['IBAN', '银行账号校验', '国际汇款', 'BBAN', 'Mod-97'],
  icon: 'Banknote',
}
