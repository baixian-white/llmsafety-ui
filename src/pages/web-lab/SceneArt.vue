<script setup lang="ts">
defineProps<{ scene: string }>()
</script>

<template>
  <svg class="scene-art" viewBox="0 0 160 124" fill="none" aria-hidden="true">
    <circle cx="81" cy="62" r="55" fill="currentColor" opacity=".09"/>
    <circle cx="82" cy="62" r="48" stroke="currentColor" stroke-dasharray="3 5" opacity=".23"/>
    <ellipse cx="82" cy="106" rx="58" ry="6" fill="#6635bf" opacity=".12"/>
    <path d="M22 30h10m-5-5v10m104 5h10m-5-5v10" stroke="#b492f0" stroke-width="3" stroke-linecap="round"/>
    <circle cx="40" cy="12" r="3" fill="#f1af66"/><circle cx="126" cy="16" r="4" fill="#5bc6b8"/>
    <g v-if="scene === 'shop'" stroke-linejoin="round">
      <path d="M39 38h71l5 55-18 9H37L31 92z" fill="#7138c3"/>
      <path d="M39 38h59l1 63H34z" fill="#ab7cf4"/>
      <path d="M51 46V30a17 17 0 0 1 34 0v16" stroke="#6732b6" stroke-width="5" stroke-linecap="round"/>
      <path d="M50 46c0 27 34 27 34 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M52 77h26M52 85h19" stroke="#f3eaff" stroke-width="4" stroke-linecap="round"/>
      <path d="M91 38l19-7 11 22-19 7z" fill="#ffc96f"/>
      <circle cx="102" cy="41" r="3" fill="#fff"/>
    </g>
    <g v-else-if="scene === 'books'" stroke-linejoin="round">
      <path d="M26 83 94 69l36 13-72 22z" fill="#6d41c6"/>
      <path d="M26 83v8l32 17v-8z" fill="#5b37af"/>
      <path d="M58 100v8l72-20v-7z" fill="#a489ef"/>
      <path d="m63 98 63-17v5l-63 17z" fill="#fbfaff"/>
      <path d="M35 68 100 54l28 14-68 19z" fill="#78d7cc"/>
      <path d="M35 68v11l25 13v-9z" fill="#2caa9c"/>
      <path d="M60 83v9l68-17v-9z" fill="#55bcb0"/>
      <path d="m65 83 59-15v5L65 88z" fill="#fff"/>
      <g transform="rotate(-12 75 55)">
        <path d="M39 25c15-4 26-2 39 7 11-9 27-11 39-7l1 46c-12-3-27-2-40 5-12-6-27-8-39-5z" fill="#8154da" stroke="#7540c5" stroke-width="6"/>
        <path d="M39 24c17-3 28 0 39 7v43c-11-6-26-9-39-6z" fill="#fff"/>
        <path d="M78 31c11-8 25-10 39-7v44c-13-2-25 0-39 6z" fill="#e9e3ff"/>
        <path d="m47 35 21 4m-21 6 21 4m-21 6 13 2m26-18 22-5m-22 15 22-5m-22 15 12-3" stroke="#c1a8ef" stroke-width="3" stroke-linecap="round"/>
        <path d="M94 25v20l5-5 5 2V23z" fill="#feaf57"/>
      </g>
    </g>
    <g v-else-if="scene === 'authors' || scene === 'board'">
      <rect x="48" y="14" width="73" height="78" rx="9" transform="rotate(9 48 14)" fill="#b699f0"/>
      <rect x="32" y="26" width="80" height="70" rx="10" fill="#fefeff" stroke="#9269de" stroke-width="3"/>
      <circle cx="55" cy="49" r="13" fill="#e4dcff"/>
      <circle cx="55" cy="46" r="5" fill="#8051cd"/>
      <path d="M46 58c1-11 17-11 18 0-6 5-12 5-18 0Z" fill="#8051cd"/>
      <path d="M76 45h23M76 54h13M45 73h47M45 82h34" stroke="#ccbbf2" stroke-width="4" stroke-linecap="round"/>
      <path v-if="scene === 'board'" d="M91 19h34a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-20l-11 9v-9h-3a6 6 0 0 1-6-6V25a6 6 0 0 1 6-6" fill="#49bdad"/>
    </g>
    <g v-else>
      <rect x="36" y="23" width="87" height="72" rx="9" fill="#a183e2" transform="rotate(-7 36 23)"/>
      <rect x="30" y="29" width="93" height="68" rx="9" fill="#fff" stroke="#8e63de" stroke-width="3"/>
      <path d="M31 47h91" stroke="#8e63de" stroke-width="3"/>
      <circle cx="41" cy="38" r="2.6" fill="#ef8278"/><circle cx="49" cy="38" r="2.6" fill="#ffc472"/><circle cx="57" cy="38" r="2.6" fill="#57c6ad"/>
      <path d="M43 60h53m-53 21h39" stroke="#c7b8f2" stroke-width="5" stroke-linecap="round"/>
      <path d="M43 71h33" stroke="#5fc8b6" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g v-if="scene === 'preview' || scene === 'board'">
      <path d="M112 53c8 7 14 9 24 10v14q0 22-24 31-24-9-24-31V63c10-1 16-3 24-10Z" fill="#6c40c6" stroke="#fff" stroke-width="3"/>
      <path d="m101 79 8 8 14-16" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <g v-else>
      <path d="m122 88 17 17" stroke="#553595" stroke-width="10" stroke-linecap="round"/>
      <path d="m123 87 16 16" stroke="#8358d3" stroke-width="5" stroke-linecap="round"/>
      <circle cx="110" cy="75" r="21" fill="#f1f2ff" fill-opacity=".93" stroke="#573197" stroke-width="6"/>
      <path d="M99 73a12 12 0 0 1 10-10" stroke="white" stroke-width="5" stroke-linecap="round"/>
      <path d="m102 77 6 6 11-13" stroke="#28ab94" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>
</template>
<style scoped>
.scene-art { width:clamp(85px,31%,158px); height:auto; flex:none; color:var(--lab-purple) }
@media(max-width:1090px) { .scene-art { width:27% } }
@media(max-width:660px) { .scene-art { width:76px } }
</style>
