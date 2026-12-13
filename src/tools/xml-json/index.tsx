import { useState, useCallback } from 'react'
import { ArrowRightLeft, AlertCircle, ClipboardPaste } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { xmlToJson, jsonToXml } from '@core/xml'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Mode = 'xml2json' | 'json2xml'

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<catalog version="2.0">
  <book id="101">
    <title>Clean Code</title>
    <price>42.5</price>
    <inStock>true</inStock>
  </book>
  <book id="102">
    <title>Designing Data-Intensive Applications</title>
    <price>55.0</price>
    <inStock>true</inStock>
  </book>
</catalog>`

const SAMPLE_JSON = JSON.stringify(
  {
    catalog: {
      '@_version': '2.0',
      book: [
        { '@_id': 101, title: 'Clean Code', price: 42.5, inStock: true },
        { '@_id': 102, title: 'Designing Data-Intensive Applications', price: 55.0, inStock: true },
      ],
    },
  },
  null,
  2,
)

export default function XmlJsonConverter() {
  const [mode, setMode] = useState<Mode>('xml2json')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [attributePrefix, setAttributePrefix] = useState('@_')
  const [ignoreAttributes, setIgnoreAttributes] = useState(false)
  const [parsePrimitives, setParsePrimitives] = useState(true)
  const [declaration, setDeclaration] = useState(true)
  const [rootName, setRootName] = useState('root')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const handleConvert = useCallback(() => {
    setError('')
    if (!input.trim()) {
      setOutput('')
      return
    }
    addRecentTool(meta.id)
    const res =
      mode === 'xml2json'
        ? xmlToJson(input, { attributePrefix, ignoreAttributes, parsePrimitives, indent: 2 })
        : jsonToXml(input, { attributePrefix, declaration, rootName, indent: 2 })

    if (res.ok) {
      setOutput(res.value)
    } else {
      setError(res.error)
      setOutput('')
    }
  }, [input, mode, attributePrefix, ignoreAttributes, parsePrimitives, declaration, rootName, addRecentTool])

  const loadSample = () => {
    const sample = mode === 'xml2json' ? SAMPLE_XML : SAMPLE_JSON
    setInput(sample)
    setError('')
    addRecentTool(meta.id)
    const res =
      mode === 'xml2json'
        ? xmlToJson(sample, { attributePrefix, ignoreAttributes, parsePrimitives, indent: 2 })
        : jsonToXml(sample, { attributePrefix, declaration, rootName, indent: 2 })
    if (res.ok) setOutput(res.value)
  }

  const swapDirection = () => {
    const nextMode: Mode = mode === 'xml2json' ? 'json2xml' : 'xml2json'
    setMode(nextMode)
    if (output) {
      setInput(output)
      setOutput('')
    }
    setError('')
  }

  const reset = () => {
    setInput('')
    setOutput('')
    setError('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button onClick={handleConvert} className="btn-primary">
          <ArrowRightLeft className="w-4 h-4" />
          转换
        </button>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1">
          {(['xml2json', 'json2xml'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m)
                setOutput('')
                setError('')
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                mode === m ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {m === 'xml2json' ? 'XML → JSON' : 'JSON → XML'}
            </button>
          ))}
        </div>

        <button onClick={loadSample} className="btn-ghost text-xs">
          <ClipboardPaste className="w-3.5 h-3.5" />
          填入示例
        </button>

        {output && (
          <button onClick={swapDirection} className="btn-ghost text-xs">
            结果反向转换
          </button>
        )}

        <div className="flex items-center gap-3 ml-auto flex-wrap text-xs text-text-secondary">
          <label className="flex items-center gap-1.5">
            <span className="text-text-muted">属性前缀</span>
            <input
              type="text"
              value={attributePrefix}
              onChange={(e) => setAttributePrefix(e.target.value)}
              className="w-12 px-1.5 py-1 rounded bg-bg-surface border border-border-base font-mono text-xs text-text-primary"
            />
          </label>

          {mode === 'xml2json' ? (
            <>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={parsePrimitives}
                  onChange={(e) => setParsePrimitives(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                推断数字/布尔
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ignoreAttributes}
                  onChange={(e) => setIgnoreAttributes(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                忽略属性
              </label>
            </>
          ) : (
            <>
              <label className="flex items-center gap-1.5">
                <span className="text-text-muted">默认根节点</span>
                <input
                  type="text"
                  value={rootName}
                  onChange={(e) => setRootName(e.target.value)}
                  className="w-20 px-2 py-1 rounded bg-bg-surface border border-border-base font-mono text-xs text-text-primary"
                />
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={declaration}
                  onChange={(e) => setDeclaration(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                包含 XML 声明
              </label>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[340px] h-[calc(100vh-17rem)]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'xml2json' ? 'XML 输入' : 'JSON 输入'}
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError('')
            }}
            placeholder={
              mode === 'xml2json'
                ? '<root><item id="1">Hello</item></root>'
                : '{\n  "root": { "item": "Hello" }\n}'
            }
            spellCheck={false}
          />
          <div className="text-xs text-text-muted">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'xml2json' ? 'JSON 输出' : 'XML 输出'}
          </label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">转换错误</p>
                <p className="text-xs text-rose-400/80 font-mono leading-relaxed">{error}</p>
              </div>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="转换结果将在这里显示..."
              spellCheck={false}
            />
          )}
          {output && !error && <div className="text-xs text-text-muted">{output.length} 字符</div>}
        </div>
      </div>
    </ToolLayout>
  )
}
