import { useState, useRef } from 'react'
import { Upload, CheckCircle2, XCircle, AlertCircle, FileCheck, ShieldAlert } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { inspectPdfSignatures, type PdfSignatureReport } from '@core/pdf-signature'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function PdfSignatureChecker() {
  const [fileName, setFileName] = useState('')
  const [report, setReport] = useState<PdfSignatureReport | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const handleFile = async (file: File) => {
    addRecentTool(meta.id)
    setLoading(true)
    setError('')
    setFileName(file.name)
    try {
      const buf = await file.arrayBuffer()
      const res = await inspectPdfSignatures(new Uint8Array(buf))
      if (res.ok) {
        setReport(res.value)
      } else {
        setReport(null)
        setError(res.error)
      }
    } catch (e: unknown) {
      setReport(null)
      setError(e instanceof Error ? e.message : 'PDF 解析失败')
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setFileName('')
    setReport(null)
    setError('')
  }

  const outputValue = report ? JSON.stringify(report, null, 2) : ''

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col gap-5 max-w-4xl">
        {/* 上传区 */}
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const file = e.dataTransfer.files?.[0]
            if (file) void handleFile(file)
          }}
          className="rounded-2xl border-2 border-dashed border-border-base hover:border-accent/60 bg-bg-surface/60 p-8 text-center cursor-pointer transition-colors"
        >
          <Upload className="w-8 h-8 text-accent mx-auto mb-2" />
          <div className="text-sm font-medium text-text-primary">
            {loading ? '正在解析 PDF 签名...' : '点击选择或拖拽 PDF 文件到此处'}
          </div>
          <div className="text-xs text-text-muted mt-1">
            纯本地浏览器解析 ByteRange 与 PKCS#7/CMS X.509 证书，文件不会上传到任何服务器
          </div>
          {fileName && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-bg-raised text-xs font-mono text-text-primary">
              <FileCheck className="w-3.5 h-3.5 text-accent" />
              {fileName}
              {report && <span className="text-text-muted">({formatSize(report.fileSize)})</span>}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleFile(file)
              e.target.value = ''
            }}
          />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-2.5 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {report && report.signatures.length === 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-center gap-2.5 text-sm text-amber-400">
            <ShieldAlert className="w-5 h-5 flex-shrink-0" />
            未在该 PDF 文件中检测到数字签名（/ByteRange 签名字段）。
          </div>
        )}

        {report && report.signatures.length > 0 && (
          <div className="flex flex-col gap-4">
            <div className="text-xs text-text-muted">
              共检测到 <span className="text-text-primary font-semibold">{report.signatures.length}</span> 个数字签名
            </div>

            {report.signatures.map((sig) => (
              <div
                key={sig.index}
                className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-text-primary">签名 #{sig.index}</span>
                    <span className="px-2 py-0.5 rounded bg-bg-raised font-mono text-xs text-text-secondary">
                      {sig.subFilter}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {sig.digestVerified === true && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-emerald-500/15 text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {sig.digestAlgorithm} 摘要校验通过
                      </span>
                    )}
                    {sig.digestVerified === false && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-rose-500/15 text-rose-400">
                        <XCircle className="w-3.5 h-3.5" />
                        {sig.digestAlgorithm} 摘要不匹配（内容可能已被篡改）
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs ${
                        sig.coversWholeDocument
                          ? 'bg-sky-500/15 text-sky-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {sig.coversWholeDocument ? '覆盖完整文档' : '签名后存在增量修改'}
                    </span>
                  </div>
                </div>

                {/* 签名元数据 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {sig.name && (
                    <div className="p-2.5 rounded-lg bg-bg-raised/60">
                      <div className="text-text-muted">签署人 (Name)</div>
                      <div className="text-text-primary font-medium mt-0.5">{sig.name}</div>
                    </div>
                  )}
                  {sig.signingDate && (
                    <div className="p-2.5 rounded-lg bg-bg-raised/60">
                      <div className="text-text-muted">签署时间</div>
                      <div className="font-mono text-text-primary mt-0.5">{sig.signingDate}</div>
                    </div>
                  )}
                  {sig.reason && (
                    <div className="p-2.5 rounded-lg bg-bg-raised/60">
                      <div className="text-text-muted">签署原因 (Reason)</div>
                      <div className="text-text-primary mt-0.5">{sig.reason}</div>
                    </div>
                  )}
                  {sig.location && (
                    <div className="p-2.5 rounded-lg bg-bg-raised/60">
                      <div className="text-text-muted">签署地点 (Location)</div>
                      <div className="text-text-primary mt-0.5">{sig.location}</div>
                    </div>
                  )}
                  <div className="p-2.5 rounded-lg bg-bg-raised/60 sm:col-span-2">
                    <div className="text-text-muted">ByteRange / CMS 大小</div>
                    <div className="font-mono text-text-secondary mt-0.5">
                      [{sig.byteRange.join(', ')}] · {formatSize(sig.contentBytes)}
                    </div>
                  </div>
                </div>

                {/* 内嵌 X.509 证书 */}
                {sig.certificates.length > 0 && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-border-base">
                    <div className="text-xs font-medium text-text-muted">
                      内嵌 X.509 证书链（{sig.certificates.length} 张）
                    </div>
                    {sig.certificates.map((cert, i) => (
                      <div
                        key={cert.fingerprintSha256 || i}
                        className="rounded-lg bg-bg-raised/70 border border-border-base/70 p-3 flex flex-col gap-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono text-text-primary font-semibold break-all">
                            {cert.subject}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] ${
                              cert.isExpired
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            {cert.isExpired ? '证书已过期' : '证书在有效期内'}
                          </span>
                        </div>
                        <div className="text-text-secondary break-all">签发者：{cert.issuer}</div>
                        <div className="font-mono text-[11px] text-text-muted">
                          有效期：{cert.notBefore.slice(0, 10)} ~ {cert.notAfter.slice(0, 10)} · 序列号：{cert.serialNumber}
                        </div>
                        <div className="font-mono text-[11px] text-text-muted break-all">
                          SHA-256 指纹：{cert.fingerprintSha256}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
