<script setup>
import { ChevronRight, FolderKanban } from 'lucide-vue-next'
defineProps({project:Object,active:String})
defineEmits(['navigate'])
const labels = {review:'智能评审',analysis:'迭代分析',site:'多页巡检',coach:'长者模拟',remediate:'一键整改'}
</script>
<template>
  <nav v-if="project" class="bench-path" aria-label="项目工具">
    <button title="返回项目空间" @click="$emit('navigate','projects')"><FolderKanban :size="16"/>{{ project.name }}</button><ChevronRight :size="15"/>
    <button v-for="(label,key) in labels" :key="key" :aria-current="active===key?'page':null" @click="$emit('navigate',key)">{{ label }}</button>
  </nav>
</template>
<style scoped>
.bench-path {display:none}
@media(max-width:980px){
  .bench-path {display:flex;overflow:auto;align-items:center;gap:4px;background:white;border-bottom:1px solid var(--line);padding:6px 10px;color:var(--muted)}
  .bench-path button{display:flex;gap:7px;align-items:center;white-space:nowrap;border:none;border-radius:8px;background:none;color:inherit;padding:8px 10px;font-size:13px}
  .bench-path [aria-current]{background:var(--brand-50);color:var(--blue);font-weight:650}
}
</style>
