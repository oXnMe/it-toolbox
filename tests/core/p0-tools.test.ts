import { describe, it, expect } from 'vitest'
import { base64ToBinary, detectMimeFromBytes } from '@core/encoding'
import { diffJsonStrings } from '@core/json-diff'
import { formatChmod, parseChmodOctal, parseChmodSymbolic } from '@core/chmod'
import { encodeBasicAuth, decodeBasicAuth } from '@core/basic-auth'
import {
  buildOtpAuthUri,
  decodeBase32,
  encodeBase32,
  generateHotp,
  generateTotp,
  parseOtpAuthUri,
  verifyTotp,
} from '@core/totp'
import { xmlToJson, jsonToXml } from '@core/xml'
import { formatYaml } from '@core/format-yaml'
import { yamlToToml, tomlToYaml } from '@core/format-yaml-toml'

describe('base64ToBinary & detectMimeFromBytes', () => {
  it('识别 PNG 魔数与 Data URI', () => {
    const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const res = base64ToBinary(pngBase64)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.mime).toBe('image/png')
    expect(res.value.extension).toBe('png')
    expect(res.value.isImage).toBe(true)
    expect(res.value.bytes.length).toBeGreaterThan(20)

    const withUri = base64ToBinary(`data:image/png;base64,${pngBase64}`)
    expect(withUri.ok && withUri.value.mime).toBe('image/png')
  })

  it('识别 PDF 魔数并拒绝非法 Base64', () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])
    expect(detectMimeFromBytes(pdfBytes)).toEqual({ mime: 'application/pdf', extension: 'pdf' })
    expect(base64ToBinary('!!!not-base64!!!').ok).toBe(false)
  })
})

describe('diffJsonStrings', () => {
  it('忽略对象键顺序并识别增删改路径', () => {
    const left = JSON.stringify({ b: 2, a: 1, nested: { x: true, keep: 'ok' }, removed: 9 })
    const right = JSON.stringify({ a: 1, b: 3, nested: { keep: 'ok', x: false }, added: 'hi' })
    const res = diffJsonStrings(left, right)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.equal).toBe(false)
    expect(res.value.summary).toMatchObject({ added: 1, removed: 1, changed: 2, unchanged: 2 })
    expect(res.value.entries.map((e) => `${e.status}:${e.path}`)).toEqual([
      'added:added',
      'changed:b',
      'changed:nested.x',
      'removed:removed',
    ])
  })

  it('支持 ignoreArrayOrder', () => {
    const res = diffJsonStrings('[3, 1, 2]', '[1, 2, 3]', { ignoreArrayOrder: true })
    expect(res.ok && res.value.equal).toBe(true)
  })
})

describe('chmod', () => {
  it('八进制、符号与命令互相转换（含特殊位）', () => {
    const parsed = parseChmodOctal('755')
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(formatChmod(parsed.value, 'deploy.sh')).toEqual({
      octal3: '755',
      octal4: '0755',
      symbolic: 'rwxr-xr-x',
      command: 'chmod 755 deploy.sh',
    })

    const suid = parseChmodOctal('4755')
    expect(suid.ok).toBe(true)
    if (!suid.ok) return
    expect(formatChmod(suid.value).symbolic).toBe('rwsr-xr-x')
    expect(formatChmod(suid.value, '/usr/bin/app', true).command).toBe('chmod -R 4755 /usr/bin/app')

    const sym = parseChmodSymbolic('-rwsr-xr-t')
    expect(sym.ok).toBe(true)
    if (!sym.ok) return
    expect(formatChmod(sym.value).octal4).toBe('5755')
  })

  it('拒绝非法八进制与符号输入', () => {
    expect(parseChmodOctal('888').ok).toBe(false)
    expect(parseChmodSymbolic('rwx').ok).toBe(false)
  })
})

describe('basic-auth', () => {
  it('编码与解码 HTTP Basic Auth（支持密码中含冒号与 UTF-8）', () => {
    const enc = encodeBasicAuth('alice', 'p@ss:word:123')
    expect(enc.ok).toBe(true)
    if (!enc.ok) return
    expect(enc.value.header).toBe(`Authorization: Basic ${enc.value.token}`)

    const dec = decodeBasicAuth(enc.value.header)
    expect(dec.ok).toBe(true)
    if (!dec.ok) return
    expect(dec.value.username).toBe('alice')
    expect(dec.value.password).toBe('p@ss:word:123')

    expect(encodeBasicAuth('bad:user', '123').ok).toBe(false)
  })
})

