import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'keycode-info',
  name: '键盘 KeyCode 检测',
  nameEn: 'Keycode Info',
  description: '实时捕获键盘事件，查看 event.key、event.code、keyCode、location 及修饰键状态，支持最近按键历史记录',
  category: 'devops',
  tags: ['keycode', 'keyboard', 'event', 'javascript', 'frontend'],
  keywords: ['按键检测', 'KeyCode', '键盘事件', 'event.code', 'event.key'],
  icon: 'Terminal',
}
