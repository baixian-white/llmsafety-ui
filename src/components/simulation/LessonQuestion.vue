<script setup lang="ts">
import {Check,RotateCcw} from 'lucide-vue-next'
import type {LessonQuestion} from '@/simulation/module/types'
import type {LessonAnswer} from '@/simulation/module/progress'
defineProps<{question:LessonQuestion;answer?:LessonAnswer}>()
const emit=defineEmits<{select:[optionId:string]}>()
function navigate(e:KeyboardEvent,index:number,options:{id:string}[]){let n:number;if(['ArrowDown','ArrowRight'].includes(e.key))n=(index+1)%options.length;else if(['ArrowUp','ArrowLeft'].includes(e.key))n=(index+options.length-1)%options.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=options.length-1;else return;e.preventDefault();emit('select',options[n]!.id);(e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[n]?.focus()}
</script>
<template>
 <fieldset class="sim-question sim-module-question" :data-question="question.id">
  <legend><h2>{{question.title}}</h2></legend>
  <div class="sim-options" role="radiogroup" :aria-label="question.title">
   <button v-for="(option,index) in question.options" :key="option.id" type="button" role="radio" :data-option="option.id" :aria-checked="answer?.optionId===option.id" :tabindex="(answer?answer.optionId===option.id:index===0)?0:-1" class="sim-option" :class="{selected:answer?.optionId===option.id}" @click="$emit('select',option.id)" @keydown="navigate($event,index,question.options)"><span class="sim-option-marker"><Check v-if="answer?.optionId===option.id" :size="15"/><span v-else>{{String.fromCharCode(65+index)}}</span></span><span>{{option.text}}</span></button>
  </div>
  <div v-if="answer" class="sim-feedback" :class="{retry:answer.optionId!==question.correctOptionId}" role="status"><Check v-if="answer.optionId===question.correctOptionId" :size="18"/><RotateCcw v-else :size="18"/><div><strong>{{answer.optionId===question.correctOptionId?'核对正确':'再想一想，可以改选'}}</strong><p>{{answer.optionId===question.correctOptionId?question.feedback:question.retryFeedback}}</p></div></div>
 </fieldset>
</template>
