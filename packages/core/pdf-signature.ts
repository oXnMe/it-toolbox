import { X509Certificate } from '@peculiar/x509'
import type { Result } from './common'

export interface PdfCertificateInfo {
  subject: string
  issuer: string
  serialNumber: string
  notBefore: string
  notAfter: string
  isExpired: boolean
  fingerprintSha256: string
}

export interface PdfSignatureRecord {
  index: number
  subFilter: string
  name: string
  reason: string
  location: string
  contactInfo: string
  signingDate: string
  byteRange: [number, number, number, number]
  coversWholeDocument: boolean
  digestAlgorithm: string | null
  digestVerified: boolean | null
  certificates: PdfCertificateInfo[]
  contentBytes: number
}

export interface PdfSignatureReport {
  isPdf: boolean
  fileSize: number
  signatures: PdfSignatureRecord[]
}

interface Asn1Node {
  tag: number
  headerLen: number
  length: number
  start: number
  end: number
  valueStart: number
  constructed: boolean
}

function readAsn1Node(bytes: Uint8Array, offset: number): Asn1Node | null {
  if (offset >= bytes.length) return null
  const tag = bytes[offset]
  const constructed = (tag & 0x20) !== 0
  if (offset + 1 >= bytes.length) return null

  const firstLen = bytes[offset + 1]
  let headerLen = 2
  let length = 0

  if (firstLen === 0x80) {
    // BER 不定长编码（寻找 0x00 0x00 终止符）
    let cursor = offset + 2
    let depth = 1
    while (cursor + 1 < bytes.length && depth > 0) {
      if (bytes[cursor] === 0x00 && bytes[cursor + 1] === 0x00) {
        depth--
        if (depth === 0) {
          return {
            tag,
            headerLen: 2,
            length: cursor - (offset + 2),
            start: offset,
            end: cursor + 2,
            valueStart: offset + 2,
            constructed,
          }
        }
        cursor += 2
      } else {
        const child = readAsn1Node(bytes, cursor)
        if (!child || child.end <= cursor) return null
        cursor = child.end
      }
    }
    return null
  } else if ((firstLen & 0x80) === 0) {
    length = firstLen
  } else {
    const numOctets = firstLen & 0x7f
    if (numOctets === 0 || numOctets > 4 || offset + 2 + numOctets > bytes.length) return null
    for (let i = 0; i < numOctets; i++) {
      length = (length << 8) | bytes[offset + 2 + i]
    }
    headerLen = 2 + numOctets
  }

  const valueStart = offset + headerLen
  const end = valueStart + length
  if (end > bytes.length) return null

  return { tag, headerLen, length, start: offset, end, valueStart, constructed }
}

