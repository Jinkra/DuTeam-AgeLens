<script setup>
import ElderPortrait from './ElderPortrait.vue'
</script>
<template>
  <svg viewBox="0 0 340 245" aria-hidden="true" class="phone-scene">
    <circle cx="191" cy="170" r="130" fill="#bddcff"/>
    <circle cx="191" cy="170" r="142" stroke="white" stroke-width="1.3" fill="none" stroke-dasharray="5 6"/>
    <path d="M310 55V79M298 67h24M58 153v24m-12 -12h24" stroke="#ffb82f" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(68 65) rotate(10 70 70)">
      <path d="M18 220V135Q22 102 65 102Q111 102 118 141L130 219" fill="#ffb82f"/>
      <ElderPortrait id="presbyopia" width="136" height="136" />
    </g>
    <g transform="translate(165 43) rotate(-10 70 70)">
      <path d="M11 222V150Q17 103 75 104Q144 106 142 221" fill="#2871cb"/>
      <ElderPortrait id="tremor" width="150" height="150" />
      <path d="M105 155L116 199" stroke="#1958b4" stroke-width="3" fill="none"/>
    </g>
    <g transform="rotate(-9 175 210)">
      <rect x="143" y="158" width="62" height="103" rx="10" fill="#112e55"/>
      <rect x="147" y="158" width="60" height="100" rx="10" fill="#1f416c"/>
      <circle cx="158" cy="171" r="6" fill="#112e55" stroke="#9ac5f8" stroke-width="2"/>
      <path d="M119 245L123 227Q114 196 148 196Q167 196 153 206L143 209Q169 208 150 221Q166 226 148 233L141 251M243 247L234 226Q237 194 209 198Q178 199 213 210Q184 212 212 222Q195 224 214 238L223 251" fill="#ffcfaa"/>
    </g>
    <g class="phone-zoom">
      <path d="M18 30Q18 17 31 17H91Q104 17 104 30V68Q104 81 89 81H85L91 96L66 81H31Q18 81 18 68Z" fill="#0959bd"/>
      <path d="M39 63L52 34L65 63M44 54H60M71 44H87M79 36V52" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>
</template>
<style scoped>
.phone-zoom{animation:phone-zoom 4s ease-in-out infinite;transform-origin:70px 95px}
@keyframes phone-zoom{50%{transform:translateY(-5px) rotate(-4deg)}}
</style>
