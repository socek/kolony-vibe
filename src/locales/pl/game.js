import { plForm } from '../../plural.js'

// Teksty logiki gry: raport dnia, powody zatrzymania, podpowiedzi samouczka
const R = Math.round, ws = d => d > 1 ? 'w sumie ' : '', dd = (d, t) => d > 1 ? ' (przez ' + t('fmt.days', { n: d }) + ')' : ''
// „(1 naukowiec i 2 inżynierowie)”; zapisy sprzed 0.5 mają tylko ostatnio wykształconego (_k)
const SPEC_PL = { sci: ['naukowiec', 'naukowcy', 'naukowców'], eng: ['inżynier', 'inżynierowie', 'inżynierów'], sol: ['żołnierz', 'żołnierze', 'żołnierzy'] }
const list = (a, and) => a.length > 1 ? a.slice(0, -1).join(', ') + ' ' + and + ' ' + a[a.length - 1] : a[0]
const trainedBy = (v, t) => {
  const a = Object.keys(SPEC_PL).filter(T => v[T] > 0).map(T => v[T] + ' ' + plForm(v[T], ...SPEC_PL[T]))
  return a.length ? ' (' + list(a, 'i') + ')' : v._k ? ' (ostatnio: ' + t('spec.' + v._k + '.n').toLowerCase() + ')' : ''
}

