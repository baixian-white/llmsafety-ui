<script setup lang="ts">
import { computed } from 'vue'
import {
  ChevronDown, CircleAlert, Headphones, Keyboard, Laptop, PackageOpen, Package,
  Search, ShoppingBag, Smartphone, UserRound, ShieldCheck,
} from 'lucide-vue-next'
import { people } from '../workbench'
import { ownOrders, type Outcome, type Sample } from './lesson'
import ParcelArt from './ParcelArt.vue'
import ResultCompare from '../sql-cases/ResultCompare.vue'

const props = defineProps<{
  sample: Sample
  result?: Outcome
  free: boolean
  defending: boolean
  empty: boolean
  done: boolean
  playing: boolean
  editing: boolean
  products: string[]
  trial?: number
}>()
const emit = defineEmits<{ edit: [change: Partial<Sample>]; submit: []; checkNormal: [] }>()
const icons = new Map(Object.entries({ 耳机: Headphones, 键盘: Keyboard, 手机: Smartphone, 电脑: Laptop }))
const hint = computed(() => {
  if (props.empty) return '填写订单编号后查看结果'
  if (!props.result) return '提交查询后，查看商城返回的订单'
  if (props.result.stopped) return '输入过长，未发送到数据库'
  if (!props.done) return props.playing ? '正在查询…' : '演示已暂停'
  if (props.result.denied.length) return '没有可查看的订单'
  return '没有匹配这个编号的订单'
})
const valueOf = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value
const expected = computed(() => props.result?.rows.find(row => row.id === props.result?.query.value && row.owner === props.sample.actor))
</script>

<template>
  <section class="store sheet" :class="{ independent: free }" aria-label="校园商城">
    <header class="shop-cover">
      <div>
        <span class="shop-name"><ShoppingBag />校园商城</span>
        <h2>我的订单</h2>
        <div class="identity"><UserRound />{{ people[sample.actor] }}<span v-if="!free">已登录</span>
          <template v-else>
            <ChevronDown />
            <select aria-label="切换登录人" :disabled="editing" :value="sample.actor" @change="emit('edit', { actor: Number(valueOf($event)) })">
              <option v-for="(name, i) in people" :key="name" :value="i">{{ name }}</option>
            </select>
          </template>
        </div>
      </div>
      <ParcelArt class="parcel"/>
    </header>
    <div class="store-body">
      <form @submit.prevent="emit('submit')">
        <div class="line">
          <label for="lesson-order">订单编号</label>
          <button v-if="defending" class="recheck" type="button" @click="emit('checkNormal')">
            {{ sample.product ? '仅保留编号 ' + sample.id : '恢复模拟注入样本' }}
          </button>
          <span class="tag-note" v-else-if="sample.product && !free">含模拟注入标记</span>
          <span class="tag-note" v-else-if="free">输入仅作文本</span>
        </div>
        <div class="search">
          <div v-if="!free" class="field">
            <b v-if="result?.query.bound && !result.stopped" class="single-value">{{ result.query.submitted }}</b>
            <template v-else>
              <b>{{ sample.id }}</b>
              <span v-if="sample.product" class="marker">· {{ sample.product }}</span>
            </template>
            <ChevronDown />
            <select id="lesson-order" :value="sample.id" @change="emit('edit', { id: valueOf($event) })">
              <option v-for="row in ownOrders(0)" :key="row.id" :value="row.id">{{ row.id }} · {{ row.product }}</option>
            </select>
          </div>
          <input v-else id="lesson-order" :disabled="editing" :value="sample.id" maxlength="40" placeholder="输入模拟订单号"
            autocomplete="off" @input="emit('edit', { id: valueOf($event) })" />
          <button v-if="!free" :disabled="empty || playing" type="submit"><Search />查询</button>
        </div>
        <label v-if="free" class="event-picker">模拟事件
          <select :disabled="editing" :value="sample.product ?? ''" @change="emit('edit', { product: valueOf($event) || null })">
            <option value="">无 · 按编号查询</option>
            <option v-for="product in products" :key="product" :value="product">附加条件 · 商品为{{ product }}</option>
          </select>
        </label>
        <button v-if="free" type="submit" class="run" :disabled="empty || playing || editing"><Search />提交查询</button>
      </form>
      <div class="line receipt-title">
        <h3>查询结果 <small v-if="trial">第 {{ trial }} 次</small></h3>
        <span v-if="done && result && !result.stopped">
          共 {{ result.shown.length }} 笔
          <b v-if="result.leaks.length" class="exposed"> · 含 {{ result.leaks.length }} 笔他人订单</b>
          <b v-else-if="result.denied.length" class="filtered"> · 已拦下 {{ result.denied.length }} 笔</b>
        </span>
      </div>
      <div class="receipts" :class="{ many: free && done && result && result.shown.length > 1 }" aria-live="polite">
        <ResultCompare v-if="done && result && !result.stopped && result.query.bound && result.query.tagged && expected"
          :before="expected.product + ' · ¥' + expected.amount.toLocaleString('zh-CN')" :before-label="'只查 ' + expected.id"
          after="未匹配订单" after-label="按完整输入查询" tone="safe"
          :note="'订单表里没有编号为「' + result.query.submitted + '」的订单，商品名不再单独参与筛选。'" />
        <template v-else-if="done && result && result.shown.length">
          <article v-for="row in result.shown" :key="row.id" :class="{ leak: row.leak }">
            <span class="thumbnail"><component :is="icons.get(row.product) ?? Package" /></span>
            <div class="order-info">
              <strong>{{ row.product }} <span>{{ row.id }}</span></strong>
              <div>{{ row.name }}的订单 <b v-if="row.leak"><CircleAlert />越权可见</b>
                <b v-else-if="row.id !== result.query.value && row.matched" class="extra">额外匹配</b>
              </div>
            </div>
            <strong class="price">¥{{ row.amount.toLocaleString('zh-CN') }}</strong>
          </article>
        </template>
        <div v-else-if="done && result?.stopped" class="empty">
          <ShieldCheck />输入共 {{ result.size }} 个字符，超过 16 个字符，未查询订单。
        </div>
        <div v-else class="empty">
          <span v-if="playing" class="loading"></span><PackageOpen v-else />{{ hint }}
        </div>
      </div>
      <p v-if="done && result?.leaks.length" class="return-note">
        {{ result.actor }}只能查看本人订单，本次还看到了他人的商品和金额。
      </p>
      <p v-else-if="done && result?.denied.length" class="return-note filtered">
        访问授权已过滤 {{ result.denied.length }} 笔非本人订单，商城未显示这些订单的内容。
      </p>
    </div>
  </section>
