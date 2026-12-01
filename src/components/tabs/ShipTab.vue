<script setup>
import { fitAmount } from '../../game/tradeFit.js'
import { t, locale } from '../../i18n.js'
import { computed, ref, watch } from 'vue'
import { game, ui, shipSell, shipBuy, shipPax, shipRobBuy, shipRobSell } from '../../store.js'
import { shipNet, shipCan, shipOf, shipLoad, shipEvery, paxMax, cargoOf, cargoRobOf, robPrices, robTradeCan, ROB_T } from '../../game/market.js'
import { ROBOTS, robCount, robInScen } from '../../game/robots.js'
import { RES, capOf, shipPrices } from '../../game/constants.js'
import { fmt } from '../../game/format.js'
import PixelIcon from '../PixelIcon.vue'
import MeterBar from '../MeterBar.vue'

// Statek handlowy w dokach: natychmiastowy handel w granicach ładowni i przyjmowanie pasażerów suwakiem
const s = computed(() => game.s)
const sh = computed(() => shipOf(s.value))
const WHY = { hold: 'mk.noHold', cargo: 'mk.noCargo', stock: 'mk.noStock', cr: 'mk.noCr' }
const why0 = (k, r) => t(r === 'room' ? (k === 'food' ? 'mk.noRoomFood' : 'mk.noRoomMin') : WHY[r] || 'mk.noStock')
const rows = computed(() => Object.entries(RES).map(([k, r]) => {
  const p = shipPrices(s.value, k), cap = capOf(s.value, k), n = shipNet(s.value, k)
  const why = { hold: t('mk.noHold'), cargo: t('mk.noCargo'), stock: t('mk.noStock'), room: t(k === 'food' ? 'mk.noRoomFood' : 'mk.noRoomMin'), cr: t('mk.noCr') }
  const fs = fitAmount(d => shipCan(s.value, k, d), ui.qty, -1), fb = fitAmount(d => shipCan(s.value, k, d), ui.qty, 1)
  const sNo = fs.why, bNo = fb.why
  return {
    k, r, p, cap, n, sv: Math.round(p.sell * fs.a), bv: Math.round(p.buy * fb.a), fs, fb,
    sNo: sNo && why[sNo], bNo: bNo && why[bNo]
  }
}))
const pax = computed(() => s.value.dockPax)
const pMax = computed(() => paxMax(s.value))
const paxN = computed(() => (pax.value && pax.value.n) || 0), paxGot = computed(() => (pax.value && pax.value.got) || 0)
// suwak tylko wybiera, ilu zaprosić (od już zaproszonych do wolnych miejsc); zaproszenie wysyła dopiero przycisk
const pick = ref(null)
const paxSel = computed(() => Math.max(paxGot.value, Math.min(pick.value ?? paxGot.value, pMax.value)))
watch(pax, () => { pick.value = null })
const pickPax = (e) => { pick.value = +e.target.value; e.target.value = paxSel.value }
const invite = () => { shipPax(paxSel.value); pick.value = null }
// roboty: handel tylko na statkach, po sztuce
const ROB_WHY = { stock: 'mk.noStockRob', cargo: 'mk.noCargoRob', robRoom: 'mk.noRobRoom', hold: 'mk.noHold', cr: 'mk.noCr' }
const robRows = computed(() => Object.keys(ROBOTS).filter(k => robInScen(s.value, k)).map(k => {
  const p = robPrices(s.value, k), sNo = robTradeCan(s.value, k, -1), bNo = robTradeCan(s.value, k, 1)
  return { k, R: ROBOTS[k], p, ship: cargoRobOf(s.value, k), have: robCount(s.value, k), sNo: sNo && t(ROB_WHY[sNo]), bNo: bNo && t(ROB_WHY[bNo]) }
}))
const num = v => v.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<template>
  <div class="card" style="border-top:0">
    <div class="t"><PixelIcon name="port" />{{ t('sh.n.' + (s.dockLvl || 0)) }}</div>
    <div class="small">{{ t(s.b.port ? 'sh.info' : 'sh.infoShuttle', { h: sh.hold, p: sh.seats, e: shipEvery(s) }) }}</div>
    <div class="small">{{ t('mk.shipInfo') }}</div>
    <div class="row small" data-hold style="margin-top:4px"><span>{{ t('mk.hold', { a: shipLoad(s), b: sh.hold }) }}</span></div>
    <MeterBar :value="shipLoad(s)" :max="sh.hold" :cls="shipLoad(s) >= sh.hold ? 'warn' : ''" />
  </div>
  <div class="row qty">
    <span>{{ t('mk.qty') }}</span>
    <span><button v-for="q in (s.tech.exchange ? [10, 50, 100, 500] : [10, 50, 100])" :key="q" :class="{ on: ui.qty === q }" @click="ui.qty = q">{{ q }} t</button></span>
  </div>
  <div v-for="x in rows" :key="x.k" class="card">
    <div class="row"><span class="t"><PixelIcon :name="x.k" />{{ x.r.n }}</span><span :data-cargo="x.k">{{ t('mk.cargo', { a: cargoOf(s, x.k), b: sh.hold }) }}</span></div>
    <MeterBar :value="cargoOf(s, x.k)" :max="sh.hold" :cls="cargoOf(s, x.k) ? '' : 'warn'" />
    <div class="small">{{ t('mk.colony', { a: fmt(s[x.k]), b: x.cap }) }}</div>
    <div class="row">
      <span class="small">{{ t('mk.prices', { s: num(x.p.sell), b: num(x.p.buy) }) }}</span>
      <span>
        <button :disabled="!!x.sNo" :title="x.sNo || (x.fs.part ? t('mk.partial', { a: x.fs.a, why: why0(x.k, x.fs.cut) }) : null)" :class="{ part: x.fs.part }" @click="shipSell(x.k, x.fs.a)">{{ t('mk.sell', { n: x.sv }) }}<template v-if="x.fs.part"> ({{ x.fs.a }} t)</template></button>
        <button :disabled="!!x.bNo" :title="x.bNo || (x.fb.part ? t('mk.partial', { a: x.fb.a, why: why0(x.k, x.fb.cut) }) : null)" :class="{ part: x.fb.part }" @click="shipBuy(x.k, x.fb.a)">{{ t('mk.buy', { n: x.bv }) }}<template v-if="x.fb.part"> ({{ x.fb.a }} t)</template></button>
      </span>
    </div>
    <div v-if="x.n" class="small" :data-ship="x.k">{{ t(x.n > 0 ? 'mk.shipBuy' : 'mk.shipSell', { a: Math.abs(x.n) }) }}</div>
  </div>
  <!-- koloniści obok żywności i minerałów; bez pasażerów na pokładzie karta jest wyszarzona -->
  <div class="card" :class="{ off: !paxN }" data-pax>
    <div class="row"><span class="t"><PixelIcon name="pop" />{{ t('sh.paxTitle') }}</span><span>{{ t('sh.paxGot', { a: paxGot, n: paxN }) }}</span></div>
    <MeterBar :value="paxN - paxGot" :max="sh.seats || 1" :cls="paxN ? '' : 'warn'" />
    <div class="small">{{ paxN ? t('sh.paxInfo') : t(sh.seats ? 'sh.paxNone' : 'sh.paxShuttle') }}</div>
    <input type="range" min="0" :max="paxN" step="1" :value="paxSel" :disabled="!paxN" :aria-label="t('sh.paxTitle')" @input="pickPax">
    <div class="row small"><span>{{ t('sh.paxPick', { n: paxSel - paxGot }) }}</span><button :disabled="paxSel <= paxGot" data-invite @click="invite">{{ t('sh.paxInvite', { n: paxSel - paxGot }) }}</button></div>
    <div v-if="paxN && pMax < paxN" class="small warn">{{ t('sh.paxRoom', { n: pMax - paxGot }) }}</div>
  </div>
  <div class="card" data-robots>
    <div class="t"><PixelIcon name="robot" />{{ t('sh.robTitle') }}</div>
    <div class="small">{{ t('sh.robInfo', { t: ROB_T }) }}</div>
    <div v-for="x in robRows" :key="x.k" class="job" :class="{ off: !x.ship && !x.have }" :data-shiprob="x.k">
      <div class="row"><span><PixelIcon :name="x.k" />{{ x.R.n }}</span><span class="small">{{ t('sh.robRow', { a: x.ship, b: x.have }) }}</span></div>
      <div class="row">
        <span class="small">{{ t('sh.robPrice', { s: Math.round(x.p.sell), b: Math.round(x.p.buy) }) }}</span>
        <span>
          <button :disabled="!!x.sNo" :title="x.sNo || null" @click="shipRobSell(x.k)">{{ t('mk.sell', { n: Math.round(x.p.sell) }) }}</button>
          <button :disabled="!!x.bNo" :title="x.bNo || null" @click="shipRobBuy(x.k)">{{ t('mk.buy', { n: Math.round(x.p.buy) }) }}</button>
        </span>
      </div>
    </div>
  </div>
</template>