describe('totp (RFC 4226 & RFC 6238)', () => {
  // RFC 4226 / 6238 官方测试向量密钥 "12345678901234567890" -> Base32: GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
  const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

  it('Base32 往返编解码一致', () => {
    const bytes = new TextEncoder().encode('12345678901234567890')
    expect(encodeBase32(bytes)).toBe(RFC_SECRET)
    const dec = decodeBase32(RFC_SECRET)
    expect(dec.ok && new TextDecoder().decode(dec.value)).toBe('12345678901234567890')
  })

  it('符合 RFC 4226 HOTP 官方向量', async () => {
    const c0 = await generateHotp(RFC_SECRET, 0, { algorithm: 'SHA-1', digits: 6 })
    const c1 = await generateHotp(RFC_SECRET, 1, { algorithm: 'SHA-1', digits: 6 })
    expect(c0.ok && c0.value).toBe('755224')
    expect(c1.ok && c1.value).toBe('287082')
  })

  it('符合 RFC 6238 TOTP 官方向量并支持校验', async () => {
    // T = 59s -> counter = 1 -> 8 位 SHA-1 预期 "94287082"
    const res = await generateTotp({
      secret: RFC_SECRET,
      algorithm: 'SHA-1',
      digits: 8,
      period: 30,
      timestampMs: 59 * 1000,
    })
    expect(res.ok && res.value).toBe('94287082')

    const v = await verifyTotp('94287082', {
      secret: RFC_SECRET,
      algorithm: 'SHA-1',
      digits: 8,
      period: 30,
      timestampMs: 59 * 1000,
    })
    expect(v.ok && v.value.valid && v.value.delta === 0).toBe(true)
  })

  it('构建与解析 otpauth:// URI', () => {
    const uri = buildOtpAuthUri({
      secret: RFC_SECRET,
      issuer: 'IT Toolbox',
      account: 'dev@example.com',
      algorithm: 'SHA-256',
      digits: 6,
      period: 30,
    })
    const parsed = parseOtpAuthUri(uri)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.value.issuer).toBe('IT Toolbox')
    expect(parsed.value.account).toBe('dev@example.com')
    expect(parsed.value.algorithm).toBe('SHA-256')
    expect(parsed.value.secret).toBe(RFC_SECRET)
  })
})

describe('xml ↔ json', () => {
  it('XML 转 JSON 并正确处理属性、重复子节点、CDATA 与实体', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <!-- comment -->
    <catalog version="1.0">
      <book id="1"><title>Rust &amp; Go</title><price>49.9</price></book>
      <book id="2"><title><![CDATA[<Raw>]]></title><available>true</available></book>
    </catalog>`
    const res = xmlToJson(xml)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const obj = JSON.parse(res.value)
    expect(obj.catalog['@_version']).toBe(1)
    expect(obj.catalog.book).toHaveLength(2)
    expect(obj.catalog.book[0].title).toBe('Rust & Go')
    expect(obj.catalog.book[1].title).toBe('<Raw>')
    expect(obj.catalog.book[1].available).toBe(true)
  })

  it('JSON 转 XML 支持属性前缀与根节点包裹', () => {
    const json = JSON.stringify({
      user: {
        '@_id': 42,
        name: 'Alice & Bob',
        tags: ['dev', 'ops'],
      },
    })
    const res = jsonToXml(json)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toContain('<user id="42">')
    expect(res.value).toContain('<name>Alice &amp; Bob</name>')
    expect(res.value).toContain('<tags>dev</tags>')
  })

  it('检测未闭合或不匹配的 XML 标签', () => {
    expect(xmlToJson('<a><b></a>').ok).toBe(false)
    expect(xmlToJson('<a><b>').ok).toBe(false)
  })
})

describe('yaml-formatter & yaml ↔ toml', () => {
  it('格式化并排序 YAML 键（支持多文档）', () => {
    const res = formatYaml('b: 2\na: 1\n---\nd: 4\nc: 3\n', { sortKeys: true, indent: 2 })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toBe('a: 1\nb: 2\n---\nc: 3\nd: 4')
  })

  it('YAML 与 TOML 双向互转', () => {
    const toml = yamlToToml('title: Demo\nserver:\n  port: 8080\n  enabled: true\n')
    expect(toml.ok).toBe(true)
    if (!toml.ok) return
    expect(toml.value).toContain('title = "Demo"')
    expect(toml.value).toContain('port = 8080')

    const back = tomlToYaml(toml.value)
    expect(back.ok).toBe(true)
    if (!back.ok) return
    expect(back.value).toContain('port: 8080')
  })
})
