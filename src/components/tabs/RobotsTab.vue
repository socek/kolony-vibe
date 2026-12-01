<script setup>
import { t } from '../../i18n.js'
import { computed } from 'vue'
import { game, c } from '../../store.js'
import { ROBOTS, ROB_JOBS, ROB_ROT, robCount, robInScen } from '../../game/robots.js'
import { robTotal, hangarCap, robOut, HANGAR_CAP, ROB_PER_SLOT } from '../../game/constants.js'
import { slotsInfo } from '../../game/scenarios.js'
import { num } from '../../game/format.js'
import PixelIcon from '../PixelIcon.vue'
import MeterBar from '../MeterBar.vue'

// Roboty kolonii: ile i jakich, hangary (w środku / na zewnątrz) i co roboty dają w swoich specjalizacjach
const s = computed(() => game.s)
const cc = computed(() => c.value)
const total = computed(() => robTotal(s.value)), cap = computed(() => hangarCap(s.value))
const inside = computed(() => Math.min(total.value, cap.value)), out = computed(() => robOut(s.value))
const sl = computed(() => slotsInfo(s.value))
const sum = (o, ks) => ks.reduce((a, k) => a + ((o || {})[k] || 0), 0)
const working = k => {
  const R = ROBOTS[k]
  if (R.use === 'def') return k === 'mech' ? cc.value.mechs : cc.value.drones
  return Math.round(sum(R.op ? cc.value.opA : cc.value.robA, ROB_JOBS[R.use]))
}
const rows = computed(() => Object.keys(ROBOTS).filter(k => robInScen(s.value, k) || robCount(s.value, k)).map(k => {
  const R = ROBOTS[k], n = robCount(s.value, k), w = working(k), v = cc.value.robFx[R.use][R.op ? 'op' : 'auto']
  return { k, R, n, w, idle: n - w, v }
}))
// podsumowanie specjalizacji: farmy, kopalnie, obrona
const USES = ['farm', 'mine', 'def'], USE_IC = { farm: 'farm', mine: 'mine', def: 'gun' }
const uses = computed(() => USES.filter(u => rows.value.some(x => x.R.use === u)).map(u => {
  const f = cc.value.robFx[u]
  return { u, v: f.op + f.auto, n: rows.value.filter(x => x.R.use === u).reduce((a, x) => a + x.n, 0) }
}))
</script>

<template>
  <div class="card" style="border-top:0" data-robsum>
    <div class="row"><span class="t"><PixelIcon name="robot" />{{ t('rb.title') }}</span><span>{{ t('rb.total', { n: total }) }}</span></div>
    <div v-for="x in uses" :key="x.u" class="row small" :data-use="x.u">
      <span><PixelIcon :name="USE_IC[x.u]" />{{ t('rb.use.' + x.u) }} ({{ x.n }})</span><span :class="x.v > 0 ? 'pos' : 'sub'">{{ t('rb.fx.' + x.u, { v: num(x.v) }) }}</span>
    </div>
    <div class="row small"><span>{{ t('rb.energy') }}</span><span>{{ num(cc.robEn) }} kWh/{{ t('rb.day') }}</span></div>
    <div v-if="cc.robDef > 0" class="small sub">{{ t('rb.defNote', { d: num(cc.def), p: Math.round(cc.defRed * 100) }) }}</div>
  </div>

  <div class="card" data-robhangar>
    <div class="row"><span class="t"><PixelIcon name="hangar" />{{ t('rb.hangars', { n: s.b.hangar || 0 }) }}</span><span>{{ t('rb.cap', { n: cap }) }}</span></div>
    <div class="row small"><span>{{ t('rb.inside') }}</span><span>{{ inside }}</span></div>
    <MeterBar :value="inside" :max="Math.max(cap, 1)" :cls="cap && inside >= cap ? 'warn' : ''" />
    <div class="row small"><span>{{ t('rb.outside') }}</span><span :class="out ? 'neg' : ''">{{ out }}</span></div>
    <div v-if="out" class="small neg">{{ t('rb.rot', { v: num(out * ROB_ROT) }) }}<template v-if="sl"> {{ t('fab.outsideSlots', { n: sl.robots, k: ROB_PER_SLOT }) }}</template></div>
    <div v-else class="small sub">{{ t('rb.hangarInfo', { n: HANGAR_CAP }) }}</div>
  </div>

  <div class="card">
    <div class="t">{{ t('rb.list') }}</div>
    <div v-for="x in rows" :key="x.k" class="job" :class="{ off: !x.n }" :data-robinfo="x.k">
      <div class="row"><span><PixelIcon :name="x.k" />{{ x.R.n }} <span class="small sub">({{ t(x.R.op ? 'fab.op' : 'fab.auto') }})</span></span><span>{{ x.n }}</span></div>
      <div class="row small">
        <span>{{ t('rb.working', { n: x.w }) }}<span v-if="x.idle > 0" class="warn"> · {{ t(x.R.op ? 'rb.idleOp' : 'rb.idleAuto', { n: x.idle }) }}</span></span>
        <span :class="x.v > 0 ? 'pos' : 'sub'">{{ t('rb.fx.' + x.R.use, { v: num(x.v) }) }}</span>
      </div>
    </div>
  </div>
</template>
