<script setup>
import { watchEffect, watch, ref, nextTick, computed } from 'vue'
import { ui, game, c, setTab, syncMusic } from './store.js'
import { t } from './i18n.js'
watchEffect(syncMusic)
import { TABS } from './game/constants.js'
import { techTabState, labMissing } from './game/research.js'
import { shipEvery } from './game/market.js'
import { facTabState, hasRobots } from './game/robots.js'
// liczniki na przyciskach zakładek: budynki w budowie, trwające wyprawy, zlecenia LUJ (oferty i przyjęte)
// przycisk TECHNOLOGIE: nieaktywny bez laboratorium, zielony – wszystko zbadane, czerwony – brak naukowców, żółty – brak projektu
const techTab = computed(() => techTabState(game.s, c.value))
const TECH_CLS = { done: 'alldone', nosci: 'tneg', idle: 'twarn', fewsci: 'twarn' }
// przycisk FABRYKA: nieaktywny bez fabryki, zielony – cele osiągnięte, czerwony – fabryki stoją, żółty – brak celów
const facTab = computed(() => facTabState(game.s, c.value))
const FAC_CLS = { done: 'alldone', stall: 'tneg', idle: 'twarn' }
watch(facTab, v => { if (v === 'nofac' && ui.tab === 'fabryka') ui.tab = 'raport' })
watch(() => hasRobots(game.s), v => { if (!v && ui.tab === 'roboty') ui.tab = 'raport' })
const tabCls = k => [{ on: ui.tab === k }, k === 'nauka' && TECH_CLS[techTab.value], k === 'statek' && game.s.dock && 'alldone', k === 'fabryka' && FAC_CLS[facTab.value]]
// przycisk STATEK: aktywny tylko, gdy statek handlowy stoi w dokach; odleciał, gdy zakładka była otwarta – wracamy do raportu
const tabOff = k => (k === 'roboty' && !hasRobots(game.s)) || (k === 'nauka' && techTab.value === 'nolab') || (k === 'fabryka' && facTab.value === 'nofac') || (k === 'statek' && !game.s.dock)
watch(() => game.s && game.s.dock, v => { if (!v && ui.tab === 'statek') ui.tab = 'raport' })
// rozebrano ostatnie laboratorium, gdy była otwarta zakładka TECHNOLOGIE – wracamy do raportu
watch(techTab, v => { if (v === 'nolab' && ui.tab === 'nauka') ui.tab = 'raport' })
const tabTitle = k => counts.value[k] ? t('tab.count.' + k, { n: counts.value[k] }) : k === 'nauka' && techTab.value ? t('tab.tech.' + techTab.value, { n: labMissing(c.value) }) : k === 'roboty' && !hasRobots(game.s) ? t('tab.robots.none') : k === 'fabryka' && facTab.value ? t('tab.fac.' + facTab.value) : k === 'statek' ? (game.s.dock ? t('tab.ship.dock') : t('tab.ship.away', { d: shipEvery(game.s) })) : null
const counts = computed(() => ({ budowa: game.s.q.length, wyprawy: (game.s.exp || []).length, rynek: game.s.ord ? game.s.ord.offers.length + game.s.ord.active.length : 0 }))
import TopStatus from './components/TopStatus.vue'
import ResourceTiles from './components/ResourceTiles.vue'
import BottomBar from './components/BottomBar.vue'
import TurnOverlay from './components/TurnOverlay.vue'
import ScreenOverlay from './components/ScreenOverlay.vue'
import ReportTab from './components/tabs/ReportTab.vue'
import BuildTab from './components/tabs/BuildTab.vue'
import WorkTab from './components/tabs/WorkTab.vue'
import PowerTab from './components/tabs/PowerTab.vue'
import MarketTab from './components/tabs/MarketTab.vue'
import ShipTab from './components/tabs/ShipTab.vue'
import FactoryTab from './components/tabs/FactoryTab.vue'
import RobotsTab from './components/tabs/RobotsTab.vue'
import PolicyTab from './components/tabs/PolicyTab.vue'
import ResearchTab from './components/tabs/ResearchTab.vue'
import ExpeditionsTab from './components/tabs/ExpeditionsTab.vue'
import StatsTab from './components/tabs/StatsTab.vue'
import MapTab from './components/tabs/MapTab.vue'

const PANELS = { raport: ReportTab, budowa: BuildTab, praca: WorkTab, prad: PowerTab, wyprawy: ExpeditionsTab, rynek: MarketTab, statek: ShipTab, fabryka: FactoryTab, roboty: RobotsTab, polityka: PolicyTab, nauka: ResearchTab, statystyki: StatsTab, kolonia: MapTab }
import ConsentBar from './components/ConsentBar.vue'
import MenuScreen from './components/screens/MenuScreen.vue'

// po rozegraniu dni przewiń tak, żeby początek raportu był na górze ekranu
const panel = ref(null)
watch(() => ui.turnsDone, async () => {
  await nextTick()
  const el = panel.value
  if (!el || !el.scrollIntoView) return
  const smooth = !window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
})
</script>

<template>
  <div class="screen">
    <h1>KOLONY<span class="sub"> VIBE</span></h1>
    <TopStatus />
    <ResourceTiles />
    <!-- zakładki: na szerokim ekranie menu boczne po lewej, na wąskim rząd przycisków nad treścią,
         na telefonie (ui.mobile) menu wysuwane z lewej – gestem albo przyciskiem nad treścią -->
    <div class="main">
      <button v-if="ui.mobile" class="tabhead" :aria-label="t('ui.tabs')" @click="ui.drawer = 'tabs'"><span class="ar" aria-hidden="true">☰</span> {{ t('tab.' + ui.tab) }}<span v-if="counts[ui.tab]" class="tcount" aria-hidden="true">{{ counts[ui.tab] }}</span></button>
      <p v-if="ui.mobile && ui.swipeHint" class="swipehint small">{{ t('ui.swipeHint') }}</p>
      <nav class="tabs" :aria-label="t('ui.tabs')">
        <button v-for="[k, l] in TABS" :key="k" :class="tabCls(k)" :disabled="tabOff(k)" :title="tabTitle(k)" @click="setTab(k)">{{ l }}<span v-if="counts[k]" class="tcount" aria-hidden="true">{{ counts[k] }}</span></button>
      </nav>
      <div ref="panel" class="panel"><component :is="PANELS[ui.tab]" /></div>
    </div>
    <BottomBar />
  </div>
  <!-- telefon: menu gry wysuwane z prawej, uchwyty przy krawędziach ekranu i przyciemnienie pod otwartym menu -->
  <template v-if="ui.mobile">
    <div v-if="ui.drawer" class="dshade" @click="ui.drawer = null"></div>
    <aside class="sidemenu" :aria-hidden="ui.drawer !== 'menu'"><MenuScreen /></aside>
    <button v-if="!ui.drawer" class="dhandle l" :aria-label="t('ui.tabs')" @click="ui.drawer = 'tabs'"><span class="ar" aria-hidden="true">»</span>{{ t('ui.tabsHandle') }}</button>
    <button v-if="!ui.drawer" class="dhandle r" :aria-label="t('menu.title')" @click="ui.drawer = 'menu'"><span class="ar" aria-hidden="true">«</span>{{ t('menu.title') }}</button>
  </template>
  <ScreenOverlay />
  <TurnOverlay />
  <ConsentBar />
</template>
