<script setup>
import { t } from '../i18n.js'
import { computed } from 'vue'
import { game, c, acceptColB, deliverColB, launchCoupB } from '../store.js'
import { ORDER_KINDS } from '../game/orders.js'
import { JOIN, R_MIN, colName, colForce, ownForce, allyForce, garrison, ratio, chanceOf, canDeliverCol } from '../game/coup.js'
import { daysTxt, fmt } from '../game/format.js'
import PixelIcon from './PixelIcon.vue'
import MeterBar from './MeterBar.vue'

// Scenariusz Przewrót (src/game/coup.js): czujność, siły, przewrót, kolonie i ich zlecenia
const s = computed(() => game.s)
const cp = computed(() => s.value.cp)
const R = Math.round
const own = computed(() => ownForce(s.value, c.value))
const r = computed(() => ratio(s.value, c.value))
const chance = computed(() => chanceOf(r.value))
const title = o => ORDER_KINDS[o.kind].n + ': ' + o.amount + ' ' + ORDER_KINDS[o.kind].what
</script>

<template>
  <div v-if="cp" class="card coup" data-coup>
    <div class="t">{{ t('cp.title') }}</div>
    <div class="row small"><span><PixelIcon name="alert" />{{ t('cp.alert') }}</span><span :class="cp.alert >= 50 ? 'neg' : 'warn'">{{ R(cp.alert) }}%</span></div>
    <MeterBar :value="R(cp.alert)" :max="100" :cls="cp.alert >= 50 ? 'warn' : ''" />
    <div class="small" style="margin-top:6px">{{ t('cp.garrison', { n: fmt(R(garrison(s))) }) }} · {{ t('cp.own', { n: fmt(R(own)) }) }} · {{ t('cp.allies', { n: fmt(R(allyForce(s))) }) }}</div>
    <div class="small" :class="r >= R_MIN ? 'pos' : 'sub'">{{ t('cp.ratio', { r: r.toFixed(2), min: R_MIN }) }} · {{ t('cp.chance', { p: R(chance * 100) }) }}</div>
    <button style="margin-top:6px" :disabled="r < R_MIN" @click="launchCoupB">{{ t('cp.launch') }}</button>
    <div class="small sub" style="margin-top:6px">{{ t('cp.info', { j: JOIN }) }}</div>

    <div v-if="!cp.cols.length" class="small warn" style="margin-top:8px">{{ t('cp.noStation') }}</div>
    <div v-for="x in cp.cols" :key="x.id" class="colony" :data-col="x.n">
      <div class="row"><span><PixelIcon name="embassy" />{{ colName(x) }}</span><span v-if="x.rep >= JOIN" class="small pos">{{ t('cp.joins') }}</span></div>
      <div class="small">{{ t('cp.colRow', { r: R(x.rep), f: x.rep >= JOIN ? R(colForce(x)) : x.base }) }}</div>
      <MeterBar :value="R(x.rep)" :max="100" :cls="x.rep >= JOIN ? '' : 'warn'" />
      <div v-if="x.offer" class="row small">
        <span>{{ t('cp.offer', { n: title(x.offer) }) }}<span v-if="x.offer.sub" class="neg"> · {{ t('cp.sub') }}</span> · {{ t('cp.reward', { r: x.offer.rep, cr: x.offer.cr }) }} · {{ t('cp.deadline', { d: daysTxt(x.offer.days) }) }}</span>
        <button @click="acceptColB(x.id)">{{ t('cp.accept') }}</button>
      </div>
      <div v-if="x.active" class="row small">
        <span>{{ t('cp.offer', { n: title(x.active) }) }}<span v-if="x.active.sub" class="neg"> · {{ t('cp.sub') }}</span> · {{ t('cp.deadline', { d: daysTxt(Math.max(1, x.active.deadline - s.m + 1)) }) }}<span v-if="canDeliverCol(s, x.id)" class="neg"> · {{ canDeliverCol(s, x.id) }}</span></span>
        <button :disabled="!!canDeliverCol(s, x.id)" @click="deliverColB(x.id)">{{ t('cp.deliver') }}</button>
      </div>
    </div>
  </div>
</template>
