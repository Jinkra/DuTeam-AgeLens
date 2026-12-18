<script setup>
defineProps({id:String})
</script>
<template>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle v-if="id==='presbyopia'" cx="75" cy="23" r="16" fill="#93a8c9"/>
    <path fill="#91a6c2" d="M18 60C4 15 35 5 53 8S91 30 80 61Z"/>
    <path :fill="id==='tremor' ? '#2871cb' : id==='novice' ? '#35665d' : id==='cautious' ? '#17355c' : '#ffb82f'" d="M7 110Q8 80 40 78H60Q92 81 93 110"/>
    <path fill="#e99672" d="M39 67V81Q49 95 61 81L60 67Z"/>
    <g fill="#ffcfaa">
      <circle cx="20" cy="56" r="8"/><circle cx="80" cy="56" r="8"/>
      <path d="M21 49Q18 17 48 17Q81 17 79 54Q78 80 50 80Q21 80 21 49"/>
    </g>
    <path v-if="id==='tremor' || id==='cautious'" fill="#e6eef9" d="M18 55Q0 14 35 11Q59 -4 76 17Q91 18 80 56L71 29Q45 43 31 30Z"/>
    <path v-else fill="#e6eef9" d="M19 50Q6 26 25 20Q30 2 56 8Q89 6 82 49Q69 42 61 25Q50 46 19 50"/>
    <path d="M29 47l9 -3m24 0l9 3" stroke="#78645b" stroke-width="2" stroke-linecap="round" fill="none"/>
    <path d="M50 53l-3 8h5" fill="none" stroke="#e99672" stroke-width="2"/>
    <path d="M31 55q4 -5 8 0m22 0q4 -5 8 0" fill="none" stroke="#102c50" stroke-linecap="round" stroke-width="2.2"/>
    <path d="M41 66Q50 77 59 66Z" fill="#fff" stroke="#b25849" stroke-width="1.6" stroke-linejoin="round"/>
    <g v-if="id!=='tremor'" stroke="#102c50" fill="none" stroke-width="2.2">
      <circle cx="35" cy="53" r="11"/><circle cx="65" cy="53" r="11"/><path d="M46 52Q50 50 54 52M76 53l6 -2M24 53l-6 -2"/>
    </g>
    <path v-if="id==='cautious'" d="M37 66q6 -6 13 -3q7 -3 13 3q-6 3 -13 0q-7 3 -13 0" fill="#9aaac4"/>
    <g fill="#f68f76" opacity=".64"><ellipse cx="30" cy="64" rx="5" ry="2.5"/><ellipse cx="70" cy="64" rx="5" ry="2.5"/></g>
  </svg>
</template>
