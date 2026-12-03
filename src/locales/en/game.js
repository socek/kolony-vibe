import { enForm } from '../../plural.js'

// Game logic texts: daily report, fast-forward stop reasons, tutorial hints
const R = Math.round, ws = d => d > 1 ? 'a total of ' : '', dd = (d, t) => d > 1 ? ' (over ' + t('fmt.days', { n: d }) + ')' : ''
// "(1 scientist and 2 engineers)"; saves from before 0.5 only have the latest one trained (_k)
const SPEC_EN = { sci: ['scientist', 'scientists'], eng: ['engineer', 'engineers'], sol: ['soldier', 'soldiers'] }
const list = (a, and) => a.length > 1 ? a.slice(0, -1).join(', ') + ' ' + and + ' ' + a[a.length - 1] : a[0]
const trainedBy = (v, t) => {
  const a = Object.keys(SPEC_EN).filter(T => v[T] > 0).map(T => v[T] + ' ' + enForm(v[T], ...SPEC_EN[T]))
  return a.length ? ' (' + list(a, 'and') + ')' : v._k ? ' (latest: ' + t('spec.' + v._k + '.n').toLowerCase() + ')' : ''
}

export default {
  // daily report: p = { v – data, d – number of days }
  'rep.nobat': (p, t) => 'No batteries' + dd(p.d, t) + ' – surplus energy is lost.', 'rep.nobat.tip': 'Build batteries to store it.',
  'rep.batFull': (p, t) => 'Batteries charged' + dd(p.d, t) + '.',
  'rep.waste': ({ v, d }, t) => R(v.a) < 1 ? null : 'Batteries full – ' + ws(d) + R(v.a) + ' kWh of energy wasted' + dd(d, t) + '.',
  'rep.hunger': ({ v, d, max }, t) => 'FAMINE – day ' + v._day + '/' + max + '! ' + ws(d).replace(/^a/, 'A') + R(v.a) + ' ' + enForm(R(v.a), 'colonist', 'colonists') + ' died' + dd(d, t) + '.',
  'rep.hunger.tip': 'A day of full food (without starvation rations) ends the famine.',
  'rep.hungerHold': ({ v, d, max }, t) => 'Starvation rations' + dd(d, t) + ' – nobody dies, but the famine goes on (day ' + v._day + '/' + max + ').',
  'rep.hungerHold.tip': 'Restore at least normal rations to end it.',
  'rep.stall': (p, t) => 'Construction stalled' + dd(p.d, t) + ' – nobody is working on the construction sites.', 'rep.stall.tip': 'Move the builders up or raise their limit in the WORKERS tab.',
  'rep.short': ({ v, d }, t) => 'Labour shortage' + dd(d, t) + ' – ' + v._miss + ' ' + enForm(v._miss, 'worker', 'workers') + ' missing. Understaffed: ' + v._low + '.',
  'rep.short.tip': 'Set the job order and limits in the WORKERS tab.',
  'rep.black.tip': 'Set the power order in the POWER tab.', 'rep.black': ({ v, d }, t) => 'BLACKOUT' + dd(d, t) + '! Power covers ' + (d > 1 ? 'on average ' : '') + R(v.p / d) + '% of demand.',
  'rep.crowd': (p, t) => 'Overcrowding' + dd(p.d, t) + '.', 'rep.crowd.tip': 'Build housing modules.',
  'rep.synth': ({ v, d }, t) => 'Synthesizers produced ' + ws(d) + R(v.a) + ' t of food' + dd(d, t) + (R(v._m) > 0 ? ' – synthetic food lowers morale (−' + R(v._m) + ').' : '.'),
  'rep.born': ({ v, d }, t) => R(v.a) < 1 ? null : (R(v.a) === 1 ? ws(d).replace(/^a/, 'A') + '1 new colonist was born.' : ws(d).replace(/^a/, 'A') + R(v.a) + ' new colonists were born.'),
  'rep.imm': ({ v, d }) => (R(v.a) < 1 ? '' : 'Invited ' + ws(d) + R(v.a) + ' ' + enForm(R(v.a), 'colonist', 'colonists') + ' from the trade ship to the colony' + (R(v.c) > 0 ? ' (' + R(v.c) + ' thanks to advertising campaigns)' : '') + '.') + (R(v.left) > 0 ? (R(v.a) < 1 ? '' : ' ') + R(v.left) + ' ' + enForm(R(v.left), 'candidate', 'candidates') + ' left with the ship.' : '') || null,
  'rep.emig': ({ v, d }, t) => R(v.a) < 1 ? null : 'Unhappy colonists are leaving: ' + ws(d) + '−' + R(v.a) + dd(d, t) + '.',
  'rep.debt': (p, t) => 'The colony is in debt' + dd(p.d, t) + '! Morale is falling.',
  'rep.loss': ({ v, d }, t) => {
    const f = R(v.f), m = R(v.m)
    if (f < 1 && m < 1) return null
    const where = f >= 1 && m >= 1 ? 'Cold stores and mineral warehouses full' : f >= 1 ? 'Cold stores full' : 'Mineral warehouses full'
    return where + ' – ' + ws(d) + (f >= 1 ? f + ' t of food' : '') + (f >= 1 && m >= 1 ? ' and ' : '') + (m >= 1 ? m + ' t of minerals' : '') + ' lost.'
  },
  'rep.nodep': (p, t) => 'The mines are idle' + dd(p.d, t) + ' – all deposits are exhausted.', 'rep.nodep.tip': 'Send an expedition in the EXPEDITIONS tab.',
  'rep.robBuilt': ({ v, d }, t) => { const a = Object.keys(v).filter(k => k !== 'a' && v[k] > 0).map(k => v[k] + ' × ' + t('rob.' + k + '.n').toLowerCase())
    return 'The factories built ' + ws(d) + v.a + ' ' + enForm(v.a, 'robot', 'robots') + (a.length ? ' (' + a.join(', ') + ')' : '') + dd(d, t) + '.' },
  'rep.robNoMin': ({ v }) => 'The factories are short of minerals for the next robot (' + v._mi + ' t).', 'rep.robNoMin.tip': 'Expand the mines or request minerals.',
  'rep.robNoRoom': (p, t) => 'There is no room for another robot – the factories are waiting' + dd(p.d, t) + '.', 'rep.robNoRoom.tip': 'Build a hangar.',
  'rep.robRot': ({ v, d }, t) => 'Out in the open ' + ws(d) + v.a + ' ' + enForm(v.a, 'robot', 'robots') + ' fell apart' + dd(d, t) + '.', 'rep.robRot.tip': 'Build hangars – robots inside them do not wear out.',
  'rep.trained': ({ v, d }, t) => 'Schools trained ' + ws(d) + v.a + ' ' + enForm(v.a, 'specialist', 'specialists') + trainedBy(v, t) + '.',
  'rep.nosci': ({ v, d }, t) => 'Scientists missing' + dd(d, t) + ' (' + v._n + ' short).',
  'rep.nosci.tip': 'Only they can staff labs and hospitals. Schools train them according to the target (WORKERS tab) – build a school or raise the scientist target.',
  'rep.noeng': ({ v, d }, t) => 'Engineers missing' + dd(d, t) + ' (' + v._n + ' short).',
  'rep.noeng.tip': 'Construction, repairs, mines, power plants and other works run 50% more efficiently with them. Schools train them according to the target (WORKERS tab) – build a school or lower the engineer target.',
  'rep.broke': ({ v, d }, t) => (v.a === 1 ? 'Building breakdown: ' + v._n : 'Building breakdowns: ' + v.a + ' (latest: ' + v._n + ')') + dd(d, t) + '.',
  'rep.broke.tip': 'A broken building does not work until the maintenance crews repair it (WORKERS tab).',
  'rep.tamed': ({ v, d }, t) => 'The pens tamed ' + ws(d) + v.a + ' ' + enForm(v.a, 'purrling', 'purrlings') + '.',
  'rep.ice': ({ v, d }, t) => 'Shipped ' + ws(d) + R(v.a) + ' t of Ceremonial Ice to the Emperor.',
  'rep.emp': ({ v }) => { const a = [], c = v.cr >= 0 ? '+' : '−'
    if (v.sf + v.sm >= 0.5) a.push('took ' + [v.sf >= 0.5 && R(v.sf) + ' t of food', v.sm >= 0.5 && R(v.sm) + ' t of minerals'].filter(Boolean).join(' and '))
    if (v.bf + v.bm >= 0.5) a.push('brought ' + [v.bf >= 0.5 && R(v.bf) + ' t of food', v.bm >= 0.5 && R(v.bm) + ' t of minerals'].filter(Boolean).join(' and '))
    return (a.length ? 'The ship to the Empire ' + a.join(', ') + ' (' + c + R(Math.abs(v.cr)) + ' cr).' : 'The ship to the Empire left empty.') + (R(v.cut) > 0 ? ' It left ' + R(v.cut) + ' t behind – not enough goods, credits or storage room.' : '') },
  'rep.ship': ({ v }, t) => { const a = [], c = v.cr >= 0 ? '+' : '−'
    if (v.sf + v.sm >= 0.5) a.push('sold ' + [v.sf >= 0.5 && R(v.sf) + ' t of food', v.sm >= 0.5 && R(v.sm) + ' t of minerals'].filter(Boolean).join(' and '))
    if (v.bf + v.bm >= 0.5) a.push('brought ' + [v.bf >= 0.5 && R(v.bf) + ' t of food', v.bm >= 0.5 && R(v.bm) + ' t of minerals'].filter(Boolean).join(' and '))
    if (v.rs > 0) a.push('bought ' + v.rs + ' ' + enForm(v.rs, 'robot', 'robots') + ' from the colony')
    if (v.rb > 0) a.push('sold the colony ' + v.rb + ' ' + enForm(v.rb, 'robot', 'robots'))
    return (a.length ? 'The trade ship ' + a.join(', ') + ' (' + c + R(Math.abs(v.cr)) + ' cr).' : 'The trade ship came back empty.') },
  'rep.shipIn': ({ v, d }, t) => (v._l ? 'A ' + t('sh.n.' + v._l).toLowerCase() + ' arrived' : 'A shuttle arrived') + (d > 1 ? ' (' + d + ' times)' : '') + ' – a ' + v._h + ' t hold' + (v._p ? ', with ' + v._p + ' ' + enForm(v._p, 'person', 'people') + ' aboard who want to settle' : '') + '.', 'rep.shipIn.tip': 'Trade and invite colonists in the SHIP tab until the end of the day.',
  'rep.noproj': (p, t) => 'The labs have no project' + dd(p.d, t) + '.', 'rep.noproj.tip': 'All technologies researched – choose a lab project in the TECHNOLOGIES tab.',
  'turn.optDone': '{n} – level {l} reached.',
  'rep.nores': (p, t) => 'The labs have no project' + dd(p.d, t) + '.', 'rep.nores.tip': 'Choose a technology in the TECHNOLOGIES tab.',
  'rep.dayPrefix': 'Day {d}: ', 'rep.calmDay': 'A quiet day in the colony.', 'rep.calmDays': 'Quiet days in the colony.',

  // fast-forward stop reasons: n – name in settings, why – reason in the report
  'stop.halted': p => 'Fast-forward stopped after ' + p.n + ' ' + enForm(p.n, 'day', 'days') + ' – ' + p.why + '.',
  'stop.build.n': 'Construction completed', 'stop.build.why': 'construction completed',
  'stop.research.n': 'Research completed', 'stop.research.why': 'research completed',
  'stop.exp.n': 'Expedition returned', 'stop.exp.why': 'an expedition returned',
  'stop.ship.n': 'Trade ship arrival', 'stop.ship.why': 'a trade ship arrived',
  'stop.camp.n': 'Colonists arriving from an advertising campaign', 'stop.camp.why': 'colonists arrived from a campaign',
  'stop.order.n': 'New HUU order offer', 'stop.order.why': 'new HUU order offer',
  'stop.orderFail.n': 'HUU order deadline passed', 'stop.orderFail.why': 'an order deadline passed',
  'stop.broke.n': 'Building breakdown', 'stop.broke.why': 'building breakdown',
  'stop.collapse.n': 'A building collapsed from old age', 'stop.collapse.why': 'a building collapsed',
  'stop.faunaBad.n': 'Harmful fauna (Purrburg)', 'stop.faunaBad.why': 'fauna attack',
  'stop.faunaGood.n': 'Helpful fauna (Purrburg)', 'stop.faunaGood.why': 'helpful fauna',
  'stop.anomalyBad.n': 'Dangerous time anomaly (Tick-Tock)', 'stop.anomalyBad.why': 'time anomaly',
  'stop.anomalyGood.n': 'Helpful time anomaly (Tick-Tock)', 'stop.anomalyGood.why': 'time anomaly',
  'stop.storm.n': 'Storm (Splashy)', 'stop.storm.why': 'storm',
  'stop.breach.n': 'Hull breach (Windowsill-3)', 'stop.breach.why': 'hull breach',
  'stop.depleted.n': 'Deposit exhausted', 'stop.depleted.why': 'a deposit ran out',
  'stop.nodep.n': 'Mines stopped (no deposits)', 'stop.nodep.why': 'the mines stopped',
  'stop.evBad.n': 'Bad random events (meteorites, epidemic, pirates, flare, failure)', 'stop.evBad.why': 'dangerous event',
  'stop.evGood.n': 'Good random events (supplies, deposit, comet, refugees, holiday)', 'stop.evGood.why': 'random event',
  'stop.hunger.n': 'Start of a famine', 'stop.hunger.why': 'a famine began',
  'stop.black.n': 'Start of a blackout', 'stop.black.why': 'a blackout began',
  'stop.emig.n': 'Start of departures (morale below 25%)', 'stop.emig.why': 'colonists began to leave',
  'stop.short.n': 'Start of a labour shortage', 'stop.short.why': 'a labour shortage began',
  'stop.stall.n': 'Construction stalled (no builders)', 'stop.stall.why': 'construction stalled',
  'stop.nores.n': 'Labs without a project', 'stop.nores.why': 'the labs have no project',
  'stop.loss.n': 'Cold stores or warehouses full – losses began', 'stop.loss.why': 'the stores are full',
  'stop.crowd.n': 'Overcrowding', 'stop.crowd.why': 'overcrowding',
  'stop.debt.n': 'Debt', 'stop.debt.why': 'the colony is in debt',
  'stop.over': 'game over', 'stop.choice': 'a decision to make',

  // tutorial hints
  'hint.short.t': 'Labour shortage',
  'hint.short.d': 'Buildings need more workers than you have. Set the job order in the WORKERS tab – jobs at the top of the list get people first. New colonists (housing modules, advertising campaigns) will give you more workers.',
  'hint.hunger.t': 'A famine has begun',
  'hint.hunger.d': 'More people die with each day of famine, and on day 12 everyone dies. Buy food in the EMPIRE tab or build farms. A day of full food on at least normal rations ends the famine.',
  'hint.black.t': 'Blackout',
  'hint.black.d': 'Buildings use more energy than you produce. Build power plants, or batteries for a reserve, or in the POWER tab move the most important buildings to the top and switch off the ones you can do without for now.',
  'hint.depleted.t': 'A deposit has run out',
  'hint.depleted.d': 'Mines extract from deposits that run out. Send an expedition (EXPEDITIONS tab) with the “DEPOSITS” target to find new ones.',
  'hint.nodep.t': 'The mines are idle',
  'hint.nodep.d': 'There are no deposits left. Send an expedition to look for new ones, and until then buy minerals in the EMPIRE tab.',
  'hint.nores.t': 'The labs have no project',
  'hint.nores.d': 'The scientists are waiting for a task. In the TECHNOLOGIES tab, click a technology and add it to the research queue.',
  'hint.choice.t': 'A decision to make',
  'hint.choice.d': 'Some events need your decision – until then no days are played. If a decision keeps coming back, you can set an automatic answer in the menu → SETTINGS.',
  'hint.broke.t': 'Building breakdown',
  'hint.broke.d': 'Buildings wear out and break. A broken building does not work until the maintenance crews repair it – check their place in the list and their limit in the WORKERS tab.',
  'hint.order.t': 'An order from the HUU',
  'hint.order.d': 'The Human Union of Unity is offering an order (EMPIRE tab). Once accepted it has a deadline and a penalty for failure, but completing it brings a reward and reputation.',
  'hint.crowd.t': 'Overcrowding',
  'hint.crowd.d': 'More people live in the colony than the housing modules can hold. This lowers morale – build more modules.',
  'hint.debt.t': 'The colony is in debt',
  'hint.debt.d': 'Credits have dropped below zero. This lowers morale, and a debt of more than 500 cr ends the game in bankruptcy. Raise taxes, sell surpluses in the EMPIRE tab or complete an HUU order.',
  'hint.build.t': 'First construction completed',
  'hint.build.d': 'Congratulations! The more builders (job order and limit in the WORKERS tab), the faster new buildings go up – but the fewer people work in production.',
  'hint.exp.t': 'An expedition has returned',
  'hint.exp.d': 'Expeditions search for the chosen target, but sometimes they find something else. Soldiers in the team lower the risk of losses, and engineers increase the gain.',
  // game day: messages, game over, start
  'turn.demolished': 'Demolished: {n}.',
  'turn.hungerEnd': 'The famine is over – the colonists are eating their fill again.', 'turn.built': '★ Construction completed: {n}.',
  'turn.collapsed': 'A building collapsed from old age: {n}. It has to be built again from scratch.', 'turn.auto': '(automatic answer)',
  'turn.waiting': '★ {n} – waiting for your decision.',
  'turn.researched': p => '★ The scientists have completed a project: ' + p.n + '! ' + p.d + '.' + (p.next ? ' Now researching: ' + p.next + '.' : ' The research queue is empty.'),
  'turn.researchedTip': 'Choose the next project in the TECHNOLOGIES tab.', 'turn.badge': '★ Badge earned: {n}!',
  'over.famine.t': 'DEATH BY STARVATION', 'over.famine.d': 'The colony starved for {n} days. Nobody survived.',
  'over.win.t': 'VICTORY!', 'over.win.d': 'The scenario goal has been reached.',
  'over.fall.t': 'THE COLONY HAS FALLEN', 'over.fall.d': 'Too few settlers are left to survive.',
  'over.revolt.t': 'REVOLT!', 'over.revolt.d': 'The colonists seized power and sent you back to Earth.',
  'over.bankrupt.t': 'BANKRUPTCY', 'over.bankrupt.d': 'Debts exceeded 500 credits. The Corporation takes over the colony.',
  'over.term.t': 'END OF TERM', 'over.term.d': 'A year has passed. You did not reach the goal, but the colony survived.',
  'state.homeDeposit': 'Home deposit', 'state.welcome': 'Welcome, Governor! Your colony ({n}) has {pop} settlers.',
  'state.goal': 'Goal: {g} within a year ({d} days).',
  'state.goalFree': 'Free play: no goal and no end of term – build as much as you like.',
  'work.base': 'Base (children, the elderly and carers do not work)', 'work.synth': 'of which synthetic food', 'work.hosp': 'Hospitals (fewer sick)', 'work.sick': 'Sick after an epidemic ({d})'
}
