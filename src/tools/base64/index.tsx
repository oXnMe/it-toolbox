import { useState, useCallback, useRef, useEffect } from 'react'
import { ArrowRightLeft, Upload, Download, AlertCircle, FileDown } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  encodeBase64,
  decodeBase64,
  encodeBase64Url,
  decodeBase64Url,
  fileToBase64,
  base64ToBinary,
  type DecodedBase64File,
} from '@core/encoding'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Mode = 'encode' | 'decode'
type Variant = 'standard' | 'url'

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export default function Base64Tool() {
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('encode')
  const [variant, setVariant] = useState<Variant>('standard')
  const [includeDataUri, setIncludeDataUri] = useState(false)
  const [decodedFile, setDecodedFile] = useState<DecodedBase64File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [downloadName, setDownloadName] = useState('decoded')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const addHistory = useAppStore((s) => s.addHistory)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    if (!decodedFile || !decodedFile.isImage) {
      setPreviewUrl(null)
      return
    }
    const blob = new Blob([decodedFile.bytes as BlobPart], { type: decodedFile.mime })
    const url = URL.createObjectURL(blob)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [decodedFile])

  const runTransform = useCallback(() => {
    if (!input.trim()) return
    addRecentTool(meta.id)

    if (mode === 'decode') {
      const binRes = base64ToBinary(input)
      setDecodedFile(binRes.ok ? binRes.value : null)
    } else {
      setDecodedFile(null)
    }

    const cleanInput =
      mode === 'decode'
        ? input.trim().replace(/^data:[^;,]+(?:;charset=[^;,]+)?;base64,/i, '')
        : input

    const result =
      mode === 'encode'
        ? variant === 'url'
          ? encodeBase64Url(cleanInput)
          : encodeBase64(cleanInput)
        : variant === 'url'
          ? decodeBase64Url(cleanInput)
          : decodeBase64(cleanInput)

    if (result.ok) {
      setOutput(result.value)
      setError('')
      addHistory(meta.id, input)
    } else {
      setError(result.error)
      setOutput('')
    }
  }, [input, mode, variant, addHistory, addRecentTool])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const result = await fileToBase64(file)
    if (result.ok) {
      const prefix = includeDataUri ? `data:${file.type || 'application/octet-stream'};base64,` : ''
      setOutput(`${prefix}${result.value}`)
      setInput(`[文件: ${file.name} (${formatBytes(file.size)})]`)
      setError('')
      setDecodedFile(null)
      addRecentTool(meta.id)
    } else {
      setError(result.error)
    }
    e.target.value = ''
  }

  const handleDecodeToFile = () => {
    if (!input.trim()) return
    addRecentTool(meta.id)
    const res = base64ToBinary(input)
    if (!res.ok) {
      setError(res.error)
      setDecodedFile(null)
      return
    }
    setError('')
    setDecodedFile(res.value)
  }

  const downloadDecodedFile = () => {
    if (!decodedFile) return
    const blob = new Blob([decodedFile.bytes as BlobPart], { type: decodedFile.mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const baseName = downloadName.trim() || 'decoded'
    a.download = baseName.includes('.') ? baseName : `${baseName}.${decodedFile.extension}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setInput('')
    setOutput('')
    setError('')
    setDecodedFile(null)
    setDownloadName('decoded')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button onClick={runTransform} className="btn-primary">
          <ArrowRightLeft className="w-4 h-4" />
          {mode === 'encode' ? '编码' : '解码'}
        </button>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1">
          {(['encode', 'decode'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m)
                setOutput('')
                setError('')
                setDecodedFile(null)
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors
                ${mode === m ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'}`}
            >
              {m === 'encode' ? '编码' : '解码'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1">
          {(['standard', 'url'] as Variant[]).map((v) => (
            <button
              key={v}
              onClick={() => {
                setVariant(v)
                setOutput('')
                setError('')
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors
                ${variant === v ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'}`}
            >
              {v === 'standard' ? '标准' : 'URL安全'}
            </button>
          ))}
        </div>

        {mode === 'encode' ? (
          <>
            <button onClick={() => fileInputRef.current?.click()} className="btn-ghost">
              <Upload className="w-4 h-4" />
              文件转 Base64
            </button>
            <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={includeDataUri}
                onChange={(e) => setIncludeDataUri(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-accent"
              />
              附带 Data URI 前缀
            </label>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileUpload}
            />
          </>
        ) : (
          <button
            onClick={handleDecodeToFile}
            disabled={!input.trim()}
            className="btn-ghost disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            识别为文件并预览/下载
          </button>
        )}
      </div>

      {/* Base64 还原文件面板 */}
      {mode === 'decode' && decodedFile && (
        <div className="mb-4 rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Base64 预览"
              className="w-20 h-20 object-contain rounded-lg bg-bg-raised border border-border-base p-1 flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div className="text-sm font-medium text-text-primary">
              已解析二进制文件 · {formatBytes(decodedFile.bytes.length)}
            </div>
            <div className="text-xs text-text-muted font-mono">
              MIME: {decodedFile.mime} · 建议扩展名: .{decodedFile.extension}
            </div>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <input
                type="text"
                value={downloadName}
                onChange={(e) => setDownloadName(e.target.value)}
                placeholder="文件名"
                className="px-2.5 py-1 rounded-lg bg-bg-raised border border-border-base text-xs text-text-primary w-44 focus:outline-none focus:border-accent"
              />
              <button onClick={downloadDecodedFile} className="btn-primary py-1.5 px-3 text-xs">
                <Download className="w-3.5 h-3.5" />
                下载文件 (.{decodedFile.extension})
              </button>
            </div>
          </div>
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
            placeholder={
              mode === 'encode'
                ? '输入要编码的文本，或点击上方「文件转 Base64」...'
                : '输入 Base64 字符串或 data:image/png;base64,... Data URI...'
            }
            spellCheck={false}
          />
          <div className="text-xs text-text-muted">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输出</label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">错误</p>
                <p className="text-xs text-rose-400/80">{error}</p>
              </div>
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
