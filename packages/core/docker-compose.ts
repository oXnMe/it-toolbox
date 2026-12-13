import * as jsYaml from 'js-yaml'
import type { Result } from './common'

export interface DockerComposeResult {
  yaml: string
  serviceName: string
  warnings: string[]
}

/** 模拟 POSIX Shell 分词（处理反斜杠续行、单引号、双引号与转义） */
export function tokenizeShellCommand(raw: string): string[] {
  const joined = raw.replace(/\\\r?\n/g, ' ').trim()
  const tokens: string[] = []
  let current = ''
  let quote: "'" | '"' | null = null
  let inToken = false

  for (let i = 0; i < joined.length; i++) {
    const ch = joined[i]
    if (quote === "'") {
      if (ch === "'") quote = null
      else current += ch
      continue
    }
    if (quote === '"') {
      if (ch === '\\' && i + 1 < joined.length) {
        current += joined[++i]
      } else if (ch === '"') {
        quote = null
      } else {
        current += ch
      }
      continue
    }
    if (ch === '\\' && i + 1 < joined.length) {
      inToken = true
      current += joined[++i]
    } else if (ch === "'" || ch === '"') {
      inToken = true
      quote = ch
    } else if (/\s/.test(ch)) {
      if (inToken) {
        tokens.push(current)
        current = ''
        inToken = false
      }
    } else {
      inToken = true
      current += ch
    }
  }

  if (inToken) tokens.push(current)
  return tokens
}

function deriveServiceName(image: string): string {
  const withoutTag = image.split(':')[0]
  const lastSegment = withoutTag.split('/').pop() ?? 'app'
  const cleaned = lastSegment.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
  return cleaned || 'app'
}

const VALUE_FLAGS = new Set([
  '-p', '--publish',
  '-v', '--volume', '--mount',
  '-e', '--env', '--env-file',
  '--name', '--restart',
  '--network', '--net',
  '-u', '--user',
  '-w', '--workdir',
  '--entrypoint',
  '-h', '--hostname',
  '-l', '--label',
  '--add-host', '--dns',
  '--cap-add', '--cap-drop',
  '--device', '--tmpfs',
  '-m', '--memory', '--cpus',
  '--log-driver', '--log-opt',
  '--shm-size', '--pull',
  '--platform', '--pid', '--ipc',
])

const BOOL_FLAGS = new Set([
  '-d', '--detach',
  '-i', '--interactive',
  '-t', '--tty',
  '--rm', '--privileged',
  '--read-only', '--init',
])

