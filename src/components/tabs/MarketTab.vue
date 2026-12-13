<script setup>
import CoupPanel from '../CoupPanel.vue'
import { fitAmount } from '../../game/tradeFit.js'
import { t, locale } from '../../i18n.js'
import { computed } from 'vue'
import { game, ui, prices, empSend, empRequest, cancelEmp, acceptOrder, deliverOrder } from '../../store.js'
import { empNet, empCan, empHold, empLoad } from '../../game/empireTrade.js'
import { orderTitle, rewardText, penaltyText, canAccept, canDeliver, ordAuto } from '../../game/orders.js'
import { NB_TRADES, nbWait } from '../../game/expeditions.js'
import { neighborTrade } from '../../store.js'
import { daysTxt } from '../../game/format.js'
import { RES, TECH, capOf } from '../../game/constants.js'
import { fmt } from '../../game/format.js'
import PixelIcon from '../PixelIcon.vue'
import MeterBar from '../MeterBar.vue'

const s = computed(() => game.s)
const ord = computed(() => s.value.ord || { rep: 50, offers: [], active: [] })
const WHY = { stock: 'mk.noStock', cr: 'mk.noCrEmp', hold: 'mk.noHoldEmp' }
const why0 = (k, r) => t(r === 'room' ? (k === 'food' ? 'mk.noRoomFood' : 'mk.noRoomMin') : WHY[r] || 'mk.noStock')
const rows = computed(() => Object.entries(RES).map(([k, r]) => {
  const p = prices(k), cap = capOf(s.value, k), n = empNet(s.value, k)
  const why = { stock: t('mk.noStock'), room: t(k === 'food' ? 'mk.noRoomFood' : 'mk.noRoomMin'), cr: t('mk.noCrEmp'), hold: t('mk.noHoldEmp') }
  const fs = fitAmount(d => empCan(s.value, k, d), ui.qty, -1), fb = fitAmount(d => empCan(s.value, k, d), ui.qty, 1)
  const sNo = fs.why, bNo = fb.why
  return {
    k, r, p, cap, n, sv: Math.round(p.sell * fs.a), bv: Math.round(p.buy * fb.a), fs, fb,
    sNo: sNo && why[sNo], bNo: bNo && why[bNo], sum: Math.round(Math.abs(n) * (n > 0 ? p.buy : p.sell))
  }
}))
</script>

