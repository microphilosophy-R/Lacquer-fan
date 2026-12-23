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

      // Advance Step 1 -> Step 2 -> Step 3 via Next buttons and confirm frameless fan
      await studio.locator('#btnStep1Next').click()
      await studio.locator('#desk[data-step="2"]').waitFor()
      const frameless = await studio.locator('.fan-mat').evaluate(el => {
        const cs = getComputedStyle(el)
        return cs.borderTopWidth === '0px' && cs.backgroundColor === 'rgba(0, 0, 0, 0)'
      })
      check(frameless, 'Expected frameless fan stage in Step 2')

      // Verify all 3 step tabs are directly clickable
      await studio.locator('button[data-step-indicator="3"]').click()
      await studio.locator('#desk[data-step="3"]').waitFor()
      await studio.locator('button[data-step-indicator="1"]').click()
      await studio.locator('#desk[data-step="1"]').waitFor()
      await studio.locator('button[data-step-indicator="2"]').click()
      await studio.locator('#desk[data-step="2"]').waitFor()

      await studio.locator('#btnStep2Next').click()
      await studio.locator('#desk[data-step="3"]').waitFor()
      const basin = studio.locator('#waterCanvas')
      const beforeDip = await basin.evaluateHandle(canvas => canvas.toDataURL())
      for (const step of [2, 1]) {
        await studio.locator('#btnDip').click()
        await studio.locator('#desk[data-dipped="true"]').waitFor({ timeout: 15000 })
        await studio.locator('#btnSave').waitFor()
        await studio.locator(`button[data-step-indicator="${step}"]`).tap()
        await studio.locator(`#desk[data-step="${step}"][data-dipped="false"]`).waitFor()
        check(await basin.evaluate((canvas, original) => canvas.toDataURL() === original, beforeDip),
          `Step ${step} did not restore the pre-dip water pattern`)
        if (step === 2) {
          await studio.locator('button[data-step-indicator="3"]').tap()
          await studio.locator('#depthControlGroup').waitFor()
          check(await studio.locator('.dip-card:disabled').count() === 0, 'Dip controls stayed locked')
        }
      }
      await beforeDip.dispose()

      // At the first three-column width, the side panels must fit even when they swap.
      if (viewport === tablet) {
        await studio.setViewportSize({ width: 921, height: 768 })
        for (const step of [1, 2, 3]) {
          await studio.locator(`button[data-step-indicator="${step}"]`).tap()
          const fitsDesk = await studio.evaluate(() => {
            const panels = ['#desk-left', '#stage-anchor', '#desk-right']
              .map(id => document.querySelector(id).getBoundingClientRect())
              .sort((a, b) => a.left - b.left)
            return panels[0].left >= 0 && panels[0].right <= panels[1].left &&
              panels[1].right <= panels[2].left && panels[2].right <= innerWidth
          })
          check(fitsDesk, `Step ${step} panels overlap or are clipped at 921px`)
        }
      }

      await studio.close()
    }
    check(!errors.length, errors.join(', '))
    return base + ' passed online setup, offline phone and tablet launch, reload, marbling, step navigation, dipping, and pattern restoration.'
  } finally {
    await context.close()
  }
}
