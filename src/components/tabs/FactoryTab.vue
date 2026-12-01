<script setup>
import { t } from '../../i18n.js'
import { computed } from 'vue'
import { useDragList } from '../../dragList.js'
import { game, c, robTo, robShift, robStep } from '../../store.js'
import { ROBOTS, ROB_JOBS, robOrder, robCount, robTarget, robUnlocked, robPick, robStall, OP_BOOST, AUTO_EFF, MECH_DEF, DRONE_DEF } from '../../game/robots.js'
import { TECH, robTotal, hangarCap, robOut, ROB_PER_SLOT } from '../../game/constants.js'
import { slotsInfo } from '../../game/scenarios.js'
import { num } from '../../game/format.js'
import PixelIcon from '../PixelIcon.vue'
import MeterBar from '../MeterBar.vue'

// Fabryki robotów: cele produkcji i priorytet (przeciąganie jak przy szkołach), hangary i roboty pod gołym niebem
const s = computed(() => game.s)
const keys = () => robOrder(s.value)
const { drag, view, start } = useDragList(keys, 'rob', robTo)
const pick = computed(() => robPick(s.value))
const stall = computed(() => robStall(s.value, c.value))
const sum = (o, ks) => ks.reduce((a, k) => a + ((o || {})[k] || 0), 0)
// ile robotów danego typu faktycznie pracuje
const inUse = k => {
  const R = ROBOTS[k]
  if (R.use === 'def') return k === 'mech' ? c.value.mechs : c.value.drones
  return Math.round(sum(R.op ? c.value.opA : c.value.robA, ROB_JOBS[R.use]))
}
const effect = k => {
  const R = ROBOTS[k]
  if (R.use === 'def') return t('fab.fxDef', { v: num(R.op ? MECH_DEF : DRONE_DEF) })
  return t(R.op ? 'fab.fxOp' : 'fab.fxAuto', { v: Math.round((R.op ? 1 + OP_BOOST : AUTO_EFF) * 100) })
}
const rows = computed(() => (view.value || keys()).map(k => ({ k, R: ROBOTS[k], n: robCount(s.value, k), tg: robTarget(s.value, k), on: robUnlocked(s.value, k), use: inUse(k) })))
const total = computed(() => robTotal(s.value)), cap = computed(() => hangarCap(s.value)), out = computed(() => robOut(s.value))
const sl = computed(() => slotsInfo(s.value))
</script>

<template>
  <div class="card" style="border-top:0" data-fac>
    <div class="row"><span class="t"><PixelIcon name="factory" />{{ t('fab.title') }}</span><span>{{ t('fab.pts', { n: s.b.factory, v: num(c.facPts) }) }}</span></div>
    <div class="small">{{ t('fab.info') }}</div>
    <div v-if="pick" class="small" style="margin-top:4px">
      <PixelIcon :name="pick" />{{ t('fab.now', { n: ROBOTS[pick].n, a: num(s.robProg || 0), b: ROBOTS[pick].pts }) }}
      <span v-if="stall" class="neg"> – {{ t('fab.stall.' + stall, { mi: ROBOTS[pick].mi }) }}</span>
    </div>
    <div v-else class="small sub" style="margin-top:4px">{{ t('fab.nothing') }}</div>
    <MeterBar v-if="pick" :value="s.robProg || 0" :max="ROBOTS[pick].pts" :cls="stall ? 'neg' : ''" />
  </div>

  <div class="card" data-hangar>
    <div class="row"><span class="t"><PixelIcon name="hangar" />{{ t('fab.hangars') }}</span><span>{{ t('fab.stored', { a: Math.min(total, cap), b: cap }) }}</span></div>
    <MeterBar :value="Math.min(total, cap)" :max="Math.max(cap, 1)" :cls="out > 0 ? 'warn' : ''" />
    <div v-if="out > 0" class="small neg">{{ t('fab.outside', { n: out }) }}<template v-if="sl"> {{ t('fab.outsideSlots', { n: sl.robots, k: ROB_PER_SLOT }) }}</template></div>
    <div v-else class="small">{{ t('fab.hangarInfo', { k: ROB_PER_SLOT }) }}</div>
  </div>

  <div class="card">
    <div class="t">{{ t('fab.robots') }}</div>
    <div class="small">{{ t('fab.robotsInfo') }}</div>
    <div v-for="(x, i) in rows" :key="x.k" class="spec job" :class="{ dragging: drag === x.k, off: !x.on }" :data-rob="x.k">
      <div class="row">
        <span><span class="drag" :title="t('wt.drag')" :aria-label="t('wt.drag')" @pointerdown="start($event, x.k)">≡</span>{{ i + 1 }}. <PixelIcon :name="x.k" />{{ x.R.n }}: {{ x.n }} / {{ t('wt.target', { n: x.tg }) }}</span>
        <span>
          <button :disabled="i === 0" :title="t('wt.specUp')" :aria-label="t('wt.specUp')" @click="robShift(x.k, -1)">▲</button>
          <button :disabled="i === rows.length - 1" :title="t('wt.specDown')" :aria-label="t('wt.specDown')" @click="robShift(x.k, 1)">▼</button>
          <button :disabled="!x.on || x.tg <= 0" :title="t('wt.lower')" @click="robStep(x.k, -1)">−</button>
          <button :disabled="!x.on" :title="t('wt.raise')" @click="robStep(x.k, 1)">+</button>
        </span>
      </div>
      <div class="small">{{ x.R.d }} {{ effect(x.k) }}</div>
      <div class="small sub">{{ t('fab.cost', { p: x.R.pts, mi: x.R.mi }) }} · {{ t(x.R.op ? 'fab.op' : 'fab.auto') }}<template v-if="x.on"> · {{ t('fab.inUse', { n: x.use, a: x.n }) }}</template></div>
      <div v-if="!x.on" class="small warn">{{ t('fab.needTech', { n: TECH[x.R.req].n }) }}</div>
    </div>
  </div>
</template>
