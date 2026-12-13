import { describe, it, expect } from 'vitest'
import {
  buildFigFontUrl,
  filterFigFonts,
  isValidFigFontData,
  wrapAsciiBanner,
} from '@core/ascii-art'

describe('ascii-art helpers', () => {
  it('识别合法 FIGfont (flf2a / tlf2a) 并拒绝 HTML 回退内容', () => {
    expect(isValidFigFontData('flf2a$ 6 5 16 15 10 0 24463 229\n...')).toBe(true)
    expect(isValidFigFontData('tlf2a$ 8 6 12 0 1\n...')).toBe(true)
    expect(isValidFigFontData('<!doctype html><html><body>IT Toolbox</body></html>')).toBe(false)
    expect(isValidFigFontData('')).toBe(false)
  })

  it('正确编码带空格与撇号的字体 URL', () => {
    expect(buildFigFontUrl('Standard')).toBe('/data/figlet-fonts/Standard.flf')
    expect(buildFigFontUrl('ANSI Shadow')).toBe('/data/figlet-fonts/ANSI%20Shadow.flf')
    expect(buildFigFontUrl("Patorjk's Cheese")).toBe("/data/figlet-fonts/Patorjk's%20Cheese.flf")
  })

  it('按关键字不区分大小写过滤字体', () => {
    const fonts = ['Standard', 'ANSI Shadow', '3D-ASCII', 'Slant']
    expect(filterFigFonts(fonts, '')).toEqual(fonts)
    expect(filterFigFonts(fonts, 'shadow')).toEqual(['ANSI Shadow'])
    expect(filterFigFonts(fonts, '3D')).toEqual(['3D-ASCII'])
  })

  it('按指定注释风格包裹 ASCII 艺术字', () => {
    const art = ' _   _ \n| | | |'
    expect(wrapAsciiBanner(art, 'none')).toBe(art)
    expect(wrapAsciiBanner(art, 'slash')).toBe('//  _   _ \n// | | | |')
    expect(wrapAsciiBanner(art, 'hash')).toBe('#  _   _ \n# | | | |')
    expect(wrapAsciiBanner(art, 'block')).toBe('/*\n *  _   _ \n * | | | |\n */')
    expect(wrapAsciiBanner(art, 'html')).toBe('<!--\n _   _ \n| | | |\n-->')
  })
})
