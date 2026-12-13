<script setup>
import { t } from '../i18n.js'
import { computed } from 'vue'
import { game, c, payTributeB } from '../store.js'
import { rankName, rankProgress, canPay, yearOf, threatOf, raidPower, endScore, readRecords, TRIB_LOSE, TRIB_EVERY, RAID_WARN } from '../game/endless.js'
import { daysTxt, fmt } from '../game/format.js'
import PixelIcon from './PixelIcon.vue'
import MeterBar from './MeterBar.vue'

// Gra bez końca (src/game/endless.js): ranga i warunki następnej, danina Imperium, zagrożenie i najazdy, wynik i rekordy
const s = computed(() => game.s)
const e = computed(() => s.value.end)
const prog = computed(() => rankProgress(s.value))
const ratio = computed(() => prog.value.reduce((a, x) => a + Math.min(1, x.have / x.need), 0) / prog.value.length)
const trib = computed(() => e.value.trib)
const left = computed(() => Math.max(1, trib.value.due - s.value.m + 1))
const raidLeft = computed(() => Math.max(1, e.value.raidAt - s.value.m + 1))
const rec = computed(() => (s.value.m, readRecords()))
</script>

<template>
  <div v-if="e" class="card endless" data-endless>
    <div class="t">{{ t('inf.title') }}</div>
    <div class="row"><span><PixelIcon name="badge" />{{ t('inf.rankNow', { n: rankName(e.rank) }) }}</span><span class="small sub">{{ t('inf.next', { n: rankName(e.rank + 1) }) }}</span></div>
    <MeterBar :value="Math.round(ratio * 100)" :max="100" />
    <div class="small">
      <span v-for="x in prog" :key="x.k" :class="x.ok ? 'pos' : 'warn'" class="ereq">{{ x.ok ? '✓' : '·' }} {{ fmt(x.have) }}/{{ fmt(x.need) }} {{ t('inf.req.' + x.k) }}</span>
    </div>

    <div class="row" style="margin-top:8px">
      <span><PixelIcon name="cr" />{{ t('inf.trib', { a: fmt(trib.a), r: t('inf.res.' + trib.k) }) }} <span class="small" :class="left <= RAID_WARN ? 'neg' : left <= 30 ? 'warn' : 'sub'">{{ t('inf.tribDue', { d: daysTxt(left) }) }}</span></span>
      <button :disabled="!canPay(s)" @click="payTributeB">{{ t('inf.pay') }}</button>
    </div>
    <!-- czas do terminu daniny: pasek maleje, zielony → żółty (≤ 30 dni) → czerwony (≤ 10 dni, wtedy też ostrzeżenie w raporcie) -->
    <MeterBar :value="Math.min(TRIB_EVERY, left)" :max="TRIB_EVERY" :cls="left <= RAID_WARN ? 'neg' : left <= 30 ? 'warn' : ''" data-trib-time />
    <div v-if="e.miss" class="small neg">{{ t('inf.missed', { m: e.miss, max: TRIB_LOSE }) }}</div>

    <div class="row small" style="margin-top:8px">
      <span><PixelIcon name="gun" />{{ t('inf.threat', { y: yearOf(s) + 1, x: threatOf(s).toFixed(2) }) }}</span>
    </div>
    <div class="small" :class="raidLeft <= 10 ? 'neg' : 'sub'">{{ t('inf.raidIn', { d: daysTxt(raidLeft), p: raidPower(s).toFixed(1), def: Math.round(c.defRed * 100) }) }}</div>

    <div class="row small" style="margin-top:8px"><span class="warn">{{ t('inf.score', { n: fmt(endScore(s)) }) }}</span></div>
    <div class="small sub">{{ t('inf.records', { rank: rankName(rec.rank || 0), score: fmt(rec.score || 0), days: rec.days || 0, streak: rec.streak || 0, paid: rec.paid || 0 }) }}</div>
  </div>
</template>
