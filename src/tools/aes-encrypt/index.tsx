import { useState, useCallback } from 'react'
import { Lock, Unlock, AlertTriangle } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { aesEncrypt, aesDecrypt } from '@core/crypto'
import { legacyEncrypt, legacyDecrypt, type LegacyCipherAlgorithm } from '@core/legacy-cipher'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Mode = 'encrypt' | 'decrypt'
type CipherAlgo = 'AES-GCM' | LegacyCipherAlgorithm

export default function AesEncrypt() {
  const [input, setInput] = useState('')
  const [password, setPassword] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('encrypt')
  const [algorithm, setAlgorithm] = useState<CipherAlgo>('AES-GCM')
  const [isProcessing, setIsProcessing] = useState(false)
  const addHistory = useAppStore((s) => s.addHistory)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const runTransform = useCallback(async () => {
    if (!input.trim() || !password) return
    addRecentTool(meta.id)
    setIsProcessing(true)

    const result =
      algorithm === 'AES-GCM'
        ? mode === 'encrypt'
          ? await aesEncrypt(input, password)
          : await aesDecrypt(input, password)
        : mode === 'encrypt'
          ? await legacyEncrypt(input, password, algorithm)
          : await legacyDecrypt(input, password, algorithm)

    if (result.ok) {
      setOutput(result.value)
      setError('')
      addHistory(meta.id, input)
    } else {
      setError(result.error)
      setOutput('')
    }
    setIsProcessing(false)
  }, [input, password, mode, algorithm, addHistory, addRecentTool])

  const reset = () => {
    setInput('')
    setPassword('')
    setOutput('')
    setError('')
    setAlgorithm('AES-GCM')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <button onClick={runTransform} disabled={isProcessing || !password} className="btn-primary">
          {mode === 'encrypt' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          {isProcessing ? '处理中...' : mode === 'encrypt' ? '加密' : '解密'}
        </button>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1">
          {(['encrypt', 'decrypt'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m)
                setOutput('')
                setError('')
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors
                ${mode === m ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'}`}
            >
              {m === 'encrypt' ? '加密' : '解密'}
            </button>
          ))}
        </div>

        <select
          value={algorithm}
          onChange={(e) => {
            setAlgorithm(e.target.value as CipherAlgo)
            setOutput('')
            setError('')
          }}
          className="px-3 py-1.5 rounded-lg bg-bg-surface border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
        >
          <option value="AES-GCM">AES-GCM（推荐，Web Crypto）</option>
          <option value="TripleDES">TripleDES（遗留兼容）</option>
          <option value="Rabbit">Rabbit（遗留兼容）</option>
          <option value="RC4">RC4（遗留兼容）</option>
        </select>

        <div className="flex items-center gap-2 ml-auto">
          <label className="text-xs text-text-muted">密码:</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="输入密码..."
            className="px-3 py-1.5 rounded-lg bg-bg-raised border border-border-base text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent w-48"
          />
        </div>
      </div>

      {algorithm !== 'AES-GCM' && (
        <div className="mb-3 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 flex items-center gap-2 text-xs text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>
            {algorithm} 属于历史遗留弱加密算法（CryptoJS 兼容格式），仅建议用于旧系统数据解密兼容；新数据请使用 AES-GCM。
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-18rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输入</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError('')
            }}
            placeholder={mode === 'encrypt' ? '输入要加密的文本...' : '输入 Base64 密文...'}
            spellCheck={false}
          />
          <div className="text-xs text-text-muted">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输出</label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4">
              <p className="text-xs text-rose-400/80">{error}</p>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="结果将在这里显示..."
              spellCheck={false}
            />
          )}
          {output && !error && <div className="text-xs text-text-muted">{output.length} 字符</div>}
        </div>
      </div>
    </ToolLayout>
  )
}