function readChildren(bytes: Uint8Array, parent: Asn1Node): Asn1Node[] {
  const children: Asn1Node[] = []
  let cursor = parent.valueStart
  const limit = parent.valueStart + parent.length
  while (cursor < limit) {
    if (bytes[cursor] === 0x00 && cursor + 1 < limit && bytes[cursor + 1] === 0x00) break
    const node = readAsn1Node(bytes, cursor)
    if (!node || node.end <= cursor) break
    children.push(node)
    cursor = node.end
  }
  return children
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

// OID 1.2.840.113549.1.9.4 (messageDigest)
const OID_MESSAGE_DIGEST = new Uint8Array([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x04])

/** 从 CMS SignedData 中递归提取嵌入的 X.509 证书 DER 与 messageDigest 摘要 */
function parseCmsSignedData(der: Uint8Array): {
  certDers: Uint8Array[]
  messageDigest: Uint8Array | null
} {
  const certDers: Uint8Array[] = []
  let messageDigest: Uint8Array | null = null

  const root = readAsn1Node(der, 0)
  if (!root || root.tag !== 0x30) return { certDers, messageDigest }

  const topChildren = readChildren(der, root)
  // ContentInfo ::= SEQUENCE { contentType OID, content [0] EXPLICIT SignedData }
  const contentWrapper = topChildren.find((c) => c.tag === 0xa0)
  if (!contentWrapper) return { certDers, messageDigest }

  const signedDataNode = readChildren(der, contentWrapper).find((c) => c.tag === 0x30)
  if (!signedDataNode) return { certDers, messageDigest }

  const sdChildren = readChildren(der, signedDataNode)

  // [0] IMPLICIT CertificateSet (tag 0xa0)
  const certsTag = sdChildren.find((c) => c.tag === 0xa0)
  if (certsTag) {
    for (const certNode of readChildren(der, certsTag)) {
      if (certNode.tag === 0x30) {
        certDers.push(der.slice(certNode.start, certNode.end))
      }
    }
  }

  // 在 SignerInfos 中递归查找 messageDigest 属性（OID 1.2.840.113549.1.9.4）
  function findMessageDigest(node: Asn1Node) {
    if (messageDigest) return
    if (!node.constructed) return
    const kids = readChildren(der, node)
    if (
      node.tag === 0x30 &&
      kids.length >= 2 &&
      kids[0].tag === 0x06 &&
      bytesEqual(der.slice(kids[0].valueStart, kids[0].valueStart + kids[0].length), OID_MESSAGE_DIGEST)
    ) {
      const setNode = kids[1]
      if (setNode.tag === 0x31) {
        const oct = readChildren(der, setNode).find((k) => k.tag === 0x04)
        if (oct) {
          messageDigest = der.slice(oct.valueStart, oct.valueStart + oct.length)
          return
        }
      }
    }
    for (const child of kids) {
      findMessageDigest(child)
    }
  }

  for (const child of sdChildren) {
    if (child.tag === 0x31) findMessageDigest(child)
  }

  return { certDers, messageDigest }
}

function hexToUint8Array(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '')
  const len = Math.floor(clean.length / 2)
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

function decodePdfString(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    return trimmed
      .slice(1, -1)
      .replace(/\\([()\\])/g, '$1')
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
  }
  if (trimmed.startsWith('<') && trimmed.endsWith('>')) {
    const bytes = hexToUint8Array(trimmed.slice(1, -1))
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      let out = ''
      for (let i = 2; i + 1 < bytes.length; i += 2) {
        out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1])
      }
      return out
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  }
  return trimmed
}

function formatPdfDate(raw: string): string {
  const cleaned = decodePdfString(raw).replace(/^D:/, '')
  const m = cleaned.match(/^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(.*)?$/)
  if (!m) return cleaned
  const [, y, mo = '01', d = '01', h = '00', mi = '00', s = '00', tz = ''] = m
  const normTz = tz.replace(/'/g, ':').replace(/:$/, '')
  return `${y}-${mo}-${d} ${h}:${mi}:${s}${normTz ? ` ${normTz}` : ''}`
}

function extractPdfField(dictText: string, fieldName: string): string {
  const re = new RegExp(`/${fieldName}\\s*(\\((?:\\\\.|[^\\\\)])*\\)|<[0-9a-fA-F\\s]+>|/[^\\s/<>\\[\\]()]+)`)
  const m = dictText.match(re)
  if (!m) return ''
  const raw = m[1]
  if (raw.startsWith('/')) return raw.slice(1)
  return decodePdfString(raw)
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':')
}

function digestAlgoForLength(len: number): 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512' | null {
  switch (len) {
    case 20:
      return 'SHA-1'
    case 32:
      return 'SHA-256'
    case 48:
      return 'SHA-384'
    case 64:
      return 'SHA-512'
    default:
      return null
  }
}

