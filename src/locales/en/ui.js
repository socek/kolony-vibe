import { enForm } from '../../plural.js'

// UI: formats, status bar, resource tiles, bottom bar
export default {
  'fmt.days': p => p.n + ' ' + enForm(p.n, 'day', 'days'),
  'fmt.DAYS': p => enForm(p.n, 'DAY', 'DAYS'),
  'fmt.month.0': 'JAN', 'fmt.month.1': 'FEB', 'fmt.month.2': 'MAR', 'fmt.month.3': 'APR', 'fmt.month.4': 'MAY', 'fmt.month.5': 'JUN',
  'fmt.month.6': 'JUL', 'fmt.month.7': 'AUG', 'fmt.month.8': 'SEP', 'fmt.month.9': 'OCT', 'fmt.month.10': 'NOV', 'fmt.month.11': 'DEC',

  'ui.tabs': 'Tabs',
  'ui.tabsHandle': 'TABS',
  'ui.swipeHint': 'Swipe right for tabs, left for the game menu.',
  'top.day': 'DAY {d}/{max}',
  'top.dayFree': 'DAY {d}',
  'top.season': 'SEASON: {n}',
  'top.seasonNext': p => 'in ' + p.n + ' ' + enForm(p.n, 'day', 'days') + ': ' + p.next,
  'top.term': "GOVERNOR'S TERM",
  'top.lastDay': 'LAST DAY!',
  'top.left': p => p.n + ' ' + enForm(p.n, 'DAY', 'DAYS') + ' LEFT',

  'tile.pop': 'Colonists', 'tile.mor': 'Morale', 'tile.food': 'Food', 'tile.energy': 'Energy', 'tile.min': 'Minerals',
  'tile.projNone': 'choose a lab project', 'tile.crDay': 'cr/d', 'tile.projNow': p => p.n + ' · lvl ' + p.l + (p.b ? ' (now +' + p.b + '%)' : '') + (p.d ? ' · next in ' + p.d : ' · stalled'),
  'tile.cr': 'Credits', 'tile.res': 'Research', 'tile.resNow': p => p.n + (p.d ? ' · in ' + p.d : ' · stalled'), 'tile.resNone': 'no project', 'tile.work': 'Workers',
  'tile.depNone': 'deposits: none',
  'tile.dep': p => 'deposits: ' + p.t + ' t' + (p.days != null ? ' · ' + p.days : ''),
  'tile.enDays': 'batteries: last {days}',
  'tile.hunger': 'famine: day {d}/{max}',
  'tile.hungerTomorrow': 'famine starts tomorrow',

  'bar.decide': '⚠ DECISION!',
  'bar.endDay': '▶ END DAY',
  'bar.week': '▶▶ 7 DAYS',
  'bar.weekTitle': 'Fast-forward up to 7 days – stops at important events (key: W)',
  'bar.endTitle': 'Key: Space',
  'bar.devTitle': 'Developer menu',
  'bar.menuTitle': 'Menu',
  'turn.day': 'DAY {d}'
}
