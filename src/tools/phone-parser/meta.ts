import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'phone-parser',
  name: '国际手机号解析',
  nameEn: 'Phone Parser & Formatter',
  description: '解析与校验全球手机/电话号码，自动识别所属国家区号并输出 E.164、国际、国内与 tel: URI 格式',
  category: 'converter',
  tags: ['phone', 'mobile', 'e164', 'international', 'validate', 'format'],
  keywords: ['手机号解析', '国际区号', 'E.164', '电话格式化'],
  icon: 'Radio',
}
