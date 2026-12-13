import { useState, useMemo } from 'react'
import { CheckCircle2, XCircle, Copy, Check, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { parseIban } from '@core/iban'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const SAMPLES = [
  { label: '德国 DE', value: 'DE89 3704 0044 0532 0130 00' },
  { label: '英国 GB', value: 'GB29 NWBK 6016 1331 9268 19' },
  { label: '法国 FR', value: 'FR76 3000 6000 0112 3456 7890 189' },
  { label: '瑞士 QR-IBAN', value: 'CH44 3199 9123 0008 8901 2' },
]

export default function IbanValidator() {
  const [input, setInput] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const result = useMemo(() => {
    if (!input.trim()) return null
    return parseIban(input)
  }, [input])

  const reset = () => setInput('')

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={result?.ok ? result.value.friendly : ''}>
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
                setInput(s.value)
              }}
              className="px-2.5 py-1 rounded-md text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
            >
              {s.label}
            </button>
          ))}
        </div>

        <div>
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider block mb-1.5">
            输入 IBAN 账号
          </label>
          <input
            type="text"
            value={input}
            onChange={(e) => {
              if (!input && e.target.value.trim()) addRecentTool(meta.id)
              setInput(e.target.value)
            }}
            placeholder="DE89 3704 0044 0532 0130 00"
            spellCheck={false}
            className="tool-input font-mono text-base"
          />
        </div>

        {result && result.ok && (
          <div className="flex flex-col gap-3">
            <div
              className={`rounded-xl border p-4 flex items-start gap-3 ${
                result.value.valid
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              {result.value.valid ? (
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <div className="font-semibold text-sm">
                  {result.value.valid ? 'IBAN 校验通过（ISO 13616 / Mod-97 合法）' : 'IBAN 校验未通过'}
                </div>
                {result.value.errors.length > 0 && (
                  <ul className="mt-1.5 text-xs space-y-0.5 list-disc list-inside">
                    {result.value.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-bg-surface border border-border-base p-3.5">
                <div className="text-xs text-text-muted mb-1">所属国家/地区</div>
                <div className="text-sm font-medium text-text-primary">
                  {result.value.countryName} ({result.value.countryCode})
                </div>
              </div>
              <div className="rounded-xl bg-bg-surface border border-border-base p-3.5">
                <div className="text-xs text-text-muted mb-1">校验码 / 长度</div>
                <div className="font-mono text-sm text-text-primary">
                  {result.value.checkDigits} · {result.value.actualLength}
                  {result.value.expectedLength ? ` / ${result.value.expectedLength}` : ''} 位
                  {result.value.isQrIban && (
                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-accent/15 text-accent">
                      QR-IBAN
                    </span>
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-bg-surface border border-border-base p-3.5 sm:col-span-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-text-muted mb-1">标准分组格式（纸质/展示）</div>
                  <div className="font-mono text-sm text-accent break-all">{result.value.friendly}</div>
                </div>
                <button onClick={() => void copy(result.value.friendly)} className="btn-ghost py-1.5 px-2.5 text-xs flex-shrink-0">
                  {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                  复制
                </button>
              </div>
              <div className="rounded-xl bg-bg-surface border border-border-base p-3.5 sm:col-span-2">
                <div className="text-xs text-text-muted mb-1">BBAN（国内银行账号段）</div>
                <div className="font-mono text-sm text-text-primary break-all">{result.value.bban}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
