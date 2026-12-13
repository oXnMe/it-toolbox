import { useState, useMemo } from 'react'
import { Search, Copy, Check } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

interface GitCommand {
  cmd: string
  desc: string
  category: string
}

const GIT_COMMANDS: GitCommand[] = [
  // 配置与初始化
  { category: '初始化与配置', cmd: 'git init', desc: '在当前目录初始化新的 Git 仓库' },
  { category: '初始化与配置', cmd: 'git clone --depth 1 <url>', desc: '浅克隆仓库（仅拉取最近 1 次提交）' },
  { category: '初始化与配置', cmd: 'git config --global user.name "<name>"', desc: '设置全局提交用户名' },
  { category: '初始化与配置', cmd: 'git config --global user.email "<email>"', desc: '设置全局提交邮箱' },
  { category: '初始化与配置', cmd: 'git config --list --show-origin', desc: '查看所有生效配置及来源文件' },

  // 日常提交
  { category: '日常提交', cmd: 'git status -sb', desc: '精简模式查看工作区与分支状态' },
  { category: '日常提交', cmd: 'git add -p', desc: '按代码块交互式暂存变更' },
  { category: '日常提交', cmd: 'git commit -m "<msg>"', desc: '提交已暂存的更改' },
  { category: '日常提交', cmd: 'git commit --amend --no-edit', desc: '将当前暂存变更合并到上一次提交（不改说明）' },
  { category: '日常提交', cmd: 'git diff --staged', desc: '查看已暂存（待提交）的具体差异' },

  // 分支管理
  { category: '分支管理', cmd: 'git switch -c <branch>', desc: '创建并切换到新分支（推荐替代 checkout -b）' },
  { category: '分支管理', cmd: 'git switch -', desc: '快速切回上一个分支' },
  { category: '分支管理', cmd: 'git branch -vv', desc: '列出本地分支及其关联的远程跟踪分支' },
  { category: '分支管理', cmd: 'git branch -d <branch>', desc: '安全删除已合并的本地分支（-D 强制删除）' },
  { category: '分支管理', cmd: 'git push origin --delete <branch>', desc: '删除远程分支' },

  // 合并与变基
  { category: '合并与变基', cmd: 'git merge --no-ff <branch>', desc: '合并分支并保留完整合并节点' },
  { category: '合并与变基', cmd: 'git rebase main', desc: '将当前分支变基到 main 最新提交之上' },
  { category: '合并与变基', cmd: 'git rebase -i HEAD~3', desc: '交互式整理最近 3 次提交（squash/reword/drop）' },
  { category: '合并与变基', cmd: 'git cherry-pick <commit>', desc: '将指定提交单独摘取应用到当前分支' },
  { category: '合并与变基', cmd: 'git rebase --abort', desc: '中止冲突中的变基并恢复原状' },

  // 撤销与回滚
  { category: '撤销与回滚', cmd: 'git restore <file>', desc: '丢弃工作区中指定文件的未暂存修改' },
  { category: '撤销与回滚', cmd: 'git restore --staged <file>', desc: '将文件移出暂存区（保留工作区修改）' },
  { category: '撤销与回滚', cmd: 'git reset --soft HEAD~1', desc: '撤销最近 1 次提交，改动保留在暂存区' },
  { category: '撤销与回滚', cmd: 'git revert <commit>', desc: '生成新提交反向抵消历史提交（安全，适合已推送分支）' },
  { category: '撤销与回滚', cmd: 'git reflog', desc: '查看 HEAD 移动历史，找回误删的提交或分支' },

  // 暂存 Stash
  { category: '暂存 Stash', cmd: 'git stash push -u -m "<note>"', desc: '暂存当前修改（含未跟踪新文件）并加备注' },
  { category: '暂存 Stash', cmd: 'git stash list', desc: '查看所有暂存记录' },
  { category: '暂存 Stash', cmd: 'git stash pop', desc: '恢复最近一次暂存并从列表删除' },
  { category: '暂存 Stash', cmd: 'git stash apply stash@{0}', desc: '恢复指定暂存但保留记录' },

  // 日志与排查
  { category: '日志与排查', cmd: 'git log --oneline --graph --decorate -n 20', desc: '图形化单行查看最近 20 条提交历史' },
  { category: '日志与排查', cmd: 'git log -S "<keyword>" --oneline', desc: '搜索引入或删除某段代码的历史提交' },
  { category: '日志与排查', cmd: 'git blame -L 10,30 <file>', desc: '查看文件第 10-30 行每行最后修改人与提交' },
  { category: '日志与排查', cmd: 'git bisect start', desc: '二分定位引入 Bug 的提交' },

  // 远程与标签
  { category: '远程与标签', cmd: 'git fetch --prune', desc: '拉取远程更新并清理本地失效的远程跟踪分支' },
  { category: '远程与标签', cmd: 'git push --force-with-lease', desc: '带安全检查的强推（避免覆盖他人新提交）' },
  { category: '远程与标签', cmd: 'git tag -a v1.0.0 -m "Release v1.0.0"', desc: '创建带附注的版本标签' },
  { category: '远程与标签', cmd: 'git push origin --tags', desc: '推送全部本地标签到远程' },
]

const CATEGORIES = [...new Set(GIT_COMMANDS.map((c) => c.category))]

export default function GitCheatsheet() {
  const [query, setQuery] = useState('')
  const [selectedCat, setSelectedCat] = useState<string>('全部')
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy } = useClipboard()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return GIT_COMMANDS.filter((item) => {
      if (selectedCat !== '全部' && item.category !== selectedCat) return false
      if (!q) return true
      return (
        item.cmd.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      )
    })
  }, [query, selectedCat])

  const handleCopy = async (cmd: string) => {
    addRecentTool(meta.id)
    await copy(cmd)
    setCopiedCmd(cmd)
    setTimeout(() => setCopiedCmd((prev) => (prev === cmd ? null : prev)), 1500)
  }

  const reset = () => {
    setQuery('')
    setSelectedCat('全部')
  }

  return (
    <ToolLayout meta={meta} onReset={reset}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索 Git 命令或用途（如 rebase / 回滚 / stash）..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-bg-surface border border-border-base text-sm text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
          <span className="text-xs text-text-muted">共 {filtered.length} 条命令</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {['全部', ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                selectedCat === cat
                  ? 'bg-accent text-bg-base'
                  : 'bg-bg-surface border border-border-base text-text-secondary hover:text-text-primary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((item) => (
            <div
              key={item.cmd}
              className="rounded-xl bg-bg-surface border border-border-base p-3.5 flex flex-col gap-2 hover:border-accent/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <code className="font-mono text-xs text-accent break-all bg-bg-raised/70 px-2.5 py-1.5 rounded-lg flex-1">
                  {item.cmd}
                </code>
                <button
                  onClick={() => void handleCopy(item.cmd)}
                  className="p-1.5 rounded-lg hover:bg-bg-raised text-text-muted hover:text-accent transition-colors flex-shrink-0"
                  title="复制命令"
                >
                  {copiedCmd === item.cmd ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-text-secondary">{item.desc}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-raised text-text-muted flex-shrink-0">
                  {item.category}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ToolLayout>
  )
}
