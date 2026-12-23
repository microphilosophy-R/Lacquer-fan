import { t } from './language.ts'
import type { Locale } from './model.ts'
import { headerIcon } from './visuals.ts'

export function setupOffline(getLocale: () => Locale): () => void {
  const status = document.getElementById('offline-status') as HTMLButtonElement
  const iconEl = document.getElementById('iconOfflineStatus') as HTMLElement
  const textEl = document.getElementById('offlineStatusText') as HTMLElement
  const guide = document.getElementById('offline-guide') as HTMLElement
  const messageEl = document.getElementById('offline-message') as HTMLElement
  const retry = document.getElementById('offline-retry') as HTMLButtonElement
  const installIos = document.getElementById('install-ios') as HTMLElement
  const craftNotes = document.getElementById('craftNotes') as HTMLDetailsElement

  const installed = matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  installIos.hidden = installed
  guide.hidden = false
  status.hidden = false

  status.addEventListener('click', (e: MouseEvent) => {
    e.stopPropagation()
    craftNotes.open = !craftNotes.open
  })

  let state: 'loading' | 'ready' | 'failed' | 'unsupported' = 'loading'
  function render(): void {
    const loc = getLocale()
    const ready = state === 'ready'
    status.dataset.state = state
    status.title = t(loc, 'offlineStatusTitle')
    status.setAttribute('aria-label', t(loc, 'offlineStatusTitle'))
    iconEl.innerHTML = headerIcon(ready ? 'check' : state === 'loading' ? 'save' : 'help')
    textEl.textContent = ready
      ? t(loc, 'offlineReady')
      : state === 'loading'
        ? t(loc, 'offlinePreparing')
        : t(loc, 'offlineOnlineOnly')
    retry.hidden = state !== 'failed'
    messageEl.textContent = ready
      ? t(loc, 'offlineReadyMsg')
      : state === 'loading'
        ? t(loc, 'offlineLoadingMsg')
        : state === 'failed'
          ? t(loc, 'offlineFailedMsg')
          : t(loc, 'offlineUnsupportedMsg')
  }

  function setState(next: typeof state): void {
    state = next
    render()
  }

  if (!('serviceWorker' in navigator)) {
    setState('unsupported')
    return render
  }

  const workers = navigator.serviceWorker
  const script = new URL('./sw.js', location.href).href
  const hasWorker = () => workers.controller?.scriptURL === script
  let attempt = 0

  async function prepare(): Promise<void> {
    if (hasWorker()) {
      check()
      return
    }
    const id = ++attempt
    setState('loading')
    try {
      const registration = await workers.register(script, { scope: './', updateViaCache: 'none' })
      if (id !== attempt) return
      const installing = registration.installing
      if (installing) {
        installing.addEventListener('statechange', () => {
          if (installing.state === 'redundant' && !hasWorker() && id === attempt) setState('failed')
        })
      }
      // A fresh install will claim this tab on activation. On repeat visits
      // the active worker can verify local storage even without a network.
      if (hasWorker()) check()
      else if (!installing && !registration.active) setState('failed')
    } catch {
      if (id !== attempt) return
      if (hasWorker()) check()
      else setState('failed')
    }
  }

  function check(): void {
    const worker = workers.controller
    if (!worker || !hasWorker()) {
      setState('failed')
      return
    }
    const id = ++attempt
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = event => {
      port1.close()
      if (id === attempt) setState(event.data === true ? 'ready' : 'failed')
    }
    worker.postMessage('check-offline', [port2])
  }

  workers.addEventListener('controllerchange', check)
  retry.addEventListener('click', () => { void prepare() })
  window.addEventListener('online', () => {
    if (state === 'failed') void prepare()
  })
  void prepare()
  return render
}
