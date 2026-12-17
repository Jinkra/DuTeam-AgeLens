/** 关怀模式（大字 + 高对比 + 无动画），本站自身先做到适老化 */
import { ref } from 'vue'

const KEY = 'agelens_care_mode'
export const careMode = ref(typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1')

function apply() { document.documentElement.classList.toggle('care-mode', careMode.value) }
if (typeof document !== 'undefined') apply()

export function toggleCareMode() {
  careMode.value = !careMode.value
  try { localStorage.setItem(KEY, careMode.value ? '1' : '0') } catch { /* 隐私模式下忽略 */ }
  apply()
}
