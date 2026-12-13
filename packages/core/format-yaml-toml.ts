import * as jsYaml from 'js-yaml'
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml'
import type { Result } from './common'

/** 将 YAML 转换为 TOML（TOML 根节点必须为对象/表） */
export function yamlToToml(yaml: string): Result<string> {
  if (!yaml.trim()) return { ok: true, value: '' }
  try {
    const parsed = jsYaml.load(yaml)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, error: 'TOML 根节点必须为键值对象（Table），不支持纯数组或标量' }
    }
    return { ok: true, value: stringifyToml(parsed as Record<string, unknown>) }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/** 将 TOML 转换为 YAML */
export function tomlToYaml(toml: string, indent = 2): Result<string> {
  if (!toml.trim()) return { ok: true, value: '' }
  try {
    const parsed = parseToml(toml)
    const yaml = jsYaml.dump(parsed, { indent, lineWidth: -1, noRefs: true })
    return { ok: true, value: yaml }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}
