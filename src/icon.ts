const ICON_STORAGE_KEY = 'lacquer-fan-custom-icon'

export function defaultIconUrl(): string {
  return import.meta.env.MODE === 'pages' ? './icon-180.png' : './app-icon.png'
}

export function getSavedCustomIcon(): string | null {
  try {
    const raw = localStorage.getItem(ICON_STORAGE_KEY)
    if (raw && raw.startsWith('data:image/png;base64,')) return raw
  } catch {
    // ignore storage errors
  }
  return null
}

export function applyAppIcon(
  dataUrl: string | null,
  onStateChange?: (isCustom: boolean) => void
): void {
  const href = dataUrl ?? defaultIconUrl()

  let favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!favicon) {
    favicon = document.createElement('link')
    favicon.rel = 'icon'
    favicon.type = 'image/png'
    document.head.appendChild(favicon)
  }
  favicon.href = href

  // Replace the apple-touch-icon element so iOS Safari picks up the dynamic data URL.
  document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(el => el.remove())
  const appleIcon = document.createElement('link')
  appleIcon.rel = 'apple-touch-icon'
  appleIcon.sizes = '180x180'
  appleIcon.href = href
  document.head.appendChild(appleIcon)

  const preview = document.getElementById('currentIconPreview') as HTMLImageElement | null
  if (preview) preview.src = href

  const resetBtn = document.getElementById('btnResetIcon') as HTMLButtonElement | null
  if (resetBtn) resetBtn.hidden = !dataUrl

  onStateChange?.(Boolean(dataUrl))
}

export function saveCustomIcon(
  dataUrl: string,
  onStateChange?: (isCustom: boolean) => void
): void {
  try {
    localStorage.setItem(ICON_STORAGE_KEY, dataUrl)
  } catch {
    // ignore storage quota errors; still apply for the active session
  }
  applyAppIcon(dataUrl, onStateChange)
}

export function clearCustomIcon(onStateChange?: (isCustom: boolean) => void): void {
  try {
    localStorage.removeItem(ICON_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
  applyAppIcon(null, onStateChange)
}
