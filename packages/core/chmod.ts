import type { Result } from './common'

export interface RolePerm {
  read: boolean
  write: boolean
  execute: boolean
}

export interface ChmodState {
  owner: RolePerm
  group: RolePerm
  others: RolePerm
  suid: boolean
  sgid: boolean
  sticky: boolean
}

export interface ChmodSummary {
  octal3: string
  octal4: string
  symbolic: string
  command: string
}

function roleToDigit(role: RolePerm): number {
  return (role.read ? 4 : 0) + (role.write ? 2 : 0) + (role.execute ? 1 : 0)
}

function digitToRole(d: number): RolePerm {
  return {
    read: (d & 4) !== 0,
    write: (d & 2) !== 0,
    execute: (d & 1) !== 0,
  }
}

function roleToSymbolic(role: RolePerm, specialBit: boolean, lowerChar: string, upperChar: string): string {
  const r = role.read ? 'r' : '-'
  const w = role.write ? 'w' : '-'
  let x = role.execute ? 'x' : '-'
  if (specialBit) {
    x = role.execute ? lowerChar : upperChar
  }
  return `${r}${w}${x}`
}

/** 将权限位状态转换为八进制、符号表示与 chmod 命令 */
export function formatChmod(state: ChmodState, targetPath = 'path/to/file', recursive = false): ChmodSummary {
  const special = (state.suid ? 4 : 0) + (state.sgid ? 2 : 0) + (state.sticky ? 1 : 0)
  const o = roleToDigit(state.owner)
  const g = roleToDigit(state.group)
  const t = roleToDigit(state.others)

  const octal3 = `${o}${g}${t}`
  const octal4 = `${special}${octal3}`
  const symbolic =
    roleToSymbolic(state.owner, state.suid, 's', 'S') +
    roleToSymbolic(state.group, state.sgid, 's', 'S') +
    roleToSymbolic(state.others, state.sticky, 't', 'T')

  const mode = special > 0 ? octal4 : octal3
  const flag = recursive ? '-R ' : ''
  const cleanTarget = targetPath.trim() || 'path/to/file'

  return {
    octal3,
    octal4,
    symbolic,
    command: `chmod ${flag}${mode} ${cleanTarget}`,
  }
}

/** 解析 3 位或 4 位八进制权限（如 755 / 0644 / 4755） */
export function parseChmodOctal(input: string): Result<ChmodState> {
  const trimmed = input.trim()
  if (!/^[0-7]{3,4}$/.test(trimmed)) {
    return { ok: false, error: '请输入 3 位或 4 位八进制数字（0-7），例如 755 或 0644' }
  }

  const padded = trimmed.length === 3 ? `0${trimmed}` : trimmed
  const [special, o, g, t] = padded.split('').map((c) => parseInt(c, 8))

  return {
    ok: true,
    value: {
      owner: digitToRole(o),
      group: digitToRole(g),
      others: digitToRole(t),
      suid: (special & 4) !== 0,
      sgid: (special & 2) !== 0,
      sticky: (special & 1) !== 0,
    },
  }
}

/** 解析 9 位或 10 位符号权限（如 rwxr-xr-x / -rw-r--r-- / rwsr-xr-t） */
export function parseChmodSymbolic(input: string): Result<ChmodState> {
  const trimmed = input.trim()
  const raw = trimmed.length === 10 && /^[-dlcbps]/.test(trimmed) ? trimmed.slice(1) : trimmed
  if (raw.length !== 9) {
    return { ok: false, error: '符号表示需为 9 位（如 rwxr-xr-x）或带文件类型的 10 位（如 -rw-r--r--）' }
  }

  const valid =
    /^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(raw)
  if (!valid) {
    return { ok: false, error: '符号权限格式不合法（支持 r w x s S t T -）' }
  }

  return {
    ok: true,
    value: {
      owner: {
        read: raw[0] === 'r',
        write: raw[1] === 'w',
        execute: raw[2] === 'x' || raw[2] === 's',
      },
      group: {
        read: raw[3] === 'r',
        write: raw[4] === 'w',
        execute: raw[5] === 'x' || raw[5] === 's',
      },
      others: {
        read: raw[6] === 'r',
        write: raw[7] === 'w',
        execute: raw[8] === 'x' || raw[8] === 't',
      },
      suid: raw[2] === 's' || raw[2] === 'S',
      sgid: raw[5] === 's' || raw[5] === 'S',
      sticky: raw[8] === 't' || raw[8] === 'T',
    },
  }
}
