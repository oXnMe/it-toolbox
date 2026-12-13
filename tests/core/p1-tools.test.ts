import { describe, it, expect } from 'vitest'
import { convertIpv4Address, expandIpv4Range, generateIpv6Ula } from '@core/ipv4-tools'
import { generateMacAddresses } from '@core/mac-gen'
import { normalizeEmail, obfuscateString, slugifyText } from '@core/text-utils'
import { dockerRunToCompose, tokenizeShellCommand } from '@core/docker-compose'

describe('ipv4-tools & ipv6-ula', () => {
  it('转换 IPv4 到十进制、十六进制、二进制与 IPv6 映射地址', () => {
    const res = convertIpv4Address('192.168.1.1')
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.decimal).toBe(3232235777)
    expect(res.value.hex).toBe('0xC0A80101')
    expect(res.value.binaryDotted).toBe('11000000.10101000.00000001.00000001')
    expect(res.value.ipv6Short).toBe('::ffff:c0a8:0101')
    expect(res.value.isPrivate).toBe(true)

    const fromInt = convertIpv4Address('3232235777')
    expect(fromInt.ok && fromInt.value.ipv4).toBe('192.168.1.1')

    const fromHex = convertIpv4Address('0xC0A80101')
    expect(fromHex.ok && fromHex.value.ipv4).toBe('192.168.1.1')
  })

  it('扩展起止 IPv4 范围为最小覆盖 CIDR', () => {
    const res = expandIpv4Range('192.168.1.1', '192.168.1.100')
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.cidr).toBe('192.168.1.0/25')
    expect(res.value.newStart).toBe('192.168.1.0')
    expect(res.value.newEnd).toBe('192.168.1.127')
    expect(res.value.newSize).toBe(128)
    expect(res.value.oldSize).toBe(100)

    expect(expandIpv4Range('192.168.2.1', '192.168.1.1').ok).toBe(false)
  })

  it('按 RFC 4193 生成合法 fd00::/8 IPv6 ULA 前缀', async () => {
    const res = await generateIpv6Ula('20:37:06:12:34:56', 1700000000000)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.prefix48).toMatch(/^fd[0-9a-f]{2}:[0-9a-f]{4}:[0-9a-f]{4}::\/48$/)
    expect(res.value.firstSubnet64).toMatch(/^fd[0-9a-f]{2}:[0-9a-f]{4}:[0-9a-f]{4}:0000::\/64$/)
  })
})

describe('generateMacAddresses', () => {
  it('按数量、前缀、分隔符和 UAA/LAA 标志生成 MAC 地址', () => {
    const res = generateMacAddresses({
      count: 5,
      prefix: 'F0:18:98',
      separator: '-',
      uppercase: true,
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toHaveLength(5)
    for (const mac of res.value) {
      expect(mac).toMatch(/^F0-18-98-[0-9A-F]{2}-[0-9A-F]{2}-[0-9A-F]{2}$/)
    }

    const laa = generateMacAddresses({ count: 3, locallyAdministered: true, multicast: false })
    expect(laa.ok).toBe(true)
    if (laa.ok) {
      for (const mac of laa.value) {
        const firstByte = parseInt(mac.slice(0, 2), 16)
        expect(firstByte & 0x02).toBe(2)
        expect(firstByte & 0x01).toBe(0)
      }
    }
  })
})

describe('text-utils (slugify / obfuscate / email-normalizer)', () => {
  it('slugify 去除重音并替换分隔符', () => {
    expect(slugifyText('  Café & Crème Brûlée 2026!  ')).toBe('cafe-creme-brulee-2026')
    expect(slugifyText('Hello World', { separator: '_', lowercase: false })).toBe('Hello_World')
    expect(slugifyText('你好 世界 2026', { keepUnicode: true })).toBe('你好-世界-2026')
  })

  it('敏感字符串脱敏保留首尾与空格', () => {
    expect(obfuscateString('sk-proj-1234567890abcdef', { keepFirst: 7, keepLast: 4 })).toBe(
      'sk-proj*************cdef',
    )
    expect(obfuscateString('4242 4242 4242 1234', { keepFirst: 0, keepLast: 4, keepSpaces: true })).toBe(
      '**** **** **** 1234',
    )
  })

  it('规范化邮箱地址（Gmail 去点、去 +alias 与 googlemail 归一化）', () => {
    const res = normalizeEmail('  J.Doe+newsletter@GoogleMail.com  ')
    expect(res.valid).toBe(true)
    expect(res.normalized).toBe('jdoe@gmail.com')

    const nonGmail = normalizeEmail('Alice.Smith+work@Example.COM')
    expect(nonGmail.normalized).toBe('alice.smith@example.com')
  })
})

describe('dockerRunToCompose', () => {
  it('正确解析多行 docker run 命令并生成 compose YAML', () => {
    const cmd = `docker run -dit --name my-nginx \\
      -p 8080:80 -p 8443:443 \\
      -v ./html:/usr/share/nginx/html:ro \\
      -e "TZ=Asia/Shanghai" \\
      --restart unless-stopped \\
      --network frontend \\
      nginx:alpine nginx -g "daemon off;"`

    expect(tokenizeShellCommand(cmd).length).toBeGreaterThan(10)
    const res = dockerRunToCompose(cmd)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.serviceName).toBe('my-nginx')
    expect(res.value.yaml).toContain('image: nginx:alpine')
    expect(res.value.yaml).toContain('container_name: my-nginx')
    expect(res.value.yaml).toContain('8080:80')
    expect(res.value.yaml).toContain('TZ=Asia/Shanghai')
    expect(res.value.yaml).toContain('restart: unless-stopped')
    expect(res.value.yaml).toContain('stdin_open: true')
    expect(res.value.yaml).toContain('tty: true')
    expect(res.value.yaml).toContain('external: true')
  })
})
