// Wersja testowa: gra z gałęzi wersji opublikowana w podkatalogu (np. …/kolony-vibe/v0.6/).
// VITE_PREVIEW (nazwa gałęzi) ustawia tylko .github/workflows/deploy.yml przy budowaniu wersji testowej.
// Strona ma tę samą domenę co gra z main, więc dzielą localStorage – tu każdy klucz dostaje
// przedrostek gałęzi, żeby zapisy, wyniki i ustawienia wersji testowej nie mieszały się z grą.
// Ten moduł musi być importowany jako pierwszy (przed modułami, które czytają localStorage przy starcie).
export const PREVIEW = import.meta.env.VITE_PREVIEW || ''

if (PREVIEW) {
  const p = PREVIEW + ':', S = Storage.prototype, { getItem, setItem, removeItem } = S
  S.getItem = function (k) { return getItem.call(this, p + k) }
  S.setItem = function (k, v) { return setItem.call(this, p + k, v) }
  S.removeItem = function (k) { return removeItem.call(this, p + k) }
  document.title = '[' + PREVIEW + '] ' + document.title
}
