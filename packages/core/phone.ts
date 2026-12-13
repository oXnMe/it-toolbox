import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/min'
import type { Result } from './common'

export interface ParsedPhoneInfo {
  country: string
  countryCallingCode: string
  nationalNumber: string
  international: string
  national: string
  e164: string
  uri: string
  isValid: boolean
  isPossible: boolean
}

export function listPhoneCountries(): Array<{ code: CountryCode; callingCode: string }> {
  return getCountries().map((code) => ({
    code,
    callingCode: `+${getCountryCallingCode(code)}`,
  }))
}

export function parsePhoneInfo(
  input: string,
  defaultCountry?: CountryCode,
): Result<ParsedPhoneInfo> {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '请输入手机或电话号码' }

  const phone = parsePhoneNumberFromString(trimmed, defaultCountry)
  if (!phone) {
    return { ok: false, error: '无法解析该号码，请检查格式或选择默认国家/地区' }
  }

  return {
    ok: true,
    value: {
      country: phone.country ?? '未知',
      countryCallingCode: `+${phone.countryCallingCode}`,
      nationalNumber: phone.nationalNumber,
      international: phone.formatInternational(),
      national: phone.formatNational(),
      e164: phone.number,
      uri: phone.getURI(),
      isValid: phone.isValid(),
      isPossible: phone.isPossible(),
    },
  }
}
