import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Copy, Check, AlertCircle, ShieldAlert } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  BIP39_LANGUAGES,
  bip39EntropyToMnemonic,
  bip39MnemonicToEntropy,
  bip39MnemonicToSeedHex,
  generateBip39Entropy,
  type Bip39Language,
  type Bip39Strength,
} from '@core/bip39'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const STRENGTH_OPTIONS: Array<{ bits: Bip39Strength; label: string }> = [
  { bits: 128, label: '12 词 (128-bit)' },
  { bits: 160, label: '15 词 (160-bit)' },
  { bits: 192, label: '18 词 (192-bit)' },
  { bits: 224, label: '21 词 (224-bit)' },
  { bits: 256, label: '24 词 (256-bit)' },
]

export default function Bip39Generator() {
  const [language, setLanguage] = useState<Bip39Language>('english')
  const [strength, setStrength] = useState<Bip39Strength>(128)
  const [entropy, setEntropy] = useState(() => generateBip39Entropy(128))
  const [mnemonic, setMnemonic] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [seedHex, setSeedHex] = useState('')
  const [error, setError] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  useEffect(() => {
    let active = true
    bip39EntropyToMnemonic(entropy, language).then((res) => {
      if (!active) return
      if (res.ok) {
        setMnemonic(res.value)
        setError('')
      } else {
        setError(res.error)
      }
    })
    return () => {
      active = false
    }
  }, [entropy, language])

  useEffect(() => {
    if (!mnemonic.trim() || error) {
      setSeedHex('')
      return
    }
    let active = true
    bip39MnemonicToSeedHex(mnemonic, passphrase).then((res) => {
      if (!active) return
      if (res.ok) setSeedHex(res.value)
    })
    return () => {
      active = false
    }
  }, [mnemonic, passphrase, error])

  const regenerate = useCallback(
    (nextStrength: Bip39Strength = strength) => {
      addRecentTool(meta.id)
      setStrength(nextStrength)
      setEntropy(generateBip39Entropy(nextStrength))
    },
    [strength, addRecentTool],
  )

  const handleMnemonicEdit = async (value: string) => {
    addRecentTool(meta.id)
    setMnemonic(value)
    const res = await bip39MnemonicToEntropy(value, language)
    if (res.ok) {
      setEntropy(res.value)
      setError('')
    } else {
      setError(res.error)
    }
  }

  const copyField = async (key: string, val: string) => {
    await copy(val)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
  }

  const reset = () => {
    setLanguage('english')
    setStrength(128)
    setPassphrase('')
    setError('')
    setEntropy(generateBip39Entropy(128))
  }

  const words = mnemonic ? mnemonic.split(' ') : []

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={mnemonic}>
      <div className="flex flex-col gap-4 max-w-4xl">
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2 text-xs text-amber-400">
          <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            所有熵值与助记词均在浏览器本地使用 Web Crypto 随机生成，不会发送到任何服务器。大额资产建议使用离线硬件钱包。
          </span>
        </div>

        {/* 参数控制栏 */}
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-text-muted">词表语言（非英语按需懒加载）</label>
            <select
              value={language}
              onChange={(e) => {
                addRecentTool(meta.id)
                setLanguage(e.target.value as Bip39Language)
              }}
              className="px-3 py-2 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            >
              {BIP39_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-text-muted">助记词长度</label>
            <select
              value={strength}
              onChange={(e) => regenerate(Number(e.target.value) as Bip39Strength)}
              className="px-3 py-2 rounded-lg bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            >
              {STRENGTH_OPTIONS.map((opt) => (
                <option key={opt.bits} value={opt.bits}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button onClick={() => regenerate()} className="btn-primary">
            <RefreshCw className="w-4 h-4" />
            重新随机生成
          </button>
        </div>

        {/* 熵值输入 */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              十六进制熵 (Entropy Hex)
            </label>
            <button
              onClick={() => void copyField('entropy', entropy)}
              className="text-xs text-text-secondary hover:text-accent flex items-center gap-1"
            >
              {copiedKey === 'entropy' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              复制熵值
            </button>
          </div>
          <input
            type="text"
            value={entropy}
            onChange={(e) => {
              addRecentTool(meta.id)
              setEntropy(e.target.value)
            }}
            spellCheck={false}
            className="tool-input font-mono text-sm"
          />
        </div>

        {/* 助记词输入与网格展示 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              BIP39 助记词（支持直接粘贴反推熵值）
            </label>
            <button
              onClick={() => void copyField('mnemonic', mnemonic)}
              disabled={!mnemonic}
              className="text-xs text-text-secondary hover:text-accent flex items-center gap-1 disabled:opacity-50"
            >
              {copiedKey === 'mnemonic' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
              复制助记词
            </button>
          </div>
          <textarea
            rows={3}
            value={mnemonic}
            onChange={(e) => void handleMnemonicEdit(e.target.value)}
            spellCheck={false}
            className="tool-input font-mono text-sm leading-relaxed"
          />

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {!error && words.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {words.map((word, idx) => (
                <div
                  key={`${idx}-${word}`}
                  className="px-2.5 py-1.5 rounded-lg bg-bg-surface border border-border-base flex items-center gap-1.5 text-xs"
                >
                  <span className="text-text-muted font-mono w-5">{idx + 1}.</span>
                  <span className="font-mono font-medium text-text-primary">{word}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 可选 Passphrase 与 512-bit Seed */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-text-muted">可选额外口令 (BIP39 Passphrase，默认留空)</label>
            <input
              type="text"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="留空或输入额外保护口令..."
              className="px-3 py-2 rounded-lg bg-bg-raised border border-border-base font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            />
          </div>

          {seedHex && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted">BIP39 派生种子 (PBKDF2-HMAC-SHA512, 512-bit Hex)</span>
                <button
                  onClick={() => void copyField('seed', seedHex)}
                  className="text-xs text-text-secondary hover:text-accent flex items-center gap-1"
                >
                  {copiedKey === 'seed' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                  复制种子
                </button>
              </div>
              <code className="block p-3 rounded-lg bg-bg-raised font-mono text-xs text-accent break-all">
                {seedHex}
              </code>
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
