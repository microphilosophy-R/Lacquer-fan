async page => {
  // Open the preview (default) or the published URL, then run
  // playwright-cli run-code --filename tests/pwa.browser.js
  const published = 'https://microphilosophy-r.github.io/Lacquer-fan/'
  const base = page.url().startsWith(published) ? published : 'http://127.0.0.1:4179/Lacquer-fan/'
  const phone = { width: 390, height: 844 }
  const tablet = { width: 820, height: 1180 }
  const context = await page.context().browser().newContext({
    viewport: phone, isMobile: true, hasTouch: true, locale: 'en-US', serviceWorkers: 'allow'
  })
  const errors = []
  const check = (ok, message) => { if (!ok) throw Error(base + ' ' + message) }
  context.on('page', tab => {
    tab.on('pageerror', e => errors.push(e.message))
    tab.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  })
  try {
    const first = await context.newPage()
    const initial = await first.goto(base, { timeout: 90000 })
    check(initial.ok() && !initial.fromServiceWorker(), 'Expected a fresh online visit')
    await first.locator('#offline-status[data-state=ready]').waitFor({ state: 'attached', timeout: 120000 })
    const { scope, start } = await first.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      const url = document.querySelector('link[rel=manifest]').href
      const manifest = await (await fetch(url)).json()
      return {
        scope: navigator.serviceWorker.controller && registration?.scope,
        start: new URL(manifest.start_url, url).href
      }
    })
    check(scope === base && start.startsWith(scope), 'Manifest launch or service worker outside project scope')
    await first.close()
    await context.setOffline(true)

    for (const viewport of [phone, tablet]) {
      const studio = await context.newPage()
      studio.setDefaultTimeout(10000)
      await studio.setViewportSize(viewport)
      const opened = await studio.goto(start)
      check(opened.ok() && opened.fromServiceWorker(), 'Offline launch failed')
      const reloaded = await studio.reload()
      check(reloaded.ok() && reloaded.fromServiceWorker(), 'Offline reload failed')
      await studio.locator('#offline-status[data-state=ready]').waitFor()
      check(await studio.evaluate(() => !navigator.onLine && !!navigator.serviceWorker.controller),
        'Expected an offline, controlled page')

      const fits = async selector => {
        const box = await studio.locator(selector).boundingBox()
        check(box && box.x >= -1 && box.y >= -1 && box.x + box.width <= viewport.width + 1,
          selector + ' overflows horizontally at ' + viewport.width + 'px')
        return box
      }
      await fits('#waterCanvas')
      await fits('#tool-rack')
      await fits('#action-bar')
      check(await studio.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Studio overflows horizontally at ' + viewport.width + 'px')

      // Drop pigment onto basin offline
      const waterBox = await studio.locator('#waterCanvas').boundingBox()
      await studio.mouse.click(waterBox.x + waterBox.width * 0.5, waterBox.y + waterBox.height * 0.5)

      // Advance Step 1 -> Step 2 -> Step 3 -> Dip
      await studio.locator('#btnStep1Next').click()
      await studio.locator('#desk[data-step="2"]').waitFor()
      await studio.locator('#btnStep2Next').click()
      await studio.locator('#desk[data-step="3"]').waitFor()
      await studio.locator('#btnDip').click()
      await studio.locator('#desk[data-dipped="true"]').waitFor({ timeout: 15000 })

      await studio.close()
    }
    check(!errors.length, errors.join(', '))
    return base + ' passed online setup, offline phone and tablet launch, reload, marbling, and dipping checks.'
  } finally {
    await context.close()
  }
}
