import { useState, useMemo } from 'react'
import type { CountryCode } from 'libphonenumber-js/min'
import { CheckCircle2, XCircle, Copy, Check, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { listPhoneCountries, parsePhoneInfo } from '@core/phone'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const SAMPLES: Array<{ label: string; value: string; country: CountryCode }> = [
  { label: '中国 +86', value: '138 0013 8000', country: 'CN' },
  { label: '美国 +1', value: '+1 650-253-0000', country: 'US' },
  { label: '英国 +44', value: '+44 20 7946 0958', country: 'GB' },
  { label: '日本 +81', value: '+81 3-5555-0199', country: 'JP' },
]

export default function PhoneParserTool() {
  const [input, setInput] = useState('')
  const [defaultCountry, setDefaultCountry] = useState<CountryCode>('CN')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  const countries = useMemo(() => listPhoneCountries(), [])
  const parsed = useMemo(() => {
    if (!input.trim()) return null
    return parsePhoneInfo(input, defaultCountry)
  }, [input, defaultCountry])

  const copyField = async (key: string, val: string) => {
    await copy(val)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
  }

  const reset = () => {
    setInput('')
    setDefaultCountry('CN')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={parsed?.ok ? parsed.value.e164 : ''}>
      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted flex items-center gap-1">
            <ClipboardPaste className="w-3.5 h-3.5" />
            示例:
          </span>
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              onClick={() => {
                addRecentTool(meta.id)
                setDefaultCountry(s.country)
                setInput(s.value)
              }}
              className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              默认国家/地区（无 + 区号时生效）
            </label>
            <select
              value={defaultCountry}
              onChange={(e) => setDefaultCountry(e.target.value as CountryCode)}
              className="w-full px-3 py-2 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.callingCode})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
              电话号码
            </label>
            <input
              type="text"
              value={input}
              onChange={(e) => {
                if (!input && e.target.value.trim()) addRecentTool(meta.id)
                setInput(e.target.value)
              }}
              placeholder="如 +86 138 0013 8000 或 13800138000"
              spellCheck={false}
              className="tool-input font-mono"
            />
          </div>
        </div>

        {parsed && !parsed.ok && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-400">
            {parsed.error}
          </div>
        )}

        {parsed && parsed.ok && (
          <div className="flex flex-col gap-3">
            <div
              className={`rounded-xl border p-3.5 flex items-center gap-2.5 text-sm ${
                parsed.value.isValid
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
              }`}
            >
              {parsed.value.isValid ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {parsed.value.isValid
                ? `有效号码 · ${parsed.value.country} (${parsed.value.countryCallingCode})`
                : `号段校验未通过（可能位数或前缀不合法，isPossible=${String(parsed.value.isPossible)}）`}
            </div>

            <div className="flex flex-col gap-2">
              {(
                [
                  { key: 'e164', label: 'E.164 国际标准格式', val: parsed.value.e164 },
                  { key: 'intl', label: '国际阅读格式', val: parsed.value.international },
                  { key: 'nat', label: '本地国内格式', val: parsed.value.national },
                  { key: 'uri', label: 'RFC 3966 (tel: URI)', val: parsed.value.uri },
                  { key: 'raw', label: '纯国内号码（不含区号）', val: parsed.value.nationalNumber },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-bg-surface border border-border-base"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-text-muted">{row.label}</div>
                    <div className="font-mono text-sm text-text-primary break-all">{row.val}</div>
                  </div>
                  <button
                    onClick={() => void copyField(row.key, row.val)}
                    className="p-2 rounded-lg hover:bg-bg-raised text-text-muted hover:text-accent transition-colors flex-shrink-0"
                  >
                    {copiedKey === row.key ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
