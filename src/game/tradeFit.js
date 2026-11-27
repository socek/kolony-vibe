// Handel z wybraną ilością (10/50/100/500 t): gdy całej ilości nie da się przehandlować, przycisk handluje tyle,
// ile się da (w pełnych tonach). can(d) – powód odmowy dla d ton (+ kupno, − sprzedaż) albo null; sprawdzenia są
// monotoniczne (im więcej ton, tym trudniej), więc wystarczy wyszukiwanie binarne.
// Zwraca { a – ile ton faktycznie, part – mniej niż wybrano, why – powód odmowy, gdy nie da się nawet 1 t,
// cut – dlaczego nie cała ilość }.
export function fitAmount(can, qty, sign) {
  const cut = can(sign * qty)
  if (!cut) return { a: qty, part: false, why: null, cut: null }
  const why1 = can(sign)
  if (why1) return { a: 0, part: false, why: why1, cut }
  let lo = 1, hi = qty - 1
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (can(sign * m)) hi = m - 1; else lo = m }
  return { a: lo, part: true, why: null, cut }
}
