<script setup lang="ts">
import {computed} from 'vue'
import type {LessonMaterial} from '@/simulation/module/types'
import FolderBranch from './FolderBranch.vue'
const props=defineProps<{material:LessonMaterial}>()
const maxY=computed(()=>Math.max(...(props.material.chart?.points.map(p=>p.y)||[1]))+1)
const maxX=computed(()=>Math.max(...(props.material.chart?.points.map(p=>p.x)||[1])))
const x=(n:number)=>50+n/maxX.value*260
const y=(n:number)=>200-n/maxY.value*158
const line=computed(()=>props.material.chart?.points.map(p=>`${x(p.x)},${y(p.y)}`).join(' '))
</script>
<template>
 <ul v-if="material.kind==='folders'" class="sim-folder-tree" :aria-label="material.title"><FolderBranch v-for="node in material.nodes" :key="node.label" :node="node"/></ul>
 <ol v-else-if="material.kind==='sequence'" class="sim-material-sequence"><li v-for="item in material.items" :key="item.title"><h3>{{item.title}}</h3><p class="sim-verbatim">{{item.body}}</p></li></ol>
 <figure v-else-if="material.kind==='document-map'&&material.document" class="sim-document-map" :aria-label="material.title">
  <section class="sim-document-name"><h3>文件名</h3><p>{{material.document.filename}}</p></section>
  <section class="sim-document-body"><h3>正文</h3><p class="sim-verbatim">{{material.document.body}}</p></section>
  <section class="sim-document-comment"><h3>批注</h3><p class="sim-verbatim">{{material.document.comment}}</p></section>
  <section class="sim-document-properties"><h3>文件属性</h3><p class="sim-verbatim">{{material.document.properties}}</p></section>
 </figure>
 <div v-else-if="material.kind==='chart'&&material.chart" class="sim-chart-pair">
  <figure><h3>{{material.chart.title}}</h3><p>{{material.chart.yLabel}}</p><svg viewBox="0 0 360 245" role="img" :aria-label="material.chart.title+'；'+material.chart.points.map(p=>p.x+'对应'+p.y).join('，')"><path class="sim-plot-axis" d="M50 30V200H330"/><text x="27" y="204">0</text><polyline class="sim-plot-line" :points="line"/><g v-for="point in material.chart.points" :key="point.x"><circle class="sim-plot-point" :cx="x(point.x)" :cy="y(point.y)" r="5"/><text :x="x(point.x)" y="224" text-anchor="middle">{{point.x}}</text><text :x="x(point.x)-6" :y="y(point.y)-12" text-anchor="end">{{point.y}}</text></g></svg><figcaption>{{material.chart.xLabel}}</figcaption></figure>
  <section><h3>同一张图的文字版</h3><p class="sim-verbatim">{{material.chart.equivalent}}</p></section>
 </div>
</template>