</template>

<style scoped src="../sql-cases/desk.css"></style>
<style scoped>
.run { width:100%; justify-content:center; margin-top:14px }
.exposed { color:var(--lab-warn) }
.filtered { color:var(--lab-success) }
.return-note { margin-top:7px; font-size:var(--minor); line-height:1.5 }
.order-info .extra { color:var(--amber) }
.leak .price { color:var(--lab-warn) }
.receipts { flex:0 1 auto }
@media(max-height:860px) { .receipts { gap:6px } .receipts article { padding-block:6px } }
.independent .event-picker select { appearance:auto; cursor:pointer }
.independent .receipts { flex:0 1 auto; max-height:285px; overflow:auto }
.independent .order-info { overflow-wrap:anywhere }
.independent .price { flex:none }
.independent .empty { min-height:72px }
.independent h3 small { color:var(--lab-muted); font-size:var(--minor); font-weight:500; margin-left:5px }
@media (min-width:880px) {
  .independent .receipts { gap:6px; max-height:210px }
  .independent article { padding:7px 11px }
  .independent .shop-cover { padding-block:10px }
  .independent .store-body { padding-block:14px }
  .independent .order-info div { margin-top:0 }
  .independent .receipt-title { margin-top:12px; padding-top:10px }
  .independent .thumbnail { height:38px; width:38px }
  .independent .many article { padding:6px 9px; gap:8px }
  .independent .many .thumbnail { width:28px; height:28px; border-radius:6px }
  .independent .many .thumbnail svg { width:18px; height:18px }
  .independent .many .order-info { display:flex; align-items:baseline; gap:4px 12px; flex-wrap:wrap }
  .independent .many .price { font-size:1em }
}
@media (min-width:880px) and (max-height:830px) {
  .independent .shop-cover { padding-block:8px }
  .independent .store-body { padding-block:12px }
  .independent .receipt-title { margin-top:10px; padding-top:7px }
  .independent .event-picker,.run { margin-top:8px }
  .independent .receipts { max-height:135px }
  .independent article { padding-block:5px }
  .independent .many article { padding-block:4px }
  .independent .many .thumbnail { display:none }
}
@media (min-width:880px) and (max-width:1150px) { .independent .many .thumbnail { display:none } }
</style>
