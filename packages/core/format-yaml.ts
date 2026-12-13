import { Result } from './common'
import * as jsYaml from 'js-yaml'

export function yamlToJson(yaml: string): Result<string> {
  try {
    const parsed = jsYaml.load(yaml)
    return { ok: true, value: JSON.stringify(parsed, null, 2) }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export function jsonToYaml(json: string): Result<string> {
  try {
    const parsed = JSON.parse(json)
    const yaml = jsYaml.dump(parsed, { indent: 2, lineWidth: -1 })
    return { ok: true, value: yaml }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export interface FormatYamlOptions {
  indent?: number
  sortKeys?: boolean
  lineWidth?: number
  quotingType?: "'" | '"'
  flowLevel?: number
}

export function formatYaml(yaml: string, options: FormatYamlOptions = {}): Result<string> {
  if (!yaml.trim()) return { ok: true, value: '' }
  try {
    const docs = jsYaml.loadAll(yaml)
    const dumpOpts: jsYaml.DumpOptions = {
      indent: options.indent ?? 2,
      sortKeys: options.sortKeys ?? false,
      lineWidth: options.lineWidth ?? -1,
      quotingType: options.quotingType ?? "'",
      flowLevel: options.flowLevel ?? -1,
      noRefs: true,
    }
    const formatted = docs
      .map((doc) => jsYaml.dump(doc, dumpOpts).trimEnd())
      .join('\n---\n')
    return { ok: true, value: formatted }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}
