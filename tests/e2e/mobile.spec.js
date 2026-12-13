import { test, expect } from '@playwright/test'

// Telefon: zakładki i menu gry wysuwane gestem z boków ekranu (src/drawers.js)
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test.beforeEach(async ({ page }) => {
  page.errors = []
  page.on('pageerror', e => page.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') page.errors.push(m.text()) })
  await page.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem('kolony-vibe-settings', JSON.stringify({ hints: false }))
    Math.random = () => 0.5
  })
})
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]) })

const newGame = async page => {
  await page.goto('/')
  await page.getByRole('button', { name: 'NOWA GRA' }).click()
  await page.getByRole('button', { name: 'ROZPOCZNIJ' }).click()
  await page.getByRole('button', { name: 'DO DZIEŁA!' }).click()
}
// przesunięcie palcem w poziomie (zdarzenia dotyku przez protokół Chrome)
const swipe = async (page, x0, x1, y = 420) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] })
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 6, y }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
const html = page => page.locator('html')

test('zakładki wysuwane z lewej gestem w prawo', async ({ page }) => {
  await newGame(page)
  await expect(page.locator('.tabhead')).toContainText('RAPORT')
  await expect(page.locator('.swipehint')).toBeVisible()
  await expect(page.locator('.dhandle.l')).toBeVisible()
  await expect(page.locator('.dhandle.r')).toBeVisible()
  await expect(page.locator('.main .tabs')).not.toBeInViewport()

  await swipe(page, 80, 300)
  await expect(html(page)).toHaveAttribute('data-drawer', 'tabs')
  await expect(page.locator('.main .tabs')).toBeInViewport()
  await expect(page.locator('.swipehint')).toHaveCount(0)

  await page.locator('.tabs').getByRole('button', { name: 'BUDOWA', exact: true }).click()
  await expect(html(page)).not.toHaveAttribute('data-drawer', /.*/)
  await expect(page.locator('.tabhead')).toContainText('BUDOWA')
  await expect(page.getByText('Bateria').first()).toBeVisible()
})

test('menu gry wysuwane z prawej gestem w lewo i zamykane gestem w prawo', async ({ page }) => {
  await newGame(page)
  await swipe(page, 320, 80)
  await expect(html(page)).toHaveAttribute('data-drawer', 'menu')
  await expect(page.locator('.sidemenu').getByRole('button', { name: 'USTAWIENIA' })).toBeInViewport()

  await swipe(page, 120, 360)
  await expect(html(page)).not.toHaveAttribute('data-drawer', /.*/)
  await expect(page.locator('.sidemenu')).not.toBeInViewport()

  // za krótki ruch nie otwiera menu
  await swipe(page, 300, 270)
  await expect(html(page)).not.toHaveAttribute('data-drawer', /.*/)
})

test('uchwyty przy krawędziach i przycisk menu otwierają wysuwane menu', async ({ page }) => {
  await newGame(page)
  await page.locator('.dhandle.l').click()
  await expect(html(page)).toHaveAttribute('data-drawer', 'tabs')
  await page.locator('.dshade').click({ position: { x: 370, y: 400 } })
  await expect(html(page)).not.toHaveAttribute('data-drawer', /.*/)

  await page.locator('.bar').getByRole('button', { name: '≡' }).click()
  await expect(html(page)).toHaveAttribute('data-drawer', 'menu')
  await page.locator('.sidemenu').getByRole('button', { name: 'USTAWIENIA' }).click()
  await expect(html(page)).not.toHaveAttribute('data-drawer', /.*/)
  await expect(page.locator('.overlay')).toBeVisible()
})
