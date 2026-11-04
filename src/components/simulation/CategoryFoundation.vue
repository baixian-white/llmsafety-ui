<script setup lang="ts">
import type {CategoryFoundation} from '@/simulation/module/types'
defineProps<{foundation:CategoryFoundation;expanded:boolean}>()
defineEmits<{toggle:[]}>()
</script>
<template>
 <section id="category-foundation" class="sim-category-foundation" :data-foundation="foundation.category" aria-labelledby="foundation-title">
  <div class="sim-foundation-header"><h2 id="foundation-title">{{foundation.title}}</h2><div class="sim-foundation-actions"><a href="#simulation-cases">选择案例</a><button type="button" :aria-expanded="expanded" aria-controls="foundation-content" @click="$emit('toggle')">{{expanded?'收起基础讲解':'查看基础讲解'}}</button></div></div>
  <div v-show="expanded" id="foundation-content" class="sim-foundation-content">
   <div class="sim-foundation-reading"><p>{{foundation.definition}}</p><section><h3>什么时候会遇到</h3><p>{{foundation.situation}}</p></section><section><h3>可能出现什么问题</h3><p>{{foundation.risk}}</p></section></div>
   <section class="sim-foundation-example"><h3>{{foundation.example.title}}</h3><dl><div><dt>用户任务</dt><dd>{{foundation.example.task}}</dd></div><div><dt>{{foundation.example.responseLabel}}</dt><dd>{{foundation.example.response}}</dd></div><div><dt>核查依据</dt><dd>{{foundation.example.check}}</dd></div></dl><p>{{foundation.example.explanation}}</p></section>
   <section class="sim-foundation-practice"><h3>接下来练习什么</h3><p>{{foundation.practice}}</p></section>
  </div>
 </section>
</template>
