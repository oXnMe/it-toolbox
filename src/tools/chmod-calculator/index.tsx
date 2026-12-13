import { useState, useMemo } from 'react'
import { Copy, Check, Terminal } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  formatChmod,
  parseChmodOctal,
  parseChmodSymbolic,
  type ChmodState,
  type RolePerm,
} from '@core/chmod'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const INITIAL_STATE: ChmodState = {
  owner: { read: true, write: true, execute: true },
  group: { read: true, write: false, execute: true },
  others: { read: true, write: false, execute: true },
  suid: false,
  sgid: false,
  sticky: false,
}

const PRESETS: Array<{ octal: string; label: string; desc: string }> = [
  { octal: '644', label: '644', desc: '普通文件（推荐）' },
  { octal: '755', label: '755', desc: '目录 / 可执行脚本' },
  { octal: '600', label: '600', desc: '私钥 / 敏感配置' },
  { octal: '700', label: '700', desc: '私有目录 (~/.ssh)' },
  { octal: '400', label: '400', desc: '只读私钥 (AWS .pem)' },
  { octal: '775', label: '775', desc: '团队共享目录' },
  { octal: '1777', label: '1777', desc: '公共临时目录 (/tmp)' },
  { octal: '4755', label: '4755', desc: 'SUID 可执行文件' },
]

const ROLES: Array<{ key: 'owner' | 'group' | 'others'; label: string; sub: string }> = [
  { key: 'owner', label: '所有者 (Owner / u)', sub: '文件拥有者' },
  { key: 'group', label: '用户组 (Group / g)', sub: '同组用户' },
  { key: 'others', label: '其他用户 (Others / o)', sub: '其他系统用户' },
]

const PERMS: Array<{ key: keyof RolePerm; label: string; bit: string; weight: number }> = [
  { key: 'read', label: '读取 (Read)', bit: 'r', weight: 4 },
  { key: 'write', label: '写入 (Write)', bit: 'w', weight: 2 },
  { key: 'execute', label: '执行 (Execute)', bit: 'x', weight: 1 },
]