/** 解析 PDF 二进制中的全部数字签名（ByteRange / CMS 证书 / 摘要完整性校验） */
export async function inspectPdfSignatures(bytes: Uint8Array): Promise<Result<PdfSignatureReport>> {
  if (bytes.length < 5) {
    return { ok: false, error: '文件为空或过小，不是有效的 PDF 文档' }
  }

  const header = new TextDecoder('latin1').decode(bytes.slice(0, 1024))
  if (!header.includes('%PDF-')) {
    return { ok: false, error: '未检测到 %PDF- 文件头，请上传有效的 PDF 文件' }
  }

  const latin1 = new TextDecoder('latin1').decode(bytes)
  const byteRangeRegex = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g
  const signatures: PdfSignatureRecord[] = []

  let match: RegExpExecArray | null
  let idx = 0
  while ((match = byteRangeRegex.exec(latin1)) !== null) {
    idx++
    const br: [number, number, number, number] = [
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
      Number(match[4]),
    ]

    // 定位包含当前 ByteRange 的签名对象字典窗口
    const dictStart = Math.max(0, latin1.lastIndexOf('<<', match.index))
    const dictEndRaw = latin1.indexOf('>>', match.index + match[0].length)
    const dictEnd = dictEndRaw === -1 ? Math.min(latin1.length, match.index + 4096) : dictEndRaw + 2
    const dictWindow = latin1.slice(dictStart, dictEnd)

    // 提取 /Contents <hex>（可能在 ByteRange 前或后）
    let contentsHex = ''
    const contentsMatch = dictWindow.match(/\/Contents\s*<([0-9a-fA-F\s]+)>/)
    if (contentsMatch) {
      contentsHex = contentsMatch[1]
    } else if (br[0] + br[1] < br[2] && br[2] <= bytes.length) {
      // 回退：从 ByteRange 两个区间的空隙直接截取 <hex>
      const gap = latin1.slice(br[0] + br[1], br[2]).trim()
      const gapMatch = gap.match(/^<([0-9a-fA-F\s]+)>$/)
      if (gapMatch) contentsHex = gapMatch[1]
    }

    const rawDer = contentsHex ? hexToUint8Array(contentsHex) : new Uint8Array(0)
    const { certDers, messageDigest } = rawDer.length > 0
      ? parseCmsSignedData(rawDer)
      : { certDers: [], messageDigest: null }

    const certificates: PdfCertificateInfo[] = []
    for (const certDer of certDers) {
      try {
        const certCopy = new Uint8Array(certDer)
        const cert = new X509Certificate(certCopy.buffer)
        const fp = await sha256Hex(cert.rawData)
        certificates.push({
          subject: cert.subject,
          issuer: cert.issuer,
          serialNumber: cert.serialNumber,
          notBefore: cert.notBefore.toISOString(),
          notAfter: cert.notAfter.toISOString(),
          isExpired: cert.notAfter.getTime() < Date.now(),
          fingerprintSha256: fp,
        })
      } catch {
        // 忽略单个无法解析的附加证书
      }
    }

    // 校验 ByteRange 摘要完整性
    let digestAlgorithm: string | null = null
    let digestVerified: boolean | null = null
    if (
      messageDigest &&
      br[0] >= 0 &&
      br[1] >= 0 &&
      br[2] >= br[0] + br[1] &&
      br[2] + br[3] <= bytes.length
    ) {
      const algo = digestAlgoForLength(messageDigest.length)
      if (algo) {
        digestAlgorithm = algo
        const signedBytes = new Uint8Array(br[1] + br[3])
        signedBytes.set(bytes.subarray(br[0], br[0] + br[1]), 0)
        signedBytes.set(bytes.subarray(br[2], br[2] + br[3]), br[1])
        const actual = new Uint8Array(await crypto.subtle.digest(algo, signedBytes))
        digestVerified = bytesEqual(actual, messageDigest)
      }
    }

    const coversWholeDocument = br[0] === 0 && br[2] + br[3] === bytes.length

    signatures.push({
      index: idx,
      subFilter: extractPdfField(dictWindow, 'SubFilter') || '未知',
      name: extractPdfField(dictWindow, 'Name'),
      reason: extractPdfField(dictWindow, 'Reason'),
      location: extractPdfField(dictWindow, 'Location'),
      contactInfo: extractPdfField(dictWindow, 'ContactInfo'),
      signingDate: extractPdfField(dictWindow, 'M') ? formatPdfDate(extractPdfField(dictWindow, 'M')) : '',
      byteRange: br,
      coversWholeDocument,
      digestAlgorithm,
      digestVerified,
      certificates,
      contentBytes: rawDer.length,
    })
  }

  return {
    ok: true,
    value: {
      isPdf: true,
      fileSize: bytes.length,
      signatures,
    },
  }
}