/** 将 docker run 命令转换为 docker-compose.yml（Compose Spec 格式） */
export function dockerRunToCompose(command: string): Result<DockerComposeResult> {
  const tokens = tokenizeShellCommand(command)
  if (tokens.length === 0) {
    return { ok: false, error: '请输入 docker run 命令' }
  }

  let idx = 0
  if (tokens[idx] === 'sudo') idx++
  if (tokens[idx] === 'docker' || tokens[idx] === 'podman') idx++
  if (tokens[idx] === 'container') idx++
  if (tokens[idx] === 'run') idx++

  if (idx >= tokens.length) {
    return { ok: false, error: '命令缺少镜像名称，例如：docker run -p 8080:80 nginx:alpine' }
  }

  const service: Record<string, unknown> = {}
  const ports: string[] = []
  const volumes: string[] = []
  const environment: string[] = []
  const envFile: string[] = []
  const labels: string[] = []
  const extraHosts: string[] = []
  const dns: string[] = []
  const capAdd: string[] = []
  const capDrop: string[] = []
  const devices: string[] = []
  const tmpfs: string[] = []
  const logOpt: Record<string, string> = {}
  const networks: string[] = []
  const warnings: string[] = []

  let containerName = ''
  let image = ''
  let logDriver = ''
  const cmdArgs: string[] = []

  const takeNext = (flag: string, inlineVal?: string): string | null => {
    if (inlineVal !== undefined) return inlineVal
    if (idx + 1 < tokens.length) return tokens[++idx]
    warnings.push(`参数 ${flag} 缺少值，已忽略`)
    return null
  }

  const applyFlag = (flag: string, inlineVal?: string) => {
    switch (flag) {
      case '-d':
      case '--detach':
      case '--rm':
        break
      case '-i':
      case '--interactive':
        service.stdin_open = true
        break
      case '-t':
      case '--tty':
        service.tty = true
        break
      case '--privileged':
        service.privileged = true
        break
      case '--read-only':
        service.read_only = true
        break
      case '--init':
        service.init = true
        break
      case '--name': {
        const val = takeNext(flag, inlineVal)
        if (val) {
          containerName = val
          service.container_name = val
        }
        break
      }
      case '-p':
      case '--publish': {
        const val = takeNext(flag, inlineVal)
        if (val) ports.push(val)
        break
      }
      case '-v':
      case '--volume': {
        const val = takeNext(flag, inlineVal)
        if (val) volumes.push(val)
        break
      }
      case '-e':
      case '--env': {
        const val = takeNext(flag, inlineVal)
        if (val) environment.push(val)
        break
      }
      case '--env-file': {
        const val = takeNext(flag, inlineVal)
        if (val) envFile.push(val)
        break
      }
      case '--restart': {
        const val = takeNext(flag, inlineVal)
        if (val) service.restart = val
        break
      }
      case '--network':
      case '--net': {
        const val = takeNext(flag, inlineVal)
        if (val) {
          if (val === 'host' || val === 'none' || val.startsWith('container:')) {
            service.network_mode = val
          } else {
            networks.push(val)
          }
        }
        break
      }
      case '-u':
      case '--user': {
        const val = takeNext(flag, inlineVal)
        if (val) service.user = val
        break
      }
      case '-w':
      case '--workdir': {
        const val = takeNext(flag, inlineVal)
        if (val) service.working_dir = val
        break
      }
      case '--entrypoint': {
        const val = takeNext(flag, inlineVal)
        if (val) service.entrypoint = val
        break
      }
      case '-h':
      case '--hostname': {
        const val = takeNext(flag, inlineVal)
        if (val) service.hostname = val
        break
      }
      case '-l':
      case '--label': {
        const val = takeNext(flag, inlineVal)
        if (val) labels.push(val)
        break
      }
      case '--add-host': {
        const val = takeNext(flag, inlineVal)
        if (val) extraHosts.push(val)
        break
      }
      case '--dns': {
        const val = takeNext(flag, inlineVal)
        if (val) dns.push(val)
        break
      }
      case '--cap-add': {
        const val = takeNext(flag, inlineVal)
        if (val) capAdd.push(val)
        break
      }
      case '--cap-drop': {
        const val = takeNext(flag, inlineVal)
        if (val) capDrop.push(val)
        break
      }
      case '--device': {
        const val = takeNext(flag, inlineVal)
        if (val) devices.push(val)
        break
      }
      case '--tmpfs': {
        const val = takeNext(flag, inlineVal)
        if (val) tmpfs.push(val)
        break
      }
      case '-m':
      case '--memory': {
        const val = takeNext(flag, inlineVal)
        if (val) service.mem_limit = val
        break
      }
      case '--cpus': {
        const val = takeNext(flag, inlineVal)
        if (val) service.cpus = Number.isFinite(Number(val)) ? Number(val) : val
        break
      }
      case '--shm-size': {
        const val = takeNext(flag, inlineVal)
        if (val) service.shm_size = val
        break
      }
      case '--platform': {
        const val = takeNext(flag, inlineVal)
        if (val) service.platform = val
        break
      }
      case '--pull': {
        const val = takeNext(flag, inlineVal)
        if (val) service.pull_policy = val
        break
      }
      case '--pid': {
        const val = takeNext(flag, inlineVal)
        if (val) service.pid = val
        break
      }
      case '--ipc': {
        const val = takeNext(flag, inlineVal)
        if (val) service.ipc = val
        break
      }
      case '--log-driver': {
        const val = takeNext(flag, inlineVal)
        if (val) logDriver = val
        break
      }
      case '--log-opt': {
        const val = takeNext(flag, inlineVal)
        if (val) {
          const eq = val.indexOf('=')
          if (eq > 0) logOpt[val.slice(0, eq)] = val.slice(eq + 1)
        }
        break
      }
      default: {
        warnings.push(`暂未自动映射参数：${flag}`)
        if (inlineVal === undefined && !BOOL_FLAGS.has(flag) && idx + 1 < tokens.length && !tokens[idx + 1].startsWith('-')) {
          idx++
        }
      }
    }
  }

  for (; idx < tokens.length; idx++) {
    const token = tokens[idx]
    if (image) {
      cmdArgs.push(token)
      continue
    }

    if (token === '--') {
      if (idx + 1 < tokens.length) image = tokens[++idx]
      continue
    }

    if (token.startsWith('--')) {
      const eq = token.indexOf('=')
      if (eq !== -1) {
        applyFlag(token.slice(0, eq), token.slice(eq + 1))
      } else {
        applyFlag(token)
      }
      continue
    }

    if (token.startsWith('-') && token.length > 1) {
      // 处理合并短参数如 -dit 或 -it
      if (token.length > 2 && !VALUE_FLAGS.has(token) && /^-[dit]+$/.test(token)) {
        for (const ch of token.slice(1)) {
          applyFlag(`-${ch}`)
        }
      } else {
        applyFlag(token)
      }
      continue
    }

    image = token
  }

  if (!image) {
    return { ok: false, error: '未检测到 Docker 镜像名，请检查命令格式' }
  }

  const orderedService: Record<string, unknown> = { image }
  if (service.container_name) orderedService.container_name = service.container_name
  if (service.restart) orderedService.restart = service.restart
  if (service.platform) orderedService.platform = service.platform
  if (service.pull_policy) orderedService.pull_policy = service.pull_policy
  if (ports.length) orderedService.ports = ports
  if (volumes.length) orderedService.volumes = volumes
  if (environment.length) orderedService.environment = environment
  if (envFile.length) orderedService.env_file = envFile.length === 1 ? envFile[0] : envFile
  if (service.network_mode) orderedService.network_mode = service.network_mode
  if (networks.length) orderedService.networks = networks
  if (service.user) orderedService.user = service.user
  if (service.working_dir) orderedService.working_dir = service.working_dir
  if (service.hostname) orderedService.hostname = service.hostname
  if (service.entrypoint) orderedService.entrypoint = service.entrypoint
  if (cmdArgs.length) orderedService.command = cmdArgs.length === 1 ? cmdArgs[0] : cmdArgs.join(' ')
  if (labels.length) orderedService.labels = labels
  if (extraHosts.length) orderedService.extra_hosts = extraHosts
  if (dns.length) orderedService.dns = dns
  if (capAdd.length) orderedService.cap_add = capAdd
  if (capDrop.length) orderedService.cap_drop = capDrop
  if (devices.length) orderedService.devices = devices
  if (tmpfs.length) orderedService.tmpfs = tmpfs
  if (service.mem_limit) orderedService.mem_limit = service.mem_limit
  if (service.cpus) orderedService.cpus = service.cpus
  if (service.shm_size) orderedService.shm_size = service.shm_size
  if (service.pid) orderedService.pid = service.pid
  if (service.ipc) orderedService.ipc = service.ipc
  if (service.privileged) orderedService.privileged = true
  if (service.read_only) orderedService.read_only = true
  if (service.init) orderedService.init = true
  if (service.stdin_open) orderedService.stdin_open = true
  if (service.tty) orderedService.tty = true
  if (logDriver || Object.keys(logOpt).length > 0) {
    const logging: Record<string, unknown> = {}
    if (logDriver) logging.driver = logDriver
    if (Object.keys(logOpt).length > 0) logging.options = logOpt
    orderedService.logging = logging
  }

  const serviceName = containerName
    ? containerName.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
    : deriveServiceName(image)

  const doc: Record<string, unknown> = {
    services: {
      [serviceName]: orderedService,
    },
  }

  if (networks.length > 0) {
    const netMap: Record<string, Record<string, boolean>> = {}
    for (const net of networks) {
      netMap[net] = { external: true }
    }
    doc.networks = netMap
  }

  const yaml = jsYaml.dump(doc, { indent: 2, lineWidth: -1, noRefs: true })
  return {
    ok: true,
    value: { yaml, serviceName, warnings },
  }
}
