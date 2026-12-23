import { t } from './language.ts'
import type { Locale } from './model.ts'

export const android = location.origin === 'https://appassets.androidplatform.net'
let port: MessagePort | undefined
let saving = false
let localeGetter: () => Locale = () => 'zh'

// The native host transfers a dedicated export port only to the bundled page.
// Keep ordinary browsers and the single-file edition on their own download path.
export function connectAndroid(back: () => boolean, getLocale: () => Locale): void {
  localeGetter = getLocale
  if (!android) return
  document.documentElement.classList.add('is-android')
  const fsBtn = document.getElementById('btnFullscreen')
  if (fsBtn) fsBtn.hidden = true

  window.addEventListener('lacquer-back', event => {
    if (back()) event.preventDefault()
  })
  window.addEventListener('message', event => {
    if (port || event.data !== 'lacquer-export' || event.ports.length !== 1) return
    port = event.ports[0]
    port.onmessage = result => {
      saving = false
      const loc = localeGetter()
      const data = result.data
      if (data === 'saved') showToast(t(loc, 'exportSavedAndroid'))
      else if (data === 'pinned') showToast(t(loc, 'iconPinnedAndroid'))
      else if (data === 'pin-unsupported') showToast(t(loc, 'iconPinUnsupported'))
      else if (data === 'pin-failed') showToast(t(loc, 'iconPinFailed'))
      else showToast(t(loc, 'exportFailedAndroid'))
    }
  })
  Object.assign(window, { lacquerStudioReady: true })
}

let dismiss = 0
export function showToast(text: string): void {
  const message = document.getElementById('export-status')
  if (!message) return
  message.textContent = text
  message.hidden = false
  clearTimeout(dismiss)
  dismiss = window.setTimeout(() => { message.hidden = true }, 3500)
}

export function pinAndroidIcon(dataUrl: string, locale: Locale): boolean {
  if (!android) return false
  if (saving) return true
  if (!port) {
    showToast(t(locale, 'exportStartingAndroid'))
    return true
  }
  port.postMessage(`pin:${dataUrl}`)
  saving = true
  return true
}

export function savePng(canvas: HTMLCanvasElement, shape: string, locale: Locale): void {
  if (android) {
    if (saving) return
    if (!port) {
      showToast(t(locale, 'exportStartingAndroid'))
      return
    }
    port.postMessage(canvas.toDataURL('image/png'))
    saving = true
    return
  }

  const filename = `lacquer-fan-${shape}.png`
  const image = canvas.toDataURL('image/png')
  function download(): void {
    const link = document.createElement('a')
    link.download = filename
    link.href = image
    link.click()
  }

  // The iOS share sheet offers Save Image and Save to Files even offline.
  // Keep the handoff inside the user tap and never share without a user action.
  if (import.meta.env.MODE === 'pages' && navigator.maxTouchPoints > 0 && typeof navigator.canShare === 'function') {
    const bytes = Uint8Array.from(atob(image.split(',')[1]), c => c.charCodeAt(0))
    const files = [new File([bytes], filename, { type: 'image/png' })]
    if (navigator.canShare({ files })) {
      void navigator.share({ files }).catch((error: unknown) => {
        if (!(error instanceof Error && error.name === 'AbortError')) download()
      })
      return
    }
  }

  download()
}
