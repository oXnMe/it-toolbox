import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'camera-recorder',
  name: '摄像头拍照 / 录像',
  nameEn: 'Camera Recorder',
  description: '调用本地摄像头实时预览、拍照截图（PNG）与录制视频（WebM/MP4），支持镜头切换、镜像预览与本地下载',
  category: 'image',
  tags: ['camera', 'webcam', 'recorder', 'photo', 'video', 'media'],
  keywords: ['摄像头', '拍照', '录像', 'MediaRecorder', '视频录制'],
  icon: 'Camera',
}
