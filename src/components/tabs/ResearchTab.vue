<script setup>
import { t } from '../../i18n.js'
import { computed, ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { game, c, research, unresearch, researchFirst, chooseProject } from '../../store.js'
import { PROJECTS, PATENT_CR, projAvail, optLevel, optCost, optPct } from '../../game/projects.js'
import { TECH, TECH_BRANCHES, techReqs, techReady } from '../../game/constants.js'
import { num, daysTxt } from '../../game/format.js'
import { techPct, techEta, nextTech } from '../../game/calc.js'
import { techState, canQueue, techDepth, techTabState, labMissing, TECH_STATE_CLS } from '../../game/research.js'
import { techAvail } from '../../game/scenarios.js'
// zwykłe drzewo – bez technologii Imperium (te są osobno, na górze zakładki)
const techKeys = () => Object.keys(TECH).filter(k => !TECH[k].imp && techAvail(game.s, k))
import MeterBar from '../MeterBar.vue'

const s = computed(() => game.s)
// status badań – ten sam tekst i kolor co na przycisku TECHNOLOGIE
const tstate = computed(() => techTabState(s.value, c.value))
const sel = ref(null)
const STATE_TXT = new Proxy({}, { get: (_, k) => t('rt.st.' + String(k)) })

// na wąskim ekranie lista zamiast schematu
const narrow = ref(false)
let mq
const onMq = () => { narrow.value = mq.matches }
onMounted(() => { mq = window.matchMedia('(max-width: 619px)'); onMq(); mq.addEventListener('change', onMq) })
onUnmounted(() => mq && mq.removeEventListener('change', onMq))

const info = k => {
  const st = s.value, state = techState(st, k)
  const qi = (st.rq || []).indexOf(k)
  return { k, t: TECH[k], state, pct: techPct(st, k), qpos: qi >= 0 ? qi + 1 : null }
}

// Układ schematu: kolumny = gałęzie, wiersze = poziom w drzewie (technologie z tym samym poziomem
// w jednej gałęzi dostają kolejne wiersze)
const layout = computed(() => {
  const ks = techKeys(), depths = Object.fromEntries(ks.map(k => [k, techDepth(k)]))
  const maxD = Math.max(...Object.values(depths))
  const rowsAt = d => Math.max(...TECH_BRANCHES.map(b => ks.filter(k => TECH[k].g === b.k && depths[k] === d).length), 1)
  const start = []
  let r = 1
  for (let d = 0; d <= maxD; d++) { start[d] = r; r += rowsAt(d) }
  const pos = {}
  TECH_BRANCHES.forEach((b, ci) => {
    const used = {}
    ks.filter(k => TECH[k].g === b.k).sort((a, z) => depths[a] - depths[z]).forEach(k => {
      const d = depths[k]
      pos[k] = { col: ci + 1, row: start[d] + (used[d] = (used[d] ?? -1) + 1) }
    })
  })
  return pos
})

// technologie Imperium odblokowane zleceniami LUJ, z terminem zlecenia (jeśli jeszcze trwa)
const impList = computed(() => (s.value.impTech || []).filter(k => TECH[k] && techAvail(s.value, k)).map(k => {
  const o = ((s.value.ord && s.value.ord.active) || []).find(x => x.kind === 'tech' && x.tech === k)
  return { k, left: o ? o.deadline - s.value.m : null }
}))
const queueList = computed(() => (s.value.rq || []).map(k => TECH[k].n))
const selInfo = computed(() => sel.value && info(sel.value))
// zamykanie okienka z opisem klawiszem Esc
// (w fazie przechwytywania i z preventDefault, żeby globalny skrót Esc nie otwierał przy tym menu)
const onKey = e => { if (e.key === 'Escape' && sel.value) { sel.value = null; e.preventDefault() } }
onMounted(() => window.addEventListener('keydown', onKey, true))
onUnmounted(() => window.removeEventListener('keydown', onKey, true))
// po akcji (kolejka, badaj teraz, usuń) okienko się zamyka
const act = (f, k) => { f(k); sel.value = null }

// strzałki wymagań rysowane na podstawie położenia bloków
const grid = ref(null)
const arrows = ref([])
const size = ref({ w: 0, h: 0 })
function drawArrows() {
  const g = grid.value
  if (!g) return
  // pozycje względem schematu z offset* (a nie getBoundingClientRect) – nie zależą od powiększenia strony (CSS zoom)
  const box = { left: 0, top: 0, width: g.offsetWidth, height: g.offsetHeight }
  size.value = { w: box.width, h: box.height }
  const rect = k => {
    const el = g.querySelector('[data-tech="' + k + '"]')
    return el && { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, bottom: el.offsetTop + el.offsetHeight }
  }
  const pos = layout.value
  // czy w kolumnie col między wierszami a i b (wyłącznie) stoi jakiś blok
  const blocked = (col, a, b) => Object.values(pos).some(p => p.col === col && p.row > a && p.row < b)
  // różne źródła wchodzące do tego samego wiersza dostają różne wysokości poziomych linii
  const lanes = {}
  const lane = (row, src) => { const l = lanes[row] || (lanes[row] = []); if (!l.includes(src)) l.push(src); return l.indexOf(src) }
  const out = []
  for (const k of techKeys()) {
    const to = rect(k), pt = pos[k]
    for (const r of TECH[k].req) {
      const from = rect(r), pf = pos[r]
      if (!from || !to) continue
      const x1 = from.left + from.width / 2 - box.left, y1 = from.bottom - box.top
      const x2 = to.left + to.width / 2 - box.left, y2 = to.top - box.top
      let d
      if (pf.col === pt.col && !blocked(pf.col, pf.row, pt.row)) d = `M${x1},${y1} V${y2 - 1}`
      else {
        const ym = y2 - 6 - lane(pt.row, r) * 4
        if (blocked(pf.col, pf.row, pt.row)) {
          // pionowo szczeliną po lewej stronie kolumny źródła, żeby nie przechodzić przez inne bloki
          const cx = Math.max(3, from.left - box.left - 5)
          d = `M${x1},${y1} V${y1 + 5} H${cx} V${ym} H${x2} V${y2 - 1}`
        } else d = `M${x1},${y1} V${ym} H${x2} V${y2 - 1}`
      }
      out.push({ k: r + '-' + k, d, from: r, to: k })
    }
  }
  arrows.value = out
}
const arrowCls = a => sel.value && (a.from === sel.value || a.to === sel.value) ? 'hi' : s.value.tech[a.from] ? 'done' : ''
let ro
onMounted(() => { ro = new ResizeObserver(drawArrows); watch(grid, g => { if (g) { ro.observe(g); nextTick(drawArrows) } }, { immediate: true }); watch(sel, () => nextTick(drawArrows)) })
onUnmounted(() => ro && ro.disconnect())
</script>

<template>
  <!-- technologie Imperium (zlecenia LUJ) – na górze zakładki, poza zwykłym drzewem -->
  <div v-if="impList.length" class="card timp" data-imp>
    <div class="t">{{ t('rt.imp') }}</div>
    <div class="small">{{ t('rt.impInfo') }}</div>
    <button v-for="x in impList" :key="x.k" :data-tech="x.k" class="tblock tlist" :class="[info(x.k).state, { sel: sel === x.k }]" @click="sel = sel === x.k ? null : x.k">
      <span class="tname">{{ TECH[x.k].n }}</span>
      <span class="tmeta">{{ TECH[x.k].d }} · {{ t('rt.pts', { n: TECH[x.k].c }) }} · {{ info(x.k).qpos ? t('rt.qpos', { n: info(x.k).qpos }) : STATE_TXT[info(x.k).state] }}<template v-if="x.left !== null && info(x.k).state !== 'done'"> · <span :class="x.left < 5 ? 'neg' : 'warn'">{{ t('rt.impOrder', { d: daysTxt(Math.max(1, x.left + 1)) }) }}</span></template></span>
      <MeterBar v-if="info(x.k).state !== 'done' && info(x.k).pct > 0" :value="info(x.k).pct" :max="100" />
    </button>
  </div>
  <!-- całe drzewo zbadane: projekty laboratoriów (patenty albo powtarzalne optymalizacje) -->
  <div v-if="c.labIdle || s.proj" class="card tproj" data-proj>
    <div class="t">{{ t('proj.title') }}</div>
    <div class="small">{{ t('proj.info') }}</div>
    <button v-for="k in PROJECTS.filter(k => projAvail(s, k))" :key="k" :data-project="k" class="tblock tlist" :class="{ sel: s.proj === k }" @click="chooseProject(k)">
      <span class="tname">{{ t('proj.' + k + '.n') }}<template v-if="k !== 'patent' && optLevel(s, k)"> · {{ t('proj.level', { n: optLevel(s, k) }) }}</template><template v-if="s.proj === k"> · <span class="warn">{{ t('proj.active') }}</span></template></span>
      <span class="tmeta">{{ t('proj.' + k + '.d', { n: PATENT_CR }) }} · <template v-if="k === 'patent'">{{ t('proj.perDay', { n: Math.round(c.resProd * PATENT_CR) }) }}</template><template v-else>{{ t('proj.cost', { n: optCost(s, k) }) }}</template></span>
      <MeterBar v-if="k !== 'patent' && optPct(s, k) > 0" :value="optPct(s, k)" :max="100" />
    </button>
  </div>
  <div v-if="tstate && tstate !== 'nolab'" class="card tstatus" :class="TECH_STATE_CLS[tstate]" data-tstatus>{{ t('tab.tech.' + tstate, { n: labMissing(c) }) }}</div>
  <div class="small">
    {{ t('rt.info', { n: num(c.resProd) }) }}
    <span v-if="!s.b.lab" class="warn">{{ t('rt.noLab') }}</span>
  </div>
  <div class="card">
    <div class="row">
      <span>{{ t('rt.active') }} <span :class="s.rs ? 'warn' : nextTech(s) ? 'neg' : 'pos'">{{ s.rs ? TECH[s.rs].n + ' · ' + Math.floor(techPct(s, s.rs)) + '% · ' + techEta(s, s.rs, c) : nextTech(s) ? t('rt.nothing') : t('rp.allDone') }}</span></span>
    </div>
    <div class="small">{{ t('rt.queue') }} {{ queueList.length ? queueList.join(' → ') : t('rt.empty') }}</div>
  </div>

  <!-- szczegóły wybranej technologii – okienko na wierzchu drzewa (kliknięcie obok albo Esc zamyka) -->
  <div v-if="selInfo" class="tpop" @click.self="sel = null">
  <div class="card tdetail" role="dialog" :aria-label="selInfo.t.n">
    <div class="row"><span class="t">{{ selInfo.t.n }}</span><span :class="'st-' + selInfo.state">{{ STATE_TXT[selInfo.state] }}</span></div>
    <div class="small">{{ selInfo.t.d }}</div>
    <div class="small">{{ t('rt.cost', { n: selInfo.t.c }) }}<template v-if="selInfo.pct > 0 && selInfo.state !== 'done'"> · {{ t('rt.progress', { n: Math.floor(selInfo.pct) }) }}</template></div>
    <div v-if="techReqs(s, selInfo.k).length" class="small">{{ t('rt.requires') }}
      <template v-for="(r, i) in techReqs(s, selInfo.k)" :key="r"><span :class="s.tech[r] ? 'pos' : 'neg'">{{ TECH[r].n }}</span>{{ i < techReqs(s, selInfo.k).length - 1 ? ', ' : '' }}</template>
    </div>
    <div class="btns">
      <button v-if="canQueue(s, selInfo.k)" @click="act(research, selInfo.k)">{{ t('rt.add') }}</button>
      <button v-if="selInfo.state === 'ready' || selInfo.state === 'queued'" :disabled="selInfo.state === 'queued' && !techReady(s, selInfo.k)" @click="act(researchFirst, selInfo.k)">{{ t('rt.now') }}</button>
      <button v-if="selInfo.state === 'queued' || selInfo.state === 'active'" @click="act(unresearch, selInfo.k)">{{ t('rt.remove') }}</button>
      <button @click="sel = null">{{ t('common.close') }}</button>
    </div>
  </div>
  </div>

  <!-- schemat blokowy -->
  <div v-if="!narrow" class="ttree-wrap">
    <div class="ttree-head">
      <div v-for="b in TECH_BRANCHES" :key="b.k" class="tbranch" :style="{ '--g': b.color }">{{ b.n }}</div>
    </div>
    <div ref="grid" class="ttree">
      <svg class="tarrows" :width="size.w" :height="size.h" aria-hidden="true">
        <defs>
          <marker v-for="[m, col] in [['base', 'var(--text)'], ['done', 'var(--green)'], ['hi', 'var(--white)']]" :id="'tarr-' + m" :key="m" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L6,3 L0,6 z" :fill="col" /></marker>
        </defs>
        <path v-for="a in arrows" :key="a.k" :d="a.d" class="tarrow" :class="arrowCls(a)" fill="none" :marker-end="'url(#tarr-' + (arrowCls(a) || 'base') + ')'" />
      </svg>
      <button v-for="(p, k) in layout" :key="k" :data-tech="k" class="tblock" :class="[info(k).state, { sel: sel === k }]"
        :style="{ gridColumn: p.col, gridRow: p.row }" @click="sel = sel === k ? null : k">
        <span class="tname">{{ TECH[k].n }}</span>
        <span class="tmeta">{{ t('rt.pts', { n: TECH[k].c }) }} · {{ info(k).qpos ? t('rt.qpos', { n: info(k).qpos }) : STATE_TXT[info(k).state] }}</span>
        <MeterBar v-if="info(k).state !== 'done' && info(k).pct > 0" :value="info(k).pct" :max="100" />
      </button>
    </div>
  </div>

  <!-- lista na telefonie -->
  <template v-else>
    <template v-for="b in TECH_BRANCHES" :key="b.k">
      <div class="grph" :style="{ '--g': b.color }">{{ b.n }}</div>
      <button v-for="k in techKeys().filter(x => TECH[x].g === b.k)" :key="k" :data-tech="k" class="tblock tlist" :class="[info(k).state, { sel: sel === k }]" @click="sel = sel === k ? null : k">
        <span class="tname">{{ TECH[k].n }}</span>
        <span class="tmeta">{{ t('rt.pts', { n: TECH[k].c }) }} · {{ info(k).qpos ? t('rt.qpos', { n: info(k).qpos }) : STATE_TXT[info(k).state] }}<template v-if="techReqs(s, k).length"> · {{ t('rt.req') }} {{ techReqs(s, k).map(r => TECH[r].n).join(', ') }}</template></span>
        <MeterBar v-if="info(k).state !== 'done' && info(k).pct > 0" :value="info(k).pct" :max="100" />
      </button>
    </template>
  </template>

</template>
