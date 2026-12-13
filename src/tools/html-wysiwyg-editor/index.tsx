import { useState, useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Copy,
  Check,
  Minus,
} from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

const INITIAL_HTML = `<h2>欢迎使用 HTML 富文本编辑器</h2><p>直接在此编辑内容，下方将实时生成干净的 <strong>HTML</strong> 源码。支持标题、<em>斜体</em>、<code>行内代码</code>、列表与引用块。</p><ul><li>支持常见 Markdown 快捷键（如 <code># </code>、<code>- </code>、<code>&gt; </code>）</li><li>自动输出语义化 HTML 标签</li></ul>`

/** 轻量缩进 HTML 源码（零额外 Prettier 插件依赖） */
function prettifyHtml(html: string): string {
  const tokens = html
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const voidTags = new Set(['br', 'hr', 'img', 'input', 'meta', 'link'])
  const inlineTags = new Set(['strong', 'em', 's', 'code', 'a', 'span', 'b', 'i', 'u'])
  let depth = 0
  const lines: string[] = []

  for (const token of tokens) {
    const isClose = /^<\/([a-z0-9]+)/i.exec(token)
    const isOpen = /^<([a-z0-9]+)[^>]*?(\/?)>$/i.exec(token)

    if (isClose && !inlineTags.has(isClose[1].toLowerCase())) {
      depth = Math.max(0, depth - 1)
    }

    lines.push(`${'  '.repeat(depth)}${token}`)

    if (
      isOpen &&
      !isClose &&
      !isOpen[2] &&
      !voidTags.has(isOpen[1].toLowerCase()) &&
      !inlineTags.has(isOpen[1].toLowerCase()) &&
      !token.includes(`</${isOpen[1]}>`)
    ) {
      depth++
    }
  }
  return lines.join('\n')
}

export default function HtmlWysiwygEditor() {
  const [html, setHtml] = useState(INITIAL_HTML)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  const editor = useEditor({
    extensions: [StarterKit],
    content: INITIAL_HTML,
    editorProps: {
      attributes: {
        class:
          'min-h-[240px] p-4 focus:outline-none text-sm text-text-primary leading-relaxed [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:my-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:my-2 [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:text-text-secondary [&_code]:bg-bg-raised [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-xs [&_pre]:bg-bg-raised [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:my-2 [&_hr]:border-border-base [&_hr]:my-3',
      },
    },
    onUpdate: ({ editor: ed }) => {
      addRecentTool(meta.id)
      setHtml(ed.getHTML())
    },
  })

  useEffect(() => {
    return () => {
      editor?.destroy()
    }
  }, [editor])

  const formattedHtml = prettifyHtml(html)

  const reset = () => {
    editor?.commands.setContent(INITIAL_HTML)
    setHtml(INITIAL_HTML)
  }

  const toolbarButtons = editor
    ? [
        { label: '粗体', icon: Bold, active: editor.isActive('bold'), onClick: () => editor.chain().focus().toggleBold().run() },
        { label: '斜体', icon: Italic, active: editor.isActive('italic'), onClick: () => editor.chain().focus().toggleItalic().run() },
        { label: '删除线', icon: Strikethrough, active: editor.isActive('strike'), onClick: () => editor.chain().focus().toggleStrike().run() },
        { label: '行内代码', icon: Code, active: editor.isActive('code'), onClick: () => editor.chain().focus().toggleCode().run() },
        { label: '标题 1', icon: Heading1, active: editor.isActive('heading', { level: 1 }), onClick: () => editor.chain().focus().toggleHeading({ level: 1 }).run() },
        { label: '标题 2', icon: Heading2, active: editor.isActive('heading', { level: 2 }), onClick: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
        { label: '无序列表', icon: List, active: editor.isActive('bulletList'), onClick: () => editor.chain().focus().toggleBulletList().run() },
        { label: '有序列表', icon: ListOrdered, active: editor.isActive('orderedList'), onClick: () => editor.chain().focus().toggleOrderedList().run() },
        { label: '引用块', icon: Quote, active: editor.isActive('blockquote'), onClick: () => editor.chain().focus().toggleBlockquote().run() },
        { label: '分割线', icon: Minus, active: false, onClick: () => editor.chain().focus().setHorizontalRule().run() },
        { label: '撤销', icon: Undo2, active: false, onClick: () => editor.chain().focus().undo().run() },
        { label: '重做', icon: Redo2, active: false, onClick: () => editor.chain().focus().redo().run() },
      ]
    : []

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={formattedHtml}>
      <div className="flex flex-col gap-4">
        {/* 编辑器卡片 */}
        <div className="rounded-xl bg-bg-surface border border-border-base overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-border-base bg-bg-raised/60 flex-wrap">
            {toolbarButtons.map((btn) => {
              const Icon = btn.icon
              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.onClick}
                  title={btn.label}
                  className={`p-1.5 rounded-md transition-colors ${
                    btn.active
                      ? 'bg-accent text-bg-base'
                      : 'text-text-secondary hover:bg-bg-raised hover:text-text-primary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              )
            })}
          </div>
          <EditorContent editor={editor} />
        </div>

        {/* HTML 源码输出 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
              实时 HTML 源码输出
            </label>
            <button onClick={() => void copy(formattedHtml)} className="btn-primary py-1.5 px-3 text-xs">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制 HTML' : '复制 HTML'}
            </button>
          </div>
          <textarea
            value={formattedHtml}
            readOnly
            rows={10}
            spellCheck={false}
            className="tool-input font-mono text-xs leading-relaxed"
          />
        </div>
      </div>
    </ToolLayout>
  )
}