export default {
  // raport dnia: p = { v – dane, d – liczba dni }
  'rep.nobat': (p, t) => 'Brak baterii' + dd(p.d, t) + ' – nadwyżka energii przepada.', 'rep.nobat.tip': 'Zbuduj baterie, żeby ją magazynować.',
  'rep.batFull': (p, t) => 'Baterie naładowane' + dd(p.d, t) + '.',
  'rep.waste': ({ v, d }, t) => R(v.a) < 1 ? null : 'Baterie pełne – zmarnowano ' + ws(d) + R(v.a) + ' kWh energii' + dd(d, t) + '.',
  'rep.hunger': ({ v, d, max }, t) => 'GŁÓD – dzień ' + v._day + '/' + max + '! ' + (R(v.a) === 1 ? 'Zmarł ' + ws(d) + '1 kolonista' : 'Zmarło ' + ws(d) + R(v.a) + ' kolonistów') + dd(d, t) + '.',
  'rep.hunger.tip': 'Dzień pełnego jedzenia (bez racji głodowych) kończy głód.',
  'rep.hungerHold': ({ v, d, max }, t) => 'Racje głodowe' + dd(d, t) + ' – nikt nie umiera, ale głód trwa (dzień ' + v._day + '/' + max + ').',
  'rep.hungerHold.tip': 'Przywróć co najmniej normalne racje, żeby go zakończyć.',
  'rep.stall': (p, t) => 'Budowa stoi' + dd(p.d, t) + ' – nikt nie pracuje na placach budowy.', 'rep.stall.tip': 'Przesuń budowniczych wyżej albo zwiększ ich limit w zakładce PRACOWNICY.',
  'rep.short': ({ v, d }, t) => 'Brak rąk do pracy' + dd(d, t) + ' – brakuje ' + v._miss + ' ' + (v._miss === 1 ? 'pracownika' : 'pracowników') + '. Niedoobsadzone: ' + v._low + '.',
  'rep.short.tip': 'Kolejność zadań i limity ustawisz w zakładce PRACOWNICY.',
  'rep.black.tip': 'Kolejność zasilania ustawisz w zakładce ELEKTRYCZNOŚĆ.', 'rep.black': ({ v, d }, t) => 'BLACKOUT' + dd(d, t) + '! Zasilanie pokrywa ' + (d > 1 ? 'średnio ' : '') + R(v.p / d) + '% potrzeb.',
  'rep.crowd': (p, t) => 'Przeludnienie' + dd(p.d, t) + '.', 'rep.crowd.tip': 'Zbuduj moduły mieszkalne.',
  'rep.synth': ({ v, d }, t) => 'Syntezatory wytworzyły ' + ws(d) + R(v.a) + ' t żywności' + dd(d, t) + (R(v._m) > 0 ? ' – syntetyczne jedzenie obniża morale (−' + R(v._m) + ').' : '.'),
  'rep.born': ({ v, d }, t) => R(v.a) < 1 ? null : (R(v.a) === 1 ? 'Urodził się ' + ws(d) + '1 nowy kolonista.' : 'Urodziło się ' + ws(d) + R(v.a) + ' nowych kolonistów.'),
  'rep.imm': ({ v, d }) => (R(v.a) < 1 ? '' : 'Ze statku handlowego zaproszono do kolonii ' + ws(d) + R(v.a) + ' ' + plForm(R(v.a), 'kolonistę', 'kolonistów', 'kolonistów') + (R(v.c) > 0 ? ' (' + R(v.c) + ' dzięki kampaniom reklamowym)' : '') + '.') + (R(v.left) > 0 ? (R(v.a) < 1 ? '' : ' ') + R(v.left) + ' ' + plForm(R(v.left), 'chętny odleciał', 'chętnych odleciało', 'chętnych odleciało') + ' ze statkiem.' : '') || null,
  'rep.emig': ({ v, d }, t) => R(v.a) < 1 ? null : 'Niezadowoleni koloniści odlatują: ' + ws(d) + '−' + R(v.a) + dd(d, t) + '.',
  'rep.debt': (p, t) => 'Kolonia jest zadłużona' + dd(p.d, t) + '! Morale spada.',
  'rep.loss': ({ v, d }, t) => {
    const f = R(v.f), m = R(v.m)
    if (f < 1 && m < 1) return null
    const where = f >= 1 && m >= 1 ? 'Chłodnie i magazyny minerałów pełne' : f >= 1 ? 'Chłodnie pełne' : 'Magazyny minerałów pełne'
    return where + ' – stracono ' + ws(d) + (f >= 1 ? f + ' t żywności' : '') + (f >= 1 && m >= 1 ? ' i ' : '') + (m >= 1 ? m + ' t minerałów' : '') + '.'
  },
  'rep.nodep': (p, t) => 'Kopalnie stoją' + dd(p.d, t) + ' – wszystkie złoża są wyczerpane.', 'rep.nodep.tip': 'Wyślij wyprawę w zakładce WYPRAWY.',
  'rep.robBuilt': ({ v, d }, t) => { const a = Object.keys(v).filter(k => k !== 'a' && v[k] > 0).map(k => v[k] + ' × ' + t('rob.' + k + '.n').toLowerCase())
    return 'Fabryki zbudowały ' + ws(d) + v.a + ' ' + plForm(v.a, 'robota', 'roboty', 'robotów') + (a.length ? ' (' + a.join(', ') + ')' : '') + dd(d, t) + '.' },
  'rep.robNoMin': ({ v }) => 'Fabrykom brakuje minerałów na kolejnego robota (' + v._mi + ' t).', 'rep.robNoMin.tip': 'Rozbuduj kopalnie albo zamów minerały.',
  'rep.robNoRoom': (p, t) => 'Nie ma miejsca na kolejnego robota – fabryki czekają' + dd(p.d, t) + '.', 'rep.robNoRoom.tip': 'Zbuduj hangar.',
  'rep.robRot': ({ v, d }, t) => 'Pod gołym niebem ' + (v.a === 1 ? 'rozpadł się ' + ws(d) + '1 robot' : 'rozpadło się ' + ws(d) + v.a + ' robotów') + dd(d, t) + '.', 'rep.robRot.tip': 'Zbuduj hangary – w nich roboty nie niszczeją.',
  'rep.trained': ({ v, d }, t) => 'Szkoły wykształciły ' + ws(d) + v.a + ' ' + (v.a === 1 ? 'specjalistę' : 'specjalistów') + trainedBy(v, t) + '.',
  'rep.nosci': ({ v, d }, t) => 'Brakuje naukowców' + dd(d, t) + ' (brakuje ' + v._n + ').',
  'rep.nosci.tip': 'Laboratoria i szpitale obsadzają tylko oni. Szkoły kształcą ich według celu (zakładka PRACOWNICY) – zbuduj szkołę albo podnieś cel naukowców.',
  'rep.noeng': ({ v, d }, t) => 'Brakuje inżynierów' + dd(d, t) + ' (brakuje ' + v._n + ').',
  'rep.noeng.tip': 'Budowy, naprawy, kopalnie, elektrownie i inne zakłady pracują z nimi o 50% wydajniej. Szkoły kształcą ich według celu (zakładka PRACOWNICY) – zbuduj szkołę albo obniż cel inżynierów.',
  'rep.broke': ({ v, d }, t) => (v.a === 1 ? 'Awaria budynku: ' + v._n : 'Awarie budynków: ' + v.a + ' (ostatnia: ' + v._n + ')') + dd(d, t) + '.',
  'rep.broke.tip': 'Zepsuty budynek nie pracuje, dopóki konserwatorzy go nie naprawią (zakładka PRACOWNICY).',
  'rep.tamed': ({ v, d }, t) => 'Zagrody oswoiły ' + ws(d) + v.a + ' ' + plForm(v.a, 'mruczka', 'mruczki', 'mruczków') + '.',
  'rep.ice': ({ v, d }, t) => 'Wysłano ' + ws(d) + R(v.a) + ' t Lodu Ceremonialnego do Imperatora.',
  'rep.emp': ({ v }) => { const a = [], c = v.cr >= 0 ? '+' : '−'
    if (v.sf + v.sm >= 0.5) a.push('zabrał ' + [v.sf >= 0.5 && R(v.sf) + ' t żywności', v.sm >= 0.5 && R(v.sm) + ' t minerałów'].filter(Boolean).join(' i '))
    if (v.bf + v.bm >= 0.5) a.push('przywiózł ' + [v.bf >= 0.5 && R(v.bf) + ' t żywności', v.bm >= 0.5 && R(v.bm) + ' t minerałów'].filter(Boolean).join(' i '))
    return (a.length ? 'Statek do Imperium ' + a.join(', ') + ' (' + c + R(Math.abs(v.cr)) + ' kr).' : 'Statek do Imperium poleciał pusty.') + (R(v.cut) > 0 ? ' Nie zabrał ' + R(v.cut) + ' t – zabrakło towaru, kredytów albo miejsca w magazynach.' : '') },
  'rep.ship': ({ v }, t) => { const a = [], c = v.cr >= 0 ? '+' : '−'
    if (v.sf + v.sm >= 0.5) a.push('sprzedał ' + [v.sf >= 0.5 && R(v.sf) + ' t żywności', v.sm >= 0.5 && R(v.sm) + ' t minerałów'].filter(Boolean).join(' i '))
    if (v.bf + v.bm >= 0.5) a.push('przywiózł ' + [v.bf >= 0.5 && R(v.bf) + ' t żywności', v.bm >= 0.5 && R(v.bm) + ' t minerałów'].filter(Boolean).join(' i '))
    if (v.rs > 0) a.push('kupił od kolonii ' + v.rs + ' ' + plForm(v.rs, 'robota', 'roboty', 'robotów'))
    if (v.rb > 0) a.push('sprzedał kolonii ' + v.rb + ' ' + plForm(v.rb, 'robota', 'roboty', 'robotów'))
    return (a.length ? 'Statek handlowy ' + a.join(', ') + ' (' + c + R(Math.abs(v.cr)) + ' kr).' : 'Statek handlowy wrócił pusty.') },
  'rep.shipIn': ({ v, d }, t) => (v._l ? 'Przyleciał ' + t('sh.n.' + v._l).toLowerCase() : 'Przyleciał wahadłowiec') + (d > 1 ? ' (' + d + ' razy)' : '') + ' – ładownia ' + v._h + ' t' + (v._p ? ', na pokładzie ' + v._p + ' ' + plForm(v._p, 'chętny', 'chętnych', 'chętnych') + ' do osiedlenia się' : '') + '.', 'rep.shipIn.tip': 'Handluj i zaproś kolonistów w zakładce STATEK do końca dnia.',
  'rep.noproj': (p, t) => 'Laboratoria nie mają projektu' + dd(p.d, t) + '.', 'rep.noproj.tip': 'Wszystkie technologie zbadane – wybierz projekt laboratoriów w zakładce TECHNOLOGIE.',
  'turn.optDone': '{n} – osiągnięto poziom {l}.',
  'rep.nores': (p, t) => 'Laboratoria nie mają projektu' + dd(p.d, t) + '.', 'rep.nores.tip': 'Wybierz technologię w zakładce TECHNOLOGIE.',
  'rep.dayPrefix': 'Dzień {d}: ', 'rep.calmDay': 'Spokojny dzień w kolonii.', 'rep.calmDays': 'Spokojne dni w kolonii.',
  // powody zatrzymania przewijania i podpowiedzi samouczka
  'stop.halted': p => 'Przewijanie zatrzymane po ' + p.n + ' ' + (p.n === 1 ? 'dniu' : 'dniach') + ' – ' + p.why + '.',
  'stop.build.n': 'Ukończenie budowy', 'stop.build.why': 'ukończono budowę',
  'stop.research.n': 'Ukończenie badań', 'stop.research.why': 'ukończono badania',
  'stop.exp.n': 'Powrót wyprawy', 'stop.exp.why': 'wróciła wyprawa',
  'stop.ship.n': 'Przylot statku handlowego', 'stop.ship.why': 'przyleciał statek handlowy',
  'stop.camp.n': 'Przybycie kolonistów z kampanii reklamowej', 'stop.camp.why': 'przybyli koloniści z kampanii',
  'stop.order.n': 'Nowa oferta zlecenia LUJ', 'stop.order.why': 'nowa oferta zlecenia LUJ',
  'stop.orderFail.n': 'Minął termin zlecenia LUJ', 'stop.orderFail.why': 'minął termin zlecenia',
  'stop.broke.n': 'Awaria budynku', 'stop.broke.why': 'awaria budynku',
  'stop.collapse.n': 'Budynek rozpadł się ze starości', 'stop.collapse.why': 'budynek się rozpadł',
  'stop.faunaBad.n': 'Szkodliwa fauna (Mruczysko)', 'stop.faunaBad.why': 'atak fauny',
  'stop.faunaGood.n': 'Pomocna fauna (Mruczysko)', 'stop.faunaGood.why': 'pomocna fauna',
  'stop.anomalyBad.n': 'Groźna anomalia czasu (Tik-Tak)', 'stop.anomalyBad.why': 'anomalia czasu',
  'stop.anomalyGood.n': 'Pomocna anomalia czasu (Tik-Tak)', 'stop.anomalyGood.why': 'anomalia czasu',
  'stop.storm.n': 'Sztorm (Chlupotka)', 'stop.storm.why': 'sztorm',
  'stop.breach.n': 'Rozszczelnienie (Parapet-3)', 'stop.breach.why': 'rozszczelnienie',
  'stop.depleted.n': 'Wyczerpanie złoża', 'stop.depleted.why': 'wyczerpano złoże',
  'stop.nodep.n': 'Kopalnie stanęły (brak złóż)', 'stop.nodep.why': 'kopalnie stanęły',
  'stop.evBad.n': 'Złe zdarzenia losowe (meteoryty, epidemia, piraci, rozbłysk, awaria)', 'stop.evBad.why': 'groźne zdarzenie',
  'stop.evGood.n': 'Dobre zdarzenia losowe (dostawy, złoże, kometa, uchodźcy, święto)', 'stop.evGood.why': 'zdarzenie losowe',
  'stop.hunger.n': 'Początek głodu', 'stop.hunger.why': 'zaczął się głód',
  'stop.black.n': 'Początek blackoutu', 'stop.black.why': 'zaczął się blackout',
  'stop.emig.n': 'Początek odlotów (morale poniżej 25%)', 'stop.emig.why': 'koloniści zaczęli odlatywać',
  'stop.short.n': 'Początek braku rąk do pracy', 'stop.short.why': 'zabrakło rąk do pracy',
  'stop.stall.n': 'Budowa stanęła (brak budowniczych)', 'stop.stall.why': 'budowa stanęła',
  'stop.nores.n': 'Laboratoria bez projektu', 'stop.nores.why': 'laboratoria nie mają projektu',
  'stop.loss.n': 'Pełne chłodnie lub magazyny – zaczęły się straty', 'stop.loss.why': 'magazyny są pełne',
  'stop.crowd.n': 'Przeludnienie', 'stop.crowd.why': 'przeludnienie',
  'stop.debt.n': 'Zadłużenie', 'stop.debt.why': 'kolonia jest zadłużona',
  'stop.over': 'koniec gry', 'stop.choice': 'decyzja do podjęcia',
  'hint.short.t': 'Brakuje rąk do pracy',
  'hint.short.d': 'Budynki potrzebują więcej pracowników, niż masz. W zakładce PRACOWNICY ustaw kolejność zadań – te na górze listy dostaną ludzi jako pierwsze. Więcej pracowników dadzą nowi koloniści (moduły mieszkalne, kampanie reklamowe).',
  'hint.hunger.t': 'Zaczął się głód',
  'hint.hunger.d': 'Z każdym dniem głodu umiera więcej osób, a 12. dnia giną wszyscy. Kup żywność w zakładce IMPERIUM albo zbuduj farmy. Głód kończy dzień pełnego jedzenia przy co najmniej normalnych racjach.',
  'hint.black.t': 'Blackout',
  'hint.black.d': 'Budynki zużywają więcej energii, niż produkujesz. Zbuduj elektrownie albo baterie na zapas, albo w zakładce ELEKTRYCZNOŚĆ przesuń najważniejsze budynki na górę listy i odłącz te, bez których na razie się obejdziesz.',
  'hint.depleted.t': 'Złoże się wyczerpało',
  'hint.depleted.d': 'Kopalnie wydobywają ze złóż, które się kończą. Wyślij wyprawę (zakładka WYPRAWY) z celem „ZŁOŻA”, żeby znaleźć nowe.',
  'hint.nodep.t': 'Kopalnie stoją',
  'hint.nodep.d': 'Nie ma już żadnych złóż. Wyślij wyprawę w poszukiwaniu nowych, a do tego czasu kupuj minerały w zakładce IMPERIUM.',
  'hint.nores.t': 'Laboratoria nie mają projektu',
  'hint.nores.d': 'Naukowcy czekają na zadanie. W zakładce TECHNOLOGIE kliknij technologię i dodaj ją do kolejki badań.',
  'hint.choice.t': 'Decyzja do podjęcia',
  'hint.choice.d': 'Niektóre zdarzenia wymagają twojej decyzji – do tego czasu dni się nie rozgrywają. Jeśli jakaś decyzja się powtarza, w menu → USTAWIENIA możesz ustawić odpowiedź automatyczną.',
  'hint.broke.t': 'Awaria budynku',
  'hint.broke.d': 'Budynki się zużywają i psują. Zepsuty budynek nie pracuje, dopóki go nie naprawią konserwatorzy – sprawdź ich miejsce na liście i limit w zakładce PRACOWNICY.',
  'hint.order.t': 'Zlecenie od LUJ',
  'hint.order.d': 'Ludzka Unia Jedności proponuje zlecenie (zakładka IMPERIUM). Przyjęte ma termin i karę za niewykonanie, ale wykonane daje nagrodę i reputację.',
  'hint.crowd.t': 'Przeludnienie',
  'hint.crowd.d': 'W kolonii mieszka więcej osób, niż mieszczą moduły mieszkalne. To obniża morale – zbuduj kolejne moduły.',
  'hint.debt.t': 'Kolonia jest zadłużona',
  'hint.debt.d': 'Kredyty spadły poniżej zera. To obniża morale, a dług powyżej 500 kr kończy grę bankructwem. Podnieś podatki, sprzedaj nadwyżki w zakładce IMPERIUM albo wykonaj zlecenie LUJ.',
  'hint.build.t': 'Pierwsza budowa ukończona',
  'hint.build.d': 'Gratulacje! Im więcej budowniczych (kolejność i limit w zakładce PRACOWNICY), tym szybciej powstają kolejne budynki – ale tym mniej ludzi pracuje przy produkcji.',
  'hint.exp.t': 'Wyprawa wróciła',
  'hint.exp.d': 'Wyprawy szukają wybranego celu, ale czasem znajdą coś innego. Żołnierze w ekipie zmniejszają ryzyko strat, a inżynierowie zwiększają zysk.',
  // dzień gry: wiadomości, koniec gry, start
  'turn.demolished': 'Rozebrano: {n}.',
  'turn.hungerEnd': 'Koniec głodu – koloniści znów jedzą do syta.', 'turn.built': '★ Ukończono budowę: {n}.',
  'turn.collapsed': 'Budynek rozpadł się ze starości: {n}. Trzeba zbudować go od nowa.', 'turn.auto': '(odpowiedź automatyczna)',
  'turn.waiting': '★ {n} – czeka na twoją decyzję.',
  'turn.researched': p => '★ Naukowcy ukończyli projekt: ' + p.n + '! ' + p.d + '.' + (p.next ? ' Teraz badają: ' + p.next + '.' : ' Kolejka badań jest pusta.'),
  'turn.researchedTip': 'Wybierz kolejny projekt w zakładce TECHNOLOGIE.', 'turn.badge': '★ Zdobyto odznakę: {n}!',
  'over.famine.t': 'ŚMIERĆ GŁODOWA', 'over.famine.d': 'Kolonia głodowała przez {n} dni. Nie przeżył nikt.',
  'over.win.t': 'ZWYCIĘSTWO!', 'over.win.d': 'Cel scenariusza osiągnięty.',
  'over.fall.t': 'KOLONIA UPADŁA', 'over.fall.d': 'Zostało zbyt mało osadników, by przetrwać.',
  'over.revolt.t': 'BUNT!', 'over.revolt.d': 'Koloniści przejęli władzę i odesłali cię na Ziemię.',
  'over.bankrupt.t': 'BANKRUCTWO', 'over.bankrupt.d': 'Długi przekroczyły 500 kredytów. Korporacja przejmuje kolonię.',
  'over.term.t': 'KONIEC KADENCJI', 'over.term.d': 'Minął rok. Nie osiągnąłeś celu, ale kolonia przetrwała.',
  'state.homeDeposit': 'Złoże macierzyste', 'state.welcome': 'Witaj, gubernatorze! Twoja kolonia ({n}) liczy {pop} osadników.',
  'state.goal': 'Cel: {g} w ciągu roku ({d} dni).',
  'state.goalFree': 'Tryb swobodny: bez celu i bez końca kadencji – buduj, ile chcesz.',
  'work.base': 'Bazowo (dzieci, seniorzy i opiekunowie nie pracują)', 'work.synth': 'w tym syntetyczne jedzenie', 'work.hosp': 'Szpitale (mniej chorych)', 'work.sick': 'Chorzy po epidemii ({d})'
}
