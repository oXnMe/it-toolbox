import { describe, it, expect } from 'vitest'
import { parseIban } from '@core/iban'
import {
  computeBenchmarkStats,
  decodeSafeLink,
  generateRandomPorts,
  textToNatoAlphabet,
  textToNumeronyms,
  toNumeronym,
} from '@core/p2-tools'
import { parsePhoneInfo } from '@core/phone'

describe('parseIban', () => {
  it('校验合法德国与英国 IBAN 并输出分组格式', () => {
    const de = parseIban('DE89 3704 0044 0532 0130 00')
    expect(de.ok).toBe(true)
    if (!de.ok) return
    expect(de.value.valid).toBe(true)
    expect(de.value.countryCode).toBe('DE')
    expect(de.value.countryName).toBe('德国')
    expect(de.value.checkDigits).toBe('89')
    expect(de.value.friendly).toBe('DE89 3704 0044 0532 0130 00')

    const bad = parseIban('DE00 3704 0044 0532 0130 00')
    expect(bad.ok && bad.value.valid).toBe(false)
  })
})

describe('p2-tools', () => {
  it('生成随机端口并避开排除列表', () => {
    const exclude = new Set([80, 443, 3000, 8080])
    const res = generateRandomPorts({ count: 10, min: 1024, max: 65535, exclude })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toHaveLength(10)
    for (const p of res.value) {
      expect(p).toBeGreaterThanOrEqual(1024)
      expect(p).toBeLessThanOrEqual(65535)
      expect(exclude.has(p)).toBe(false)
    }
  })

  it('计算基准耗时均值、中位数、方差与标准差', () => {
    const stats = computeBenchmarkStats('Suite A', [10, 20, 30, 40])
    expect(stats).not.toBeNull()
    expect(stats?.mean).toBe(25)
    expect(stats?.median).toBe(25)
    expect(stats?.min).toBe(10)
    expect(stats?.max).toBe(40)
    expect(stats?.variance).toBe(125)
  })

  it('解码 Outlook SafeLink 链接', () => {
    const res = decodeSafeLink(
      'https://nam02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fgithub.com%2FZoroaaa%2Fit-toolbox&data=05%7C01&sdata=abc&reserved=0',
    )
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.targetUrl).toBe('https://github.com/Zoroaaa/it-toolbox')
    expect(res.value.params.reserved).toBe('0')
  })

  it('转换北约音标字母与数字缩写', () => {
    const nato = textToNatoAlphabet('Ab9')
    expect(nato.map((x) => x.phonetic)).toEqual(['Alfa', 'Bravo', 'Nine'])

    expect(toNumeronym('internationalization')).toBe('i18n')
    expect(toNumeronym('kubernetes')).toBe('k8s')
    expect(toNumeronym('abc')).toBe('abc')
    expect(textToNumeronyms('localization accessibility')).toBe('l10n a11y')
  })
})

describe('parsePhoneInfo (libphonenumber-js/min)', () => {
  it('解析中国与美国手机号并格式化', () => {
    const cn = parsePhoneInfo('13800138000', 'CN')
    expect(cn.ok).toBe(true)
    if (!cn.ok) return
    expect(cn.value.isValid).toBe(true)
    expect(cn.value.country).toBe('CN')
    expect(cn.value.e164).toBe('+8613800138000')
    expect(cn.value.international).toBe('+86 138 0013 8000')

    const us = parsePhoneInfo('+1 650-253-0000')
    expect(us.ok && us.value.country).toBe('US')
    expect(us.ok && us.value.isValid).toBe(true)
  })
})