<template>
  <CoupPanel />
  <div class="card" style="border-top:0">
    <div class="row"><span class="t"><PixelIcon name="exp" />{{ t('mk.orders') }}</span><span class="small">{{ t('mk.rep') }} <span :class="ord.rep >= 50 ? 'pos' : 'neg'">{{ Math.round(ord.rep) }}/100</span></span></div>
    <div class="small">{{ t('mk.ordersInfo') }}</div>
    <div v-if="ordAuto(s)" class="small warn">{{ t('mk.ordersAuto') }}</div>
    <div v-if="!ord.offers.length && !ord.active.length" class="small" style="margin-top:4px">{{ t('mk.noOrders') }}</div>
    <div v-for="x in ord.active" :key="x.id" class="order">
      <div class="row"><span>{{ orderTitle(x) }}</span><span :class="x.deadline - s.m < 5 ? 'neg' : 'warn'">{{ t('mk.deadline', { d: x.deadline - s.m >= 0 ? daysTxt(x.deadline - s.m + 1) : t('mk.today') }) }}</span></div>
      <div class="small">{{ x.who }} – {{ x.why }}. {{ t('mk.reward') }} <span class="pos">{{ rewardText(x) }}</span> · {{ t('mk.penalty') }} <span class="neg">{{ penaltyText(x) }}</span></div>
      <div class="row small"><span class="neg">{{ canDeliver(s, x.id) }}</span><button v-if="x.kind !== 'tech'" :disabled="!!canDeliver(s, x.id)" @click="deliverOrder(x.id)">{{ t('mk.deliver') }}</button></div>
    </div>
    <div v-for="x in ord.offers" :key="x.id" class="order offer">
      <div class="row"><span>{{ t('mk.offer', { n: orderTitle(x) }) }}</span><span class="small">{{ t('mk.expires', { d: daysTxt(Math.max(1, x.expires - s.m + 1)) }) }}</span></div>
      <div class="small">{{ x.who }} – {{ x.why }}. {{ t('mk.time', { d: daysTxt(x.days) }) }} {{ t('mk.reward') }} <span class="pos">{{ rewardText(x) }}</span> · {{ t('mk.penalty') }} <span class="neg">{{ penaltyText(x) }}</span></div>
      <div v-if="x.kind === 'tech' && TECH[x.tech] && TECH[x.tech].imp" class="small sub">{{ t('mk.impTech', { d: TECH[x.tech].d }) }}</div>
      <div class="row small"><span class="neg">{{ canAccept(s, x.id) }}</span><button :disabled="!!canAccept(s, x.id)" @click="acceptOrder(x.id)">{{ t('mk.accept') }}</button></div>
    </div>
  </div>
  <div v-if="s.nb" class="card">
    <div class="t"><PixelIcon name="pop" />{{ t('mk.nb', { n: s.nb.n.toUpperCase() }) }}</div>
    <div class="small">{{ t('mk.nbInfo') }}</div>
    <div v-for="x in NB_TRADES" :key="x.k" class="row small" style="margin-top:4px">
      <span>{{ x.n }} ({{ x.d }})<span v-if="nbWait(s, x.k)" class="warn"> – {{ t('mk.in', { d: daysTxt(nbWait(s, x.k)) }) }}</span><span v-else-if="x.need(s)" class="neg"> – {{ x.need(s) }}</span></span>
      <button :disabled="!!nbWait(s, x.k) || !!x.need(s)" @click="neighborTrade(x.k)">{{ t('mk.trade') }}</button>
    </div>
  </div>
  <div class="row qty">
    <span>{{ t('mk.qty') }}</span>
    <span><button v-for="q in [10, 50, 100, 500]" :key="q" :class="{ on: ui.qty === q }" @click="ui.qty = q">{{ q }} t</button></span>
  </div>
  <div class="small">{{ t('mk.empInfo') }}</div>
  <div class="small" data-emp-hold>{{ t('mk.empHold', { a: empLoad(s), b: empHold(s) }) }}</div>
  <div v-if="s.b.port" class="small pos">{{ t('mk.port') }}</div>
  <div v-else class="small">{{ t('mk.noPort') }}</div>

  <div v-for="x in rows" :key="x.k" class="card">
    <div class="row"><span class="t"><PixelIcon :name="x.k" />{{ x.r.n }}</span><span>{{ t('mk.have', { a: fmt(s[x.k]), b: x.cap }) }}</span></div>
    <MeterBar :value="s[x.k]" :max="x.cap" :cls="s[x.k] >= x.cap ? 'warn' : ''" :after="x.n ? s[x.k] + x.n : null" />
    <div v-if="x.n" class="small" :data-after="x.k"><span :class="x.n > 0 ? 'inc' : 'dec'">▨</span> {{ t('mk.after', { a: fmt(s[x.k] + x.n), b: x.cap }) }}</div>
    <div class="row">
      <span class="small">{{ t('mk.prices', { s: x.p.sell.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }), b: x.p.buy.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }) }}</span>
      <span>
        <button :disabled="!!x.sNo" :title="x.sNo || (x.fs.part ? t('mk.partial', { a: x.fs.a, why: why0(x.k, x.fs.cut) }) : null)" :class="{ part: x.fs.part }" @click="empSend(x.k, x.fs.a)">{{ t('mk.send', { n: x.sv }) }}<template v-if="x.fs.part"> ({{ x.fs.a }} t)</template></button>
        <button :disabled="!!x.bNo" :title="x.bNo || (x.fb.part ? t('mk.partial', { a: x.fb.a, why: why0(x.k, x.fb.cut) }) : null)" :class="{ part: x.fb.part }" @click="empRequest(x.k, x.fb.a)">{{ t('mk.request', { n: x.bv }) }}<template v-if="x.fb.part"> ({{ x.fb.a }} t)</template></button>
      </span>
    </div>
    <div v-if="x.n" class="row small" :data-emp="x.k">
      <span class="warn">{{ t(x.n > 0 ? 'mk.empReq' : 'mk.empSend', { a: Math.abs(x.n), n: x.sum }) }}</span>
      <button @click="cancelEmp(x.k)">{{ t('mk.empCancel') }}</button>
    </div>
  </div>
</template>
