export type FigletLayout =
  | 'default'
  | 'full'
  | 'fitted'
  | 'controlled smushing'
  | 'universal smushing'

export type BannerCommentStyle = 'none' | 'slash' | 'hash' | 'block' | 'html'

export interface FigletManifest {
  version: string
  totalFonts: number
  featured: string[]
  fonts: string[]
}

export const FIGLET_LAYOUT_OPTIONS: Array<{ value: FigletLayout; label: string }> = [
  { value: 'default', label: '默认' },
  { value: 'full', label: '完整宽度' },
  { value: 'fitted', label: '紧凑贴合' },
  { value: 'controlled smushing', label: '受控合并' },
  { value: 'universal smushing', label: '通用合并' },
]

export const BANNER_COMMENT_OPTIONS: Array<{ value: BannerCommentStyle; label: string }> = [
  { value: 'none', label: '纯文本' },
  { value: 'slash', label: '// 注释' },
  { value: 'hash', label: '# 注释' },
  { value: 'block', label: '/* 块注释 */' },
  { value: 'html', label: '<!-- HTML -->' },
]

/**
 * 校验下载到的字体文件内容是否为合法 FIGfont（flf2a / tlf2a），
 * 防止 SPA 路由回退返回 index.html 被误解析。
 */
export function isValidFigFontData(content: string): boolean {
  return /^(?:flf2a|tlf2a)/.test(content)
}

/** 构造静态字体文件路径，安全编码空格与特殊字符 */
export function buildFigFontUrl(fontName: string, basePath = '/data/figlet-fonts'): string {
  return `${basePath}/${encodeURIComponent(fontName)}.flf`
}

/** 按关键字过滤字体列表（大小写不敏感） */
export function filterFigFonts(fonts: readonly string[], query: string): string[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...fonts]
  return fonts.filter((name) => name.toLowerCase().includes(q))
}

/** 为 ASCII 艺术字外层包裹代码注释格式，便于直接粘贴到源码或配置头部 */
export function wrapAsciiBanner(art: string, style: BannerCommentStyle): string {
  if (!art || style === 'none') return art
  const lines = art.split('\n')

  switch (style) {
    case 'slash':
      return lines.map((line) => (line ? `// ${line}` : '//')).join('\n')
    case 'hash':
      return lines.map((line) => (line ? `# ${line}` : '#')).join('\n')
    case 'block':
      return ['/*', ...lines.map((line) => (line ? ` * ${line}` : ' *')), ' */'].join('\n')
    case 'html':
      return ['<!--', ...lines, '-->'].join('\n')
    default:
      return art
  }
}
