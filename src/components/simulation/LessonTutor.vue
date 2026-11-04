<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {CircleHelp,ChevronDown,Lightbulb,RefreshCw,Send,X} from 'lucide-vue-next'
import type {LessonCase} from '@/simulation/module/types'
import type {LessonTutorContext} from '@/simulation/module/api'
import {tutorAnswer,tutorStatus} from '@/simulation/module/api'
const props=defineProps<{lesson:LessonCase;context:LessonTutorContext;hint:string}>()
const state=ref<'configured'|'unconfigured'|'unavailable'>('unavailable'),checking=ref(true),busy=ref(false),question=ref(''),error=ref('')
const messages=ref<{question:string;answer:string}[]>([])
const panel=ref<HTMLDetailsElement|null>(null)
function closeHelp(){if(panel.value){panel.value.open=false;panel.value.querySelector('summary')?.focus({preventScroll:true})}}
let requestSequence=0,statusSequence=0
const text=computed(()=>checking.value?'正在连接…':state.value==='configured'?'可以提问，也可以先查看提示':'暂时无法提问，可以先查看提示')
async function refresh(){const id=props.lesson.id,sequence=++statusSequence;checking.value=true;const status=await tutorStatus(id);if(id===props.lesson.id&&sequence===statusSequence){state.value=status;checking.value=false}}
watch(()=>props.lesson.id,()=>{requestSequence++;busy.value=false;messages.value=[];question.value='';error.value='';refresh()},{immediate:true})
async function send(){if(busy.value||state.value!=='configured'||!question.value.trim())return;const q=question.value.trim(),id=props.lesson.id,context=JSON.parse(JSON.stringify(props.context)),sequence=++requestSequence;busy.value=true;error.value='';try{const answer=await tutorAnswer(id,q,context);if(id===props.lesson.id&&sequence===requestSequence){messages.value.push({question:q,answer});question.value=''}}catch(e){if(id===props.lesson.id&&sequence===requestSequence)error.value=e instanceof Error?e.message:'暂时无法回答，请重试。'}finally{if(sequence===requestSequence)busy.value=false}}
</script>
<template><details ref="panel" class="sim-tutor" @keydown.esc.stop.prevent="closeHelp"><summary><CircleHelp :size="18"/><span>需要帮助</span><ChevronDown :size="14"/></summary><div class="sim-tutor-body"><div class="sim-help-actions"><span>学习小助手</span><button type="button" aria-label="收起帮助" @click="closeHelp"><X :size="18"/></button></div><div class="sim-tutor-status" role="status"><span>{{text}}</span><button type="button" aria-label="重试连接" :disabled="checking" @click="refresh"><RefreshCw :size="16"/></button></div><section class="sim-hint"><h2><Lightbulb :size="17"/>提示</h2><p>{{hint}}</p></section><div v-if="messages.length" class="sim-chat-log" aria-live="polite"><article v-for="(message,i) in messages" :key="i"><h3>你的问题</h3><p>{{message.question}}</p><h3>助手回答</h3><p class="sim-verbatim">{{message.answer}}</p></article></div><form @submit.prevent="send"><label for="tutor-question">你的问题</label><textarea id="tutor-question" v-model="question" maxlength="1500" rows="3" :disabled="state!=='configured'||busy" :aria-invalid="!!error" placeholder="例如：这一步需要核对什么？"></textarea><button type="submit" class="sim-secondary sim-send" :disabled="state!=='configured'||busy||!question.trim()" :aria-busy="busy"><Send :size="16"/>{{busy?'正在回答…':'发送问题'}}</button><p v-if="error" class="sim-error" role="alert">{{error}}</p></form></div></details></template>
