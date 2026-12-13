import { describe, it, expect } from 'vitest'
import { lookupOuiInShard, parseMacAddress, splitMacBatchInput } from '@core/mac'

describe('parseMacAddress', () => {
  it('解析冒号分隔的标准 MAC 地址', () => {
    const res = parseMacAddress('ac:de:48:00:11:22')
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.hex).toBe('ACDE48001122')
    expect(res.value.isFull).toBe(true)
    expect(res.value.shardPrefix).toBe('acd')
    expect(res.value.oui).toBe('AC:DE:48')
    expect(res.value.formatted).toEqual({
      colon: 'AC:DE:48:00:11:22',
      hyphen: 'AC-DE-48-00-11-22',
      dot: 'acde.4800.1122',
      bare: 'ACDE48001122',
    })
    expect(res.value.isMulticast).toBe(false)
    expect(res.value.isLocallyAdministered).toBe(false)
    expect(res.value.isBroadcast).toBe(false)
  })

  it('支持连字符、Cisco 点分、纯十六进制与仅 6 位 OUI 前缀', () => {
    const hyphen = parseMacAddress('00-1A-2B-3C-4D-5E')
    expect(hyphen.ok && hyphen.value.formatted.colon).toBe('00:1A:2B:3C:4D:5E')

    const cisco = parseMacAddress('001a.2b3c.4d5e')
    expect(cisco.ok && cisco.value.formatted.colon).toBe('00:1A:2B:3C:4D:5E')

    const bare = parseMacAddress('001A2B3C4D5E')
    expect(bare.ok && bare.value.formatted.dot).toBe('001a.2b3c.4d5e')

    const prefixOnly = parseMacAddress('DC:A6:32')
    expect(prefixOnly.ok).toBe(true)
    if (!prefixOnly.ok) return
    expect(prefixOnly.value.isFull).toBe(false)
    expect(prefixOnly.value.hex).toBe('DCA632')
    expect(prefixOnly.value.shardPrefix).toBe('dca')
  })

  it('正确识别本地管理地址 (LAA)、组播与广播地址', () => {
    // 0x02 => bit 1 = 1 (LAA), bit 0 = 0 (Unicast)
    const laa = parseMacAddress('02:42:ac:11:00:02')
    expect(laa.ok).toBe(true)
    if (laa.ok) {
      expect(laa.value.isLocallyAdministered).toBe(true)
      expect(laa.value.isMulticast).toBe(false)
    }

    // 0x01 => bit 0 = 1 (Multicast)
    const mcast = parseMacAddress('01:00:5e:00:00:01')
    expect(mcast.ok && mcast.value.isMulticast).toBe(true)

    const bcast = parseMacAddress('ff:ff:ff:ff:ff:ff')
    expect(bcast.ok).toBe(true)
    if (bcast.ok) {
      expect(bcast.value.isBroadcast).toBe(true)
      expect(bcast.value.isMulticast).toBe(true)
      expect(bcast.value.isLocallyAdministered).toBe(true)
    }
  })

  it('拒绝空输入、非法字符、长度不足或超长', () => {
    expect(parseMacAddress('   ').ok).toBe(false)
    expect(parseMacAddress('GG:11:22:33:44:55').ok).toBe(false)
    expect(parseMacAddress('00:1A').ok).toBe(false)
    expect(parseMacAddress('00:1A:2B:3C:4D:5E:6F').ok).toBe(false)
  })
})

describe('lookupOuiInShard', () => {
  const shard: Record<string, string> = {
    '001BC5': 'IEEE Registration Authority\n445 Hoes Lane\nPiscataway NJ 08554\nUnited States',
    '001BC5000': 'Converging Systems Inc.\n32420 Nautilus Drive\nRancho Palos Verdes CA 90275\nUnited States',
    '1006480': 'FLEXTRONICS TECHNOLOGIES\nPlot 3\nIndia',
    '100000': 'Private',
  }

  it('优先按最长前缀匹配（36-bit MA-S > 28-bit MA-M > 24-bit MA-L）', () => {
    const mas = lookupOuiInShard('001BC5000123', shard)
    expect(mas).not.toBeNull()
    expect(mas?.blockType).toBe('MA-S (36-bit)')
    expect(mas?.prefix).toBe('001BC5000')
    expect(mas?.vendor).toBe('Converging Systems Inc.')
    expect(mas?.country).toBe('United States')
    expect(mas?.addressLines).toEqual([
      '32420 Nautilus Drive',
      'Rancho Palos Verdes CA 90275',
      'United States',
    ])

    const mam = lookupOuiInShard('1006480AABB1', shard)
    expect(mam?.blockType).toBe('MA-M (28-bit)')
    expect(mam?.vendor).toBe('FLEXTRONICS TECHNOLOGIES')

    const mal = lookupOuiInShard('001BC5999999', shard)
    expect(mal?.blockType).toBe('MA-L (24-bit)')
    expect(mal?.vendor).toBe('IEEE Registration Authority')
  })

  it('处理单行厂商（如 Private）和未命中情况', () => {
    const priv = lookupOuiInShard('100000112233', shard)
    expect(priv?.vendor).toBe('Private')
    expect(priv?.addressLines).toEqual([])
    expect(priv?.country).toBe('')

    expect(lookupOuiInShard('AABBCC112233', shard)).toBeNull()
  })
})

describe('splitMacBatchInput', () => {
  it('按行拆分并过滤空行与注释行', () => {
    const lines = splitMacBatchInput('\n# 办公网\n00:1A:2B:3C:4D:5E\n\n  dc-a6-32-11-22-33  \n')
    expect(lines).toEqual(['00:1A:2B:3C:4D:5E', 'dc-a6-32-11-22-33'])
  })
})