export default function ChmodCalculator() {
  const [state, setState] = useState<ChmodState>(INITIAL_STATE)
  const [octalInput, setOctalInput] = useState('755')
  const [symbolicInput, setSymbolicInput] = useState('rwxr-xr-x')
  const [targetPath, setTargetPath] = useState('script.sh')
  const [recursive, setRecursive] = useState(false)
  const [inputError, setInputError] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const summary = useMemo(
    () => formatChmod(state, targetPath, recursive),
    [state, targetPath, recursive],
  )

  const syncFromState = (next: ChmodState) => {
    addRecentTool(meta.id)
    setState(next)
    const fmt = formatChmod(next, targetPath, recursive)
    setOctalInput(next.suid || next.sgid || next.sticky ? fmt.octal4 : fmt.octal3)
    setSymbolicInput(fmt.symbolic)
    setInputError('')
  }

  const toggleRolePerm = (role: 'owner' | 'group' | 'others', perm: keyof RolePerm) => {
    syncFromState({
      ...state,
      [role]: { ...state[role], [perm]: !state[role][perm] },
    })
  }

  const handleOctalChange = (val: string) => {
    setOctalInput(val)
    const parsed = parseChmodOctal(val)
    if (parsed.ok) {
      addRecentTool(meta.id)
      setState(parsed.value)
      setSymbolicInput(formatChmod(parsed.value).symbolic)
      setInputError('')
    } else if (val.trim()) {
      setInputError(parsed.error)
    } else {
      setInputError('')
    }
  }

  const handleSymbolicChange = (val: string) => {
    setSymbolicInput(val)
    const parsed = parseChmodSymbolic(val)
    if (parsed.ok) {
      addRecentTool(meta.id)
      setState(parsed.value)
      const fmt = formatChmod(parsed.value)
      setOctalInput(parsed.value.suid || parsed.value.sgid || parsed.value.sticky ? fmt.octal4 : fmt.octal3)
      setInputError('')
    } else if (val.trim()) {
      setInputError(parsed.error)
    } else {
      setInputError('')
    }
  }

  const applyPreset = (octal: string) => {
    const parsed = parseChmodOctal(octal)
    if (parsed.ok) syncFromState(parsed.value)
  }

  const reset = () => {
    setState(INITIAL_STATE)
    setOctalInput('755')
    setSymbolicInput('rwxr-xr-x')
    setTargetPath('script.sh')
    setRecursive(false)
    setInputError('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={summary.command}>
      <div className="flex flex-col gap-5">
        {/* 常用权限预设 */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted">常用预设:</span>
          {PRESETS.map((p) => (
            <button
              key={p.octal}
              onClick={() => applyPreset(p.octal)}
              className="px-2.5 py-1 rounded-lg text-xs bg-bg-surface border border-border-base text-text-secondary hover:text-accent hover:border-accent/50 transition-colors"
              title={p.desc}
            >
              <span className="font-mono font-semibold text-text-primary mr-1">{p.label}</span>
              <span className="text-text-muted">{p.desc}</span>
            </button>
          ))}
        </div>

        {/* 3x3 权限勾选矩阵 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ROLES.map((role) => (
            <div
              key={role.key}
              className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3"
            >
              <div>
                <div className="text-sm font-semibold text-text-primary">{role.label}</div>
                <div className="text-xs text-text-muted">{role.sub}</div>
              </div>
              <div className="flex flex-col gap-2">
                {PERMS.map((perm) => (
                  <label
                    key={perm.key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-raised/60 hover:bg-bg-raised border border-border-base/60 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={state[role.key][perm.key]}
                        onChange={() => toggleRolePerm(role.key, perm.key)}
                        className="w-4 h-4 rounded accent-accent"
                      />
                      <span className="text-sm text-text-primary">{perm.label}</span>
                    </div>
                    <span className="font-mono text-xs text-accent">
                      {perm.bit} ({perm.weight})
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* 特殊权限位 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4">
          <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-3">
            特殊权限位（可选，4 位八进制首位）
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-raised/50 border border-border-base/60 cursor-pointer">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={state.suid}
                  onChange={() => syncFromState({ ...state, suid: !state.suid })}
                  className="w-4 h-4 rounded accent-accent"
                />
                <div>
                  <div className="text-xs font-medium text-text-primary">SetUID (SUID)</div>
                  <div className="text-[11px] text-text-muted">以所有者身份运行</div>
                </div>
              </div>
              <span className="font-mono text-xs text-accent">4000</span>
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-raised/50 border border-border-base/60 cursor-pointer">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={state.sgid}
                  onChange={() => syncFromState({ ...state, sgid: !state.sgid })}
                  className="w-4 h-4 rounded accent-accent"
                />
                <div>
                  <div className="text-xs font-medium text-text-primary">SetGID (SGID)</div>
                  <div className="text-[11px] text-text-muted">继承目录所属组</div>
                </div>
              </div>
              <span className="font-mono text-xs text-accent">2000</span>
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-raised/50 border border-border-base/60 cursor-pointer">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={state.sticky}
                  onChange={() => syncFromState({ ...state, sticky: !state.sticky })}
                  className="w-4 h-4 rounded accent-accent"
                />
                <div>
                  <div className="text-xs font-medium text-text-primary">Sticky Bit</div>
                  <div className="text-[11px] text-text-muted">仅文件所有者可删除</div>
                </div>
              </div>
              <span className="font-mono text-xs text-accent">1000</span>
            </label>
          </div>
        </div>

        {/* 八进制 & 符号双向输入 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              八进制权限（Octal）
            </label>
            <input
              type="text"
              value={octalInput}
              onChange={(e) => handleOctalChange(e.target.value)}
              placeholder="如 755 或 4755"
              className="px-4 py-3 rounded-xl bg-bg-surface border border-border-base font-mono text-2xl font-bold text-accent text-center focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              符号权限（Symbolic）
            </label>
            <input
              type="text"
              value={symbolicInput}
              onChange={(e) => handleSymbolicChange(e.target.value)}
              placeholder="如 rwxr-xr-x"
              className="px-4 py-3 rounded-xl bg-bg-surface border border-border-base font-mono text-2xl font-bold text-text-primary text-center focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {inputError && <p className="text-xs text-rose-400">{inputError}</p>}

        {/* 命令生成区 */}
        <div className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-medium text-text-muted uppercase tracking-wider">
              <Terminal className="w-4 h-4 text-accent" />
              生成命令
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <input
                type="text"
                value={targetPath}
                onChange={(e) => setTargetPath(e.target.value)}
                placeholder="目标路径"
                className="px-2.5 py-1 rounded-lg bg-bg-raised border border-border-base font-mono text-xs text-text-primary w-48 focus:outline-none focus:border-accent"
              />
              <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={recursive}
                  onChange={(e) => setRecursive(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                递归 (-R)
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-bg-raised border border-border-base">
            <code className="font-mono text-sm text-text-primary break-all">{summary.command}</code>
            <button onClick={() => void copy(summary.command)} className="btn-primary py-1.5 px-3 text-xs flex-shrink-0">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制' : '复制'}
            </button>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
