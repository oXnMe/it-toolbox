import { useState, useEffect, useMemo, useCallback } from 'react'
import QRCode from 'qrcode'
import {
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  buildOtpAuthUri,
  generateBase32Secret,
  generateTotp,
  parseOtpAuthUri,
  verifyTotp,
  type TotpAlgorithm,
} from '@core/totp'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

function formatCode(code: string): string {
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`
  if (code.length === 8) return `${code.slice(0, 4)} ${code.slice(4)}`
  return code
}

export default function TotpGenerator() {
  const [secret, setSecret] = useState(() => generateBase32Secret(20))
  const [issuer, setIssuer] = useState('IT Toolbox')
  const [account, setAccount] = useState('dev@example.com')
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>('SHA-1')
  const [digits, setDigits] = useState<6 | 8>(6)
  const [period, setPeriod] = useState(30)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [codes, setCodes] = useState<{ prev: string; current: string; next: string }>({
    prev: '',
    current: '',
    next: '',
  })
  const [error, setError] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [uriImport, setUriImport] = useState('')
  const [uriError, setUriError] = useState('')

  const [verifyInput, setVerifyInput] = useState('')
  const [verifyState, setVerifyState] = useState<{ valid: boolean; delta: number | null } | null>(null)

  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [])

  const epochSec = Math.floor(nowMs / 1000)
  const safePeriod = period > 0 ? period : 30
  const counter = Math.floor(epochSec / safePeriod)
  const remainingSec = safePeriod - (epochSec % safePeriod)
  const progressPct = (remainingSec / safePeriod) * 100

  useEffect(() => {
    let cancelled = false
    const ts = counter * safePeriod * 1000
    Promise.all([
      generateTotp({ secret, algorithm, digits, period: safePeriod, timestampMs: ts - safePeriod * 1000 }),
      generateTotp({ secret, algorithm, digits, period: safePeriod, timestampMs: ts }),
      generateTotp({ secret, algorithm, digits, period: safePeriod, timestampMs: ts + safePeriod * 1000 }),
    ]).then(([prevRes, curRes, nextRes]) => {
      if (cancelled) return
      if (!curRes.ok) {
        setError(curRes.error)
        setCodes({ prev: '', current: '', next: '' })
        return
      }
      setError('')
      setCodes({
        prev: prevRes.ok ? prevRes.value : '',
        current: curRes.value,
        next: nextRes.ok ? nextRes.value : '',
      })
    })
    return () => {
      cancelled = true
    }
  }, [secret, algorithm, digits, safePeriod, counter])

  const otpAuthUri = useMemo(() => {
    if (!secret.trim() || error) return ''
    return buildOtpAuthUri({ secret, issuer, account, algorithm, digits, period: safePeriod })
  }, [secret, issuer, account, algorithm, digits, safePeriod, error])

  useEffect(() => {
    if (!otpAuthUri) {
      setQrDataUrl('')
      return
    }
    let active = true
    QRCode.toDataURL(otpAuthUri, { width: 192, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl('')
      })
    return () => {
      active = false
    }
  }, [otpAuthUri])

  const handleImportUri = useCallback(() => {
    if (!uriImport.trim()) return
    const parsed = parseOtpAuthUri(uriImport)
    if (!parsed.ok) {
      setUriError(parsed.error)
      return
    }
    addRecentTool(meta.id)
    setUriError('')
    setSecret(parsed.value.secret)
    setIssuer(parsed.value.issuer)
    setAccount(parsed.value.account)
    setAlgorithm(parsed.value.algorithm)
    setDigits(parsed.value.digits)
    setPeriod(parsed.value.period)
  }, [uriImport, addRecentTool])

  const handleVerify = useCallback(async () => {
    if (!verifyInput.trim()) return
    addRecentTool(meta.id)
    const res = await verifyTotp(verifyInput, {
      secret,
      algorithm,
      digits,
      period: safePeriod,
      timestampMs: Date.now(),
    })
    if (res.ok) setVerifyState(res.value)
    else setVerifyState({ valid: false, delta: null })
  }, [verifyInput, secret, algorithm, digits, safePeriod, addRecentTool])

  const regenerateSecret = () => {
    addRecentTool(meta.id)
    setSecret(generateBase32Secret(20))
    setVerifyState(null)
  }

  const reset = () => {
    setSecret(generateBase32Secret(20))
    setIssuer('IT Toolbox')
    setAccount('dev@example.com')
    setAlgorithm('SHA-1')
    setDigits(6)
    setPeriod(30)
    setUriImport('')
    setUriError('')
    setVerifyInput('')
    setVerifyState(null)
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={codes.current}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左侧：实时动态码 + 校验 */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* 当前动态码卡片 */}
          <div className="rounded-xl bg-bg-surface border border-border-base p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-text-muted uppercase tracking-wider">
                当前 TOTP 验证码
              </span>
              <span className="font-mono text-xs text-accent">
                剩余 {remainingSec}s / {safePeriod}s
              </span>
            </div>

            {error ? (
              <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="font-mono text-4xl sm:text-5xl font-bold tracking-widest text-accent">
                    {formatCode(codes.current)}
                  </div>
                  <button
                    onClick={() => void copy(codes.current)}
                    disabled={!codes.current}
                    className="btn-primary text-xs"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? '已复制' : '复制动态码'}
                  </button>
                </div>

                {/* 倒计时进度条 */}
                <div className="w-full h-1.5 rounded-full bg-bg-raised overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      remainingSec <= 5 ? 'bg-rose-500' : 'bg-accent'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* 上一周期 / 下一周期 */}
                <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                  <div className="rounded-lg bg-bg-raised/60 px-3 py-2 flex items-center justify-between">
                    <span className="text-text-muted">上一周期 (-{safePeriod}s)</span>
                    <span className="font-mono text-text-secondary">{formatCode(codes.prev)}</span>
                  </div>
                  <div className="rounded-lg bg-bg-raised/60 px-3 py-2 flex items-center justify-between">
                    <span className="text-text-muted">下一周期 (+{safePeriod}s)</span>
                    <span className="font-mono text-text-secondary">{formatCode(codes.next)}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* 密钥与参数设置 */}
          <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
                  Base32 密钥 (Secret)
                </label>
                <button
                  onClick={regenerateSecret}
                  className="text-xs text-text-secondary hover:text-accent flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  随机生成密钥
                </button>
              </div>
              <input
                type="text"
                value={secret}
                onChange={(e) => {
                  addRecentTool(meta.id)
                  setSecret(e.target.value)
                  setVerifyState(null)
                }}
                spellCheck={false}
                placeholder="输入 Base32 密钥（A-Z, 2-7）"
                className="px-3 py-2 rounded-lg bg-bg-raised border border-border-base font-mono text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">算法</label>
                <select
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value as TotpAlgorithm)}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  <option value="SHA-1">SHA-1（默认兼容）</option>
                  <option value="SHA-256">SHA-256</option>
                  <option value="SHA-512">SHA-512</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">位数</label>
                <select
                  value={digits}
                  onChange={(e) => setDigits(Number(e.target.value) === 8 ? 8 : 6)}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  <option value={6}>6 位</option>
                  <option value={8}>8 位</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">步长（秒）</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={period}
                  onChange={(e) => setPeriod(Math.max(5, Math.min(300, Number(e.target.value) || 30)))}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">签发者 (Issuer)</label>
                <input
                  type="text"
                  value={issuer}
                  onChange={(e) => setIssuer(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-text-muted">账号 (Account)</label>
                <input
                  type="text"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>

          {/* 验证码校验 */}
          <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-2.5">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              校验动态码（容忍 ±1 个时间窗口）
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={verifyInput}
                onChange={(e) => {
                  setVerifyInput(e.target.value)
                  setVerifyState(null)
                }}
                placeholder={`输入 ${digits} 位验证码...`}
                className="flex-1 px-3 py-2 rounded-lg bg-bg-raised border border-border-base font-mono text-sm text-text-primary focus:outline-none focus:border-accent"
              />
              <button onClick={() => void handleVerify()} className="btn-primary text-xs">
                <ShieldCheck className="w-4 h-4" />
                校验
              </button>
            </div>
            {verifyState && (
              <div
                className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${
                  verifyState.valid
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                }`}
              >
                {verifyState.valid ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    校验通过（窗口偏移：{verifyState.delta === 0 ? '当前周期' : `${verifyState.delta} 周期`}）
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 flex-shrink-0" />
                    验证码无效或已过期
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 右侧：二维码 & otpauth URI 导入 */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl bg-bg-surface border border-border-base p-5 flex flex-col items-center gap-3">
            <div className="text-xs font-medium text-text-muted uppercase tracking-wider self-start">
              Authenticator 扫码绑定
            </div>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="TOTP QR Code"
                className="w-48 h-48 rounded-lg bg-white p-2 border border-border-base"
              />
            ) : (
              <div className="w-48 h-48 rounded-lg bg-bg-raised border border-border-base flex items-center justify-center text-xs text-text-muted">
                请输入合法密钥
              </div>
            )}
            {otpAuthUri && (
              <div className="w-full flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>otpauth URI</span>
                  <button
                    onClick={() => void copy(otpAuthUri)}
                    className="text-text-secondary hover:text-accent flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    复制 URI
                  </button>
                </div>
                <code className="block w-full p-2.5 rounded-lg bg-bg-raised font-mono text-[11px] text-text-secondary break-all">
                  {otpAuthUri}
                </code>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-2">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              从 otpauth:// URI 导入配置
            </label>
            <textarea
              value={uriImport}
              onChange={(e) => {
                setUriImport(e.target.value)
                setUriError('')
              }}
              rows={2}
              spellCheck={false}
              placeholder="otpauth://totp/Example:alice@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example"
              className="w-full p-2.5 rounded-lg bg-bg-raised border border-border-base font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            />
            {uriError && <p className="text-xs text-rose-400">{uriError}</p>}
            <button onClick={handleImportUri} disabled={!uriImport.trim()} className="btn-ghost text-xs w-fit disabled:opacity-50">
              解析并填入配置
            </button>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
