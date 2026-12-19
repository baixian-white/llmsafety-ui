<script setup lang="ts">
import type { CampusCase } from './catalog'
defineProps<{ id: CampusCase }>()
</script>

<template>
  <svg viewBox="0 0 214 122" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="campus-violet" x1="0" y1="0" x2=".8" y2="1">
        <stop stop-color="#ba94ff"/><stop offset="1" stop-color="#7840da"/>
      </linearGradient>
      <linearGradient id="campus-paper" x1=".65" y1="0" x2=".2" y2="1">
        <stop stop-color="white"/><stop offset="1" stop-color="#e9ecff"/>
      </linearGradient>
    </defs>
    <circle cx="117" cy="81" r="74" fill="#9f6af6" opacity=".11"/>
    <ellipse cx="113" cy="109" rx="83" ry="10" fill="#6732c4" opacity=".13"/>
    <path d="M36 79C-24 48 152 3 194 38c32 26-51 59-83 64" stroke="#fff" stroke-width="1.7" stroke-dasharray="5 4" opacity=".86"/>
    <g v-if="id === 'grades'">
      <g transform="rotate(10 130 64)">
        <rect x="94" y="12" width="78" height="96" rx="9" fill="#7040ce"/>
        <rect x="91" y="9" width="78" height="96" rx="9" fill="url(#campus-violet)"/>
        <rect x="98" y="16" width="64" height="82" rx="5" fill="url(#campus-paper)"/>
        <rect x="113" y="6" width="34" height="13" rx="5" fill="#ffbe59"/>
        <path d="M109 32h28m-28 10h40m-40 10h35m-35 10h20" stroke="#ad8aef" stroke-width="4" stroke-linecap="round"/>
        <circle cx="143" cy="79" r="12" fill="#28bea4"/>
        <path d="m137 79 4 4 8-9" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <path d="M42 71v20q30 26 61 0V71" fill="#6035bd"/>
      <path d="m22 69 52-22 51 22-51 24z" fill="url(#campus-violet)" stroke="#f0ddff" stroke-width="2"/>
      <path d="M74 69 40 78v16" stroke="#ffc34d" stroke-width="3" stroke-linecap="round"/>
      <path d="m40 91-5 15h10z" fill="#ffba50"/>
    </g>
    <g v-else-if="id === 'enrollment'">
      <g transform="rotate(-8 100 63)">
        <rect x="49" y="23" width="104" height="84" rx="10" fill="#733bd0"/>
        <rect x="46" y="19" width="104" height="84" rx="10" fill="url(#campus-paper)"/>
        <path d="M46 41V29q0-10 10-10h84q10 0 10 10v12z" fill="url(#campus-violet)"/>
        <path d="M67 12v17m60-17v17" stroke="#6335ba" stroke-width="7" stroke-linecap="round"/>
        <g v-for="n in 3" :key="n" :transform="'translate(0 '+(n-1)*16+')'">
          <rect v-for="m in 4" :key="m" :x="39+21*m" y="51" width="13" height="10" rx="3" :fill="n===1 && m===2 ? '#ffb14d':'#d4c0ff'"/>
        </g>
      </g>
      <circle cx="156" cy="79" r="28" fill="#21b69e" stroke="#cefff2" stroke-width="3"/>
      <circle cx="156" cy="71" r="8" fill="#f1fffb"/>
      <path d="M141 94c0-18 30-18 30 0" fill="#f1fffb"/>
    </g>
    <g v-else>
      <g transform="rotate(-7 106 74)">
        <g v-for="(color,i) in ['#7543dc','#2bb5a0','#9761f6']" :key="color" :transform="'translate('+(i===1 ? 11 : 0)+' '+(-i*25)+')'">
          <path d="M144 108H55a13 13 0 0 1 0-26h89" stroke="#6334bc" stroke-width="2" :fill="color"/>
          <path d="M146 87H76a8 8 0 0 0 0 16h70c-4-5-4-11 0-16" fill="url(#campus-paper)"/>
          <path d="M85 94h48" stroke="#d1bcfb" stroke-width="2"/>
          <path d="M55 83v23" stroke="#ffda89" stroke-width="4"/>
        </g>
        <path d="M90 42h13v21l-6-5-7 5z" fill="#ffac4a"/>
      </g>
      <path d="m162 56 24 28" stroke="#6233b6" stroke-width="11" stroke-linecap="round"/>
      <circle cx="146" cy="41" r="25" fill="#dbecff" stroke="#7740ce" stroke-width="7"/>
      <path d="M133 39q2-12 15-12" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    </g>
    <path d="m28 21 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#a57cf5"/>
    <circle cx="189" cy="24" r="4" fill="#ffb360"/>
    <circle cx="26" cy="93" r="3" fill="#a071ef"/>
  </svg>
</template>
