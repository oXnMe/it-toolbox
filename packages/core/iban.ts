import type { Result } from './common'

/** ISO 13616 各国家/地区标准 IBAN 长度表 */
export const IBAN_COUNTRY_LENGTHS: Record<string, { name: string; length: number }> = {
  AD: { name: '安道尔', length: 24 },
  AE: { name: '阿联酋', length: 23 },
  AL: { name: '阿尔巴尼亚', length: 28 },
  AT: { name: '奥地利', length: 20 },
  AZ: { name: '阿塞拜疆', length: 28 },
  BA: { name: '波黑', length: 20 },
  BE: { name: '比利时', length: 16 },
  BG: { name: '保加利亚', length: 22 },
  BH: { name: '巴林', length: 22 },
  BR: { name: '巴西', length: 29 },
  BY: { name: '白俄罗斯', length: 28 },
  CH: { name: '瑞士', length: 21 },
  CR: { name: '哥斯达黎加', length: 22 },
  CY: { name: '塞浦路斯', length: 28 },
  CZ: { name: '捷克', length: 24 },
  DE: { name: '德国', length: 22 },
  DK: { name: '丹麦', length: 18 },
  DO: { name: '多米尼加', length: 28 },
  EE: { name: '爱沙尼亚', length: 20 },
  EG: { name: '埃及', length: 29 },
  ES: { name: '西班牙', length: 24 },
  FI: { name: '芬兰', length: 18 },
  FO: { name: '法罗群岛', length: 18 },
  FR: { name: '法国', length: 27 },
  GB: { name: '英国', length: 22 },
  GE: { name: '格鲁吉亚', length: 22 },
  GI: { name: '直布罗陀', length: 23 },
  GL: { name: '格陵兰', length: 18 },
  GR: { name: '希腊', length: 27 },
  GT: { name: '危地马拉', length: 28 },
  HR: { name: '克罗地亚', length: 21 },
  HU: { name: '匈牙利', length: 28 },
  IE: { name: '爱尔兰', length: 22 },
  IL: { name: '以色列', length: 23 },
  IQ: { name: '伊拉克', length: 23 },
  IS: { name: '冰岛', length: 26 },
  IT: { name: '意大利', length: 27 },
  JO: { name: '约旦', length: 30 },
  KW: { name: '科威特', length: 30 },
  KZ: { name: '哈萨克斯坦', length: 20 },
  LB: { name: '黎巴嫩', length: 28 },
  LC: { name: '圣卢西亚', length: 32 },
  LI: { name: '列支敦士登', length: 21 },
  LT: { name: '立陶宛', length: 20 },
  LU: { name: '卢森堡', length: 20 },
  LV: { name: '拉脱维亚', length: 21 },
  LY: { name: '利比亚', length: 25 },
  MC: { name: '摩纳哥', length: 27 },
  MD: { name: '摩尔多瓦', length: 24 },
  ME: { name: '黑山', length: 22 },
  MK: { name: '北马其顿', length: 19 },
  MR: { name: '毛里塔尼亚', length: 27 },
  MT: { name: '马耳他', length: 31 },
  MU: { name: '毛里求斯', length: 30 },
  NL: { name: '荷兰', length: 18 },
  NO: { name: '挪威', length: 15 },
  PK: { name: '巴基斯坦', length: 24 },
  PL: { name: '波兰', length: 28 },
  PS: { name: '巴勒斯坦', length: 29 },
  PT: { name: '葡萄牙', length: 25 },
  QA: { name: '卡塔尔', length: 29 },
  RO: { name: '罗马尼亚', length: 24 },
  RS: { name: '塞尔维亚', length: 22 },
  SA: { name: '沙特阿拉伯', length: 24 },
  SC: { name: '塞舌尔', length: 31 },
  SE: { name: '瑞典', length: 24 },
  SI: { name: '斯洛文尼亚', length: 19 },
  SK: { name: '斯洛伐克', length: 24 },
  SM: { name: '圣马力诺', length: 27 },
  ST: { name: '圣多美和普林西比', length: 25 },
  SV: { name: '萨尔瓦多', length: 28 },
  TL: { name: '东帝汶', length: 23 },
  TN: { name: '突尼斯', length: 24 },
  TR: { name: '土耳其', length: 26 },
  UA: { name: '乌克兰', length: 29 },
  VA: { name: '梵蒂冈', length: 22 },
  VG: { name: '英属维尔京群岛', length: 24 },
  XK: { name: '科索沃', length: 20 },
}

export interface IbanAnalysis {
  valid: boolean
  electronic: string
  friendly: string
  countryCode: string
  countryName: string
  checkDigits: string
  bban: string
  expectedLength: number | null
  actualLength: number
  isQrIban: boolean
  errors: string[]
}

function mod97(numericStr: string): number {
  let remainder = 0
  for (let i = 0; i < numericStr.length; i++) {
    remainder = (remainder * 10 + (numericStr.charCodeAt(i) - 48)) % 97
  }
  return remainder
}

/** 校验并解析国际银行账号 IBAN（ISO 13616 + Mod-97） */
export function parseIban(input: string): Result<IbanAnalysis> {
  const electronic = input.replace(/[\s\-_]+/g, '').toUpperCase()
  if (!electronic) return { ok: false, error: '请输入 IBAN 账号' }

  const errors: string[] = []
  if (!/^[A-Z0-9]+$/.test(electronic)) {
    errors.push('包含非法字符，IBAN 仅允许字母与数字')
  }
  if (electronic.length < 15 || electronic.length > 34) {
    errors.push(`长度异常（当前 ${electronic.length} 位，合法 IBAN 长度在 15–34 位之间）`)
  }

  const countryCode = electronic.slice(0, 2)
  const checkDigits = electronic.slice(2, 4)
  const bban = electronic.slice(4)
  const countrySpec = IBAN_COUNTRY_LENGTHS[countryCode] ?? null

  if (!/^[A-Z]{2}$/.test(countryCode)) {
    errors.push('前两位必须为 ISO 国家代码字母')
  } else if (!countrySpec) {
    errors.push(`未知或不支持 IBAN 的国家代码：${countryCode}`)
  } else if (electronic.length !== countrySpec.length) {
    errors.push(`${countrySpec.name} (${countryCode}) 标准长度应为 ${countrySpec.length} 位，当前为 ${electronic.length} 位`)
  }

  if (!/^\d{2}$/.test(checkDigits)) {
    errors.push('第 3–4 位校验码必须为两位数字')
  }

  if (errors.length === 0) {
    const rearranged = `${bban}${countryCode}${checkDigits}`
    const expanded = rearranged.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55))
    if (mod97(expanded) !== 1) {
      errors.push('Mod-97 校验和不通过（账号可能存在输入错误）')
    }
  }

  // 瑞士/列支敦士登 QR-IBAN：IID 在 30000–31999 之间
  let isQrIban = false
  if ((countryCode === 'CH' || countryCode === 'LI') && bban.length >= 5) {
    const iid = Number(bban.slice(0, 5))
    isQrIban = Number.isInteger(iid) && iid >= 30000 && iid <= 31999
  }

  const friendly = (electronic.match(/.{1,4}/g) ?? []).join(' ')

  return {
    ok: true,
    value: {
      valid: errors.length === 0,
      electronic,
      friendly,
      countryCode,
      countryName: countrySpec?.name ?? '未知国家/地区',
      checkDigits,
      bban,
      expectedLength: countrySpec?.length ?? null,
      actualLength: electronic.length,
      isQrIban,
      errors,
    },
  }
}
