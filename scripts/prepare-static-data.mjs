#!/usr/bin/env node
/**
 * 构建期静态数据分片与资源准备脚本（用于 Cloudflare Workers [assets] 按需加载）
 *
 * 产物输出到 public/data/（已加入 .gitignore，不入库，Vite build 自动复制到 dist/data/）：
 * 1. public/data/oui/{xxx}.json  — 将 oui-data 按 MAC 前 3 位十六进制分片（保留完整厂商名+地址）
 *    public/data/oui/meta.json   — 分片索引清单（前端先校验分片存在，避免无效 404/SPA 回退）
 * 2. public/data/figlet-fonts/*.flf — 复制 figlet 全量字体文件，运行时按需拉取单字体
 *    public/data/figlet-fonts/manifest.json — 字体清单与精选推荐列表
 * 3. public/data/emoji/emojis.json — 合并 unicode-emoji-json + emojilib 为紧凑静态索引，按需加载
 *
 * 用法：node scripts/prepare-static-data.mjs [--force]
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const force = process.argv.includes('--force')

const SCHEMA_VERSION = 2
const OUI_PREFIX_LENGTH = 3

const FEATURED_FONTS = [
  'Standard',
  'Big',
  'Slant',
  'ANSI Shadow',
  '3D-ASCII',
  'Doom',
  'Banner',
  'Block',
  'Bloody',
  'Bulbhead',
  'Cyberlarge',
  'Digital',
  'Epic',
  'Ghost',
  'Graffiti',
  'Isometric1',
  'Larry 3D',
  'Mini',
  'Ogre',
  'Rectangles',
  'Shadow',
  'Small',
  'Speed',
  'Star Wars',
  'Sub-Zero',
  'Univers',
]

const ouiPkgPath = join(root, 'node_modules', 'oui-data', 'package.json')
const ouiDataPath = join(root, 'node_modules', 'oui-data', 'index.json')
const figletPkgPath = join(root, 'node_modules', 'figlet', 'package.json')
const figletFontsSrc = join(root, 'node_modules', 'figlet', 'fonts')
const emojiPkgPath = join(root, 'node_modules', 'unicode-emoji-json', 'package.json')
const emojiDataPath = join(root, 'node_modules', 'unicode-emoji-json', 'data-by-emoji.json')
const emojilibPkgPath = join(root, 'node_modules', 'emojilib', 'package.json')
const emojilibDataPath = join(root, 'node_modules', 'emojilib', 'dist', 'emoji-en-US.json')

const outBase = join(root, 'public', 'data')
const ouiOutDir = join(outBase, 'oui')
const figletOutDir = join(outBase, 'figlet-fonts')
const emojiOutDir = join(outBase, 'emoji')
const stampPath = join(outBase, '.stamp.json')

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'))
}

if (
  !existsSync(ouiDataPath) ||
  !existsSync(figletFontsSrc) ||
  !existsSync(emojiDataPath) ||
  !existsSync(emojilibDataPath)
) {
  console.error('缺少 oui-data / figlet / unicode-emoji-json / emojilib 依赖，请先执行 pnpm install')
  process.exit(1)
}

const ouiVersion = readJson(ouiPkgPath).version
const figletVersion = readJson(figletPkgPath).version
const emojiVersion = readJson(emojiPkgPath).version
const emojilibVersion = readJson(emojilibPkgPath).version

if (
  !force &&
  existsSync(stampPath) &&
  existsSync(join(ouiOutDir, 'meta.json')) &&
  existsSync(join(figletOutDir, 'manifest.json')) &&
  existsSync(join(emojiOutDir, 'emojis.json'))
) {
  try {
    const prev = readJson(stampPath)
    if (
      prev.schemaVersion === SCHEMA_VERSION &&
      prev.ouiVersion === ouiVersion &&
      prev.figletVersion === figletVersion &&
      prev.emojiVersion === emojiVersion &&
      prev.emojilibVersion === emojilibVersion &&
      prev.ouiPrefixLength === OUI_PREFIX_LENGTH
    ) {
      console.log(
        `静态数据分片已是最新（OUI v${ouiVersion}: ${prev.ouiShardsCount} 分片 / Figlet v${figletVersion}: ${prev.figletFontsCount} 字体 / Emoji: ${prev.emojiCount} 个）`,
      )
      process.exit(0)
    }
  } catch {
    // 忽略损坏的 stamp，继续重新生成
  }
}

const startedAt = Date.now()

// 1. 生成 OUI 3 位十六进制前缀分片（保留完整厂商名 + 地址）
rmSync(ouiOutDir, { recursive: true, force: true })
mkdirSync(ouiOutDir, { recursive: true })

const ouiDb = readJson(ouiDataPath)
const shards = new Map()
let totalEntries = 0

for (const [rawKey, value] of Object.entries(ouiDb)) {
  const key = rawKey.toUpperCase()
  const prefix = key.slice(0, OUI_PREFIX_LENGTH).toLowerCase()
  let bucket = shards.get(prefix)
  if (!bucket) {
    bucket = {}
    shards.set(prefix, bucket)
  }
  bucket[key] = value
  totalEntries++
}

const sortedPrefixes = [...shards.keys()].sort()
for (const prefix of sortedPrefixes) {
  writeFileSync(join(ouiOutDir, `${prefix}.json`), JSON.stringify(shards.get(prefix)))
}

writeFileSync(
  join(ouiOutDir, 'meta.json'),
  JSON.stringify({
    version: ouiVersion,
    totalEntries,
    prefixLength: OUI_PREFIX_LENGTH,
    shards: sortedPrefixes,
  }),
)

// 2. 复制 figlet 全量字体文件并生成清单
rmSync(figletOutDir, { recursive: true, force: true })
mkdirSync(figletOutDir, { recursive: true })

const fontFiles = readdirSync(figletFontsSrc)
  .filter((name) => name.endsWith('.flf'))
  .sort((a, b) => a.localeCompare(b))

const fontNames = []
for (const file of fontFiles) {
  copyFileSync(join(figletFontsSrc, file), join(figletOutDir, file))
  fontNames.push(file.slice(0, -4))
}

const fontSet = new Set(fontNames)
const featured = FEATURED_FONTS.filter((name) => fontSet.has(name))

writeFileSync(
  join(figletOutDir, 'manifest.json'),
  JSON.stringify({
    version: figletVersion,
    totalFonts: fontNames.length,
    featured,
    fonts: fontNames,
  }),
)

// 3. 编译紧凑 Emoji 静态索引（unicode-emoji-json + emojilib）
rmSync(emojiOutDir, { recursive: true, force: true })
mkdirSync(emojiOutDir, { recursive: true })

const emojiRaw = readJson(emojiDataPath)
const emojilibRaw = readJson(emojilibDataPath)
const groupIndexMap = new Map()
const groups = []
const emojiItems = []

for (const [char, info] of Object.entries(emojiRaw)) {
  let gIdx = groupIndexMap.get(info.group)
  if (gIdx === undefined) {
    gIdx = groups.length
    groupIndexMap.set(info.group, gIdx)
    groups.push(info.group)
  }
  const kwList = Array.isArray(emojilibRaw[char]) ? emojilibRaw[char] : []
  const dedupedKw = [...new Set(kwList.filter((w) => w && w !== info.slug))]
  emojiItems.push([char, info.name, gIdx, dedupedKw.join(' ')])
}

writeFileSync(
  join(emojiOutDir, 'emojis.json'),
  JSON.stringify({
    version: emojiVersion,
    groups,
    items: emojiItems,
  }),
)

// 4. 写入版本标记
writeFileSync(
  stampPath,
  JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      ouiVersion,
      figletVersion,
      emojiVersion,
      emojilibVersion,
      ouiPrefixLength: OUI_PREFIX_LENGTH,
      ouiShardsCount: sortedPrefixes.length,
      figletFontsCount: fontNames.length,
      emojiCount: emojiItems.length,
      generatedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
)

const elapsed = Date.now() - startedAt
console.log(
  `已生成静态数据分片（${elapsed}ms）：OUI v${ouiVersion} ${totalEntries} 条 → ${sortedPrefixes.length} 分片；Figlet v${figletVersion} → ${fontNames.length} 个字体；Emoji → ${emojiItems.length} 个`,
)
