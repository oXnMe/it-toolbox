import { useState, useMemo } from 'react'
import { Copy, Check, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { encodeBasicAuth, decodeBasicAuth } from '@core/basic-auth'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

type Mode = 'encode' | 'decode'

export default function BasicAuthTool() {
  const [mode, setMode] = useState<Mode>('encode')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [headerInput, setHeaderInput] = useState('')
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  const encoded = useMemo(() => {
    if (!username && !password) return null
    return encodeBasicAuth(username, password)
  }, [username, password])

  const decoded = useMemo(() => {
    if (!headerInput.trim()) return null
    return decodeBasicAuth(headerInput)
  }, [headerInput])

  const copyItem = async (key: string, val: string) => {
    await copy(val)
    setCopiedField(key)
    setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1500)
  }

  const outputValue =
    mode === 'encode'
      ? encoded?.ok
        ? encoded.value.header
        : ''
      : decoded?.ok
        ? `${decoded.value.username}:${decoded.value.password}`
        : ''

  const reset = () => {
    setUsername('')
    setPassword('')
    setHeaderInput('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputValue}>
      <div className="flex flex-col gap-4 max-w-3xl">
        {/* 模式切换 */}
        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 w-fit">
          {(
            [
              { id: 'encode', label: '生成 Basic Auth 头' },
              { id: 'decode', label: '解析 Authorization 头' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                mode === tab.id ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'encode' ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-muted uppercase tracking-wider">用户名 (Username)</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    if (!username && e.target.value) addRecentTool(meta.id)
                    setUsername(e.target.value)
                  }}
                  placeholder="admin"
                  spellCheck={false}
                  className="px-3.5 py-2.5 rounded-xl bg-bg-surface border border-border-base font-mono text-sm text-text-primary focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-text-muted uppercase tracking-wider">密码 (Password)</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      if (!password && e.target.value) addRecentTool(meta.id)
                      setPassword(e.target.value)
                    }}
                    placeholder="secret123"
                    spellCheck={false}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-bg-surface border border-border-base font-mono text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                    title={showPassword ? '隐藏密码' : '显示密码'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {encoded && !encoded.ok && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {encoded.error}
              </div>
            )}

            {encoded && encoded.ok && (
              <div className="flex flex-col gap-3">
                {(
                  [
                    { key: 'header', label: 'HTTP 请求头', val: encoded.value.header },
                    { key: 'token', label: 'Base64 Token', val: encoded.value.token },
                    { key: 'curl', label: 'cURL 参数', val: encoded.value.curlHeader },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl bg-bg-surface border border-border-base p-3.5 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-text-muted">{item.label}</span>
                      <button
                        onClick={() => void copyItem(item.key, item.val)}
                        className="text-xs text-text-secondary hover:text-accent flex items-center gap-1 transition-colors"
                      >
                        {copiedField === item.key ? (
                          <Check className="w-3.5 h-3.5 text-accent" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedField === item.key ? '已复制' : '复制'}
                      </button>
                    </div>
                    <code className="font-mono text-xs text-text-primary break-all bg-bg-raised/60 px-3 py-2 rounded-lg">
                      {item.val}
                    </code>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
                粘贴 Authorization 头或 Base64 Token
              </label>
              <textarea
                value={headerInput}
                onChange={(e) => {
                  if (!headerInput && e.target.value.trim()) addRecentTool(meta.id)
                  setHeaderInput(e.target.value)
                }}
                rows={3}
                spellCheck={false}
                placeholder="Authorization: Basic YWRtaW46c2VjcmV0MTIz"
                className="w-full p-3 rounded-xl bg-bg-surface border border-border-base font-mono text-sm text-text-primary resize-y focus:outline-none focus:border-accent"
              />
            </div>

            {decoded && !decoded.ok && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {decoded.error}
              </div>
            )}

            {decoded && decoded.ok && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-bg-surface border border-border-base p-3.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-text-muted">用户名 (Username)</span>
                    <button
                      onClick={() => void copyItem('dec-user', decoded.value.username)}
                      className="text-xs text-text-secondary hover:text-accent flex items-center gap-1"
                    >
                      {copiedField === 'dec-user' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                      复制
                    </button>
                  </div>
                  <code className="font-mono text-sm text-text-primary break-all">{decoded.value.username}</code>
                </div>
                <div className="rounded-xl bg-bg-surface border border-border-base p-3.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-text-muted">密码 (Password)</span>
                    <button
                      onClick={() => void copyItem('dec-pass', decoded.value.password)}
                      className="text-xs text-text-secondary hover:text-accent flex items-center gap-1"
                    >
                      {copiedField === 'dec-pass' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                      复制
                    </button>
                  </div>
                  <code className="font-mono text-sm text-text-primary break-all">{decoded.value.password}</code>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
