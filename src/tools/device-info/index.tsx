import { useState, useEffect, useMemo } from 'react'
import { Copy, Check, RefreshCw } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { meta } from './meta'

interface DeviceSnapshot {
  screen: Record<string, string>
  browser: Record<string, string>
  hardware: Record<string, string>
}

function collectDeviceInfo(): DeviceSnapshot {
  const nav = navigator
  const scr = window.screen
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown'
  const deviceMemory = (nav as Navigator & { deviceMemory?: number }).deviceMemory

  return {
    screen: {
      屏幕分辨率: `${scr.width} × ${scr.height}`,
      可用屏幕区域: `${scr.availWidth} × ${scr.availHeight}`,
      当前视口尺寸: `${window.innerWidth} × ${window.innerHeight}`,
      设备像素比_DPR: String(window.devicePixelRatio || 1),
      色彩深度: `${scr.colorDepth} bit`,
      屏幕方向: scr.orientation?.type ?? 'Unknown',
      系统深色模式: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? '是 (Dark)' : '否 (Light)',
    },
    hardware: {
      逻辑_CPU_核数: nav.hardwareConcurrency ? `${nav.hardwareConcurrency} 核` : '不可用',
      设备内存估算: deviceMemory ? `${deviceMemory} GB` : '浏览器未公开',
      最大触控点数: String(nav.maxTouchPoints ?? 0),
      平台标识: nav.platform || 'Unknown',
      网络在线状态: nav.onLine ? '在线' : '离线',
    },
    browser: {
      首选语言: nav.language || 'Unknown',
      语言列表: (nav.languages ?? []).join(', ') || 'Unknown',
      系统时区: tz,
      Cookie_启用: nav.cookieEnabled ? '是' : '否',
      User_Agent: nav.userAgent,
    },
  }
}

export default function DeviceInfoTool() {
  const [info, setInfo] = useState<DeviceSnapshot>(collectDeviceInfo)
  const addRecentTool = useAppStore((s) => s.addRecentTool)
  const { copy, copied } = useClipboard()

  useEffect(() => {
    addRecentTool(meta.id)
    const onResize = () => setInfo(collectDeviceInfo())
    window.addEventListener('resize', onResize)
    window.addEventListener('online', onResize)
    window.addEventListener('offline', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('online', onResize)
      window.removeEventListener('offline', onResize)
    }
  }, [addRecentTool])

  const jsonReport = useMemo(() => JSON.stringify(info, null, 2), [info])

  const sections: Array<{ title: string; entries: Record<string, string> }> = [
    { title: '屏幕与视口', entries: info.screen },
    { title: '硬件与环境', entries: info.hardware },
    { title: '浏览器与地区', entries: info.browser },
  ]

  return (
    <ToolLayout meta={meta} outputValue={jsonReport}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setInfo(collectDeviceInfo())} className="btn-ghost text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            刷新检测
          </button>
          <button onClick={() => void copy(jsonReport)} className="btn-primary text-xs">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '已复制 JSON 报告' : '复制完整 JSON 报告'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {sections.map((section) => (
            <div
              key={section.title}
              className="rounded-xl bg-bg-surface border border-border-base p-4 flex flex-col gap-3"
            >
              <div className="text-xs font-semibold text-accent uppercase tracking-wider">
                {section.title}
              </div>
              <div className="flex flex-col gap-2.5">
                {Object.entries(section.entries).map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-0.5 pb-2 border-b border-border-base/60 last:border-none last:pb-0">
                    <span className="text-[11px] text-text-muted">{k.replace(/_/g, ' ')}</span>
                    <span className="font-mono text-xs text-text-primary break-all">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ToolLayout>
  )
}
