import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Camera,
  Video,
  Square,
  Download,
  FlipHorizontal2,
  Power,
  AlertCircle,
  Trash2,
} from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

interface MediaCapture {
  id: number
  type: 'photo' | 'video'
  url: string
  filename: string
  createdAt: string
}

function pickSupportedVideoMime(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ]
  if (typeof MediaRecorder === 'undefined') return ''
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
}

export default function CameraRecorder() {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState('')
  const [active, setActive] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordSec, setRecordSec] = useState(0)
  const [mirror, setMirror] = useState(true)
  const [withAudio, setWithAudio] = useState(false)
  const [captures, setCaptures] = useState<MediaCapture[]>([])
  const [error, setError] = useState('')

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const capturesRef = useRef<MediaCapture[]>([])
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  capturesRef.current = captures

  const stopStream = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setActive(false)
    setRecording(false)
    setRecordSec(0)
  }, [])

  useEffect(() => {
    return () => {
      stopStream()
      capturesRef.current.forEach((c) => URL.revokeObjectURL(c.url))
    }
  }, [stopStream])

  const startCamera = useCallback(
    async (deviceId = selectedDeviceId) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('当前浏览器不支持摄像头 API（请使用 HTTPS 或 localhost 访问）')
        return
      }
      addRecentTool(meta.id)
      setError('')
      stopStream()

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId } } : true,
          audio: withAudio,
        })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => undefined)
        }
        setActive(true)

        const all = await navigator.mediaDevices.enumerateDevices()
        const cams = all.filter((d) => d.kind === 'videoinput')
        setDevices(cams)
        if (!deviceId && cams[0]) setSelectedDeviceId(cams[0].deviceId)
      } catch (e: unknown) {
        setError(e instanceof Error ? `无法打开摄像头：${e.message}` : '无法获取摄像头权限')
      }
    },
    [selectedDeviceId, withAudio, stopStream, addRecentTool],
  )

  const takePhoto = () => {
    const video = videoRef.current
    if (!video || !active) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (mirror) {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      setCaptures((prev) => [
        {
          id: Date.now(),
          type: 'photo',
          url,
          filename: `photo-${Date.now()}.png`,
          createdAt: new Date().toLocaleTimeString('zh-CN'),
        },
        ...prev,
      ])
    }, 'image/png')
  }

  const toggleRecording = () => {
    if (recording) {
      recorderRef.current?.stop()
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setRecording(false)
      return
    }

    const stream = streamRef.current
    if (!stream || typeof MediaRecorder === 'undefined') {
      setError('当前浏览器不支持 MediaRecorder 视频录制')
      return
    }

    const mimeType = pickSupportedVideoMime()
    chunksRef.current = []
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data)
    }
    recorder.onstop = () => {
      const finalMime = recorder.mimeType || mimeType || 'video/webm'
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm'
      const blob = new Blob(chunksRef.current, { type: finalMime })
      const url = URL.createObjectURL(blob)
      setCaptures((prev) => [
        {
          id: Date.now(),
          type: 'video',
          url,
          filename: `video-${Date.now()}.${ext}`,
          createdAt: new Date().toLocaleTimeString('zh-CN'),
        },
        ...prev,
      ])
    }

    recorderRef.current = recorder
    recorder.start()
    setRecordSec(0)
    setRecording(true)
    timerRef.current = window.setInterval(() => setRecordSec((s) => s + 1), 1000)
  }

  const removeCapture = (id: number) => {
    setCaptures((prev) => {
      const target = prev.find((c) => c.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((c) => c.id !== id)
    })
  }

  const reset = () => {
    stopStream()
    captures.forEach((c) => URL.revokeObjectURL(c.url))
    setCaptures([])
    setError('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset}>
      <div className="flex flex-col gap-4 max-w-4xl">
        <div className="flex items-center gap-2.5 flex-wrap">
          {!active ? (
            <button onClick={() => void startCamera()} className="btn-primary">
              <Camera className="w-4 h-4" />
              开启摄像头
            </button>
          ) : (
            <>
              <button onClick={takePhoto} className="btn-primary">
                <Camera className="w-4 h-4" />
                拍照
              </button>
              <button
                onClick={toggleRecording}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                  recording
                    ? 'bg-rose-500 text-white hover:bg-rose-600'
                    : 'bg-bg-surface border border-border-base text-text-primary hover:border-accent'
                }`}
              >
                {recording ? <Square className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                {recording ? `停止录制 (${recordSec}s)` : '开始录像'}
              </button>
              <button onClick={stopStream} className="btn-ghost text-xs">
                <Power className="w-4 h-4" />
                关闭镜头
              </button>
            </>
          )}

          {devices.length > 1 && (
            <select
              value={selectedDeviceId}
              onChange={(e) => {
                setSelectedDeviceId(e.target.value)
                if (active) void startCamera(e.target.value)
              }}
              className="px-2.5 py-2 rounded-lg bg-bg-surface border border-border-base text-xs text-text-primary"
            >
              {devices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `摄像头 #${i + 1}`}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-3 ml-auto text-xs text-text-secondary">
            <button
              onClick={() => setMirror((m) => !m)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors ${
                mirror ? 'border-accent text-accent bg-accent/10' : 'border-border-base bg-bg-surface'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              镜像预览
            </button>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={withAudio}
                disabled={active}
                onChange={(e) => setWithAudio(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-accent"
              />
              录制麦克风
            </label>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* 预览画面 */}
        <div className="relative rounded-2xl bg-black/80 border border-border-base overflow-hidden aspect-video flex items-center justify-center">
          <video
            ref={videoRef}
            muted
            playsInline
            className={`w-full h-full object-contain ${mirror ? '-scale-x-100' : ''} ${active ? '' : 'hidden'}`}
          />
          {!active && (
            <div className="text-center text-xs text-text-muted px-4">
              点击上方「开启摄像头」授权本地设备预览；所有照片与视频均在本地生成，不会上传。
            </div>
          )}
          {recording && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-rose-500/90 text-white text-xs font-mono flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              REC {recordSec}s
            </div>
          )}
        </div>

        {/* 拍摄/录制列表 */}
        {captures.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {captures.map((item) => (
              <div key={item.id} className="rounded-xl bg-bg-surface border border-border-base overflow-hidden flex flex-col">
                {item.type === 'photo' ? (
                  <img src={item.url} alt={item.filename} className="w-full aspect-video object-contain bg-black" />
                ) : (
                  <video src={item.url} controls className="w-full aspect-video bg-black" />
                )}
                <div className="p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-text-secondary truncate">
                    {item.filename} ({item.createdAt})
                  </span>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <a
                      href={item.url}
                      download={item.filename}
                      className="btn-primary py-1 px-2.5 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      下载
                    </a>
                    <button
                      onClick={() => removeCapture(item.id)}
                      className="p-1.5 rounded-lg text-text-muted hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
