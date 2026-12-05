import { useEffect } from 'react'
import { FILL_TEXT, FILL_TOKENS } from '../theme'
import './KofiWidget.css'

const SCRIPT_URL = 'https://storage.ko-fi.com/cdn/scripts/overlay-widget.js'
const KOFI_PAGE = 'jillguardian'

// Set on <html> once the button is drawn, and used by KofiWidget.css to make room for it.
export const DRAWN_CLASS = 'kofi-button'

interface KofiWidgetOverlay {
  draw: (page: string, options: Record<string, string>) => void
}

declare global {
  interface Window {
    kofiWidgetOverlay?: KofiWidgetOverlay
  }
}

// Ko-fi's frames have no name, so a screen reader would only say "frame".
const FRAME_NAMES: [selector: string, name: string][] = [
  ['iframe.floatingchat-container, iframe.floatingchat-container-mobi', 'Leave a tip on Ko-fi'],
  ['[class^="floating-chat-kofi-popup-iframe-container"] iframe', 'Tip with Ko-fi'],
]

// True once every kind of frame has been found and named.
function nameKofiFrames(): boolean {
  let allFound = true
  for (const [selector, name] of FRAME_NAMES) {
    const frames = document.querySelectorAll<HTMLIFrameElement>(selector)
    for (const frame of frames) frame.title = name
    if (frames.length === 0) allFound = false
  }
  return allFound
}

// Ko-fi adds its frames a moment after draw(), so this watches until they are all there.
function watchKofiFrames(): () => void {
  const observer = new MutationObserver(() => {
    if (nameKofiFrames()) observer.disconnect()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  if (nameKofiFrames()) observer.disconnect()
  return () => observer.disconnect()
}

function drawWidget(): void {
  window.kofiWidgetOverlay?.draw(KOFI_PAGE, {
    type: 'floating-chat',
    'floating-chat.donateButton.text': 'Leave a tip',
    'floating-chat.donateButton.background-color': FILL_TOKENS.tip,
    'floating-chat.donateButton.text-color': FILL_TEXT,
  })
  document.documentElement.classList.add(DRAWN_CLASS)
}

function loadWidget(onLoad: () => void): void {
  if (document.querySelector(`script[src="${SCRIPT_URL}"]`) !== null) return
  const script = document.createElement('script')
  script.src = SCRIPT_URL
  script.async = true
  script.addEventListener('load', onLoad)
  document.body.append(script)
}

// Loaded once the page is idle, so Ko-fi's script, styles and font never slow the first view.
export function KofiWidget(): null {
  useEffect(() => {
    let cancelled = false
    let stopWatching: (() => void) | undefined
    const start = (): void => {
      if (cancelled) return
      loadWidget(() => {
        if (cancelled || window.kofiWidgetOverlay === undefined) return
        drawWidget()
        stopWatching = watchKofiFrames()
      })
    }
    const whenIdle = (): void => {
      if ('requestIdleCallback' in window) requestIdleCallback(start)
      else setTimeout(start, 0)
    }
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })

    return (): void => {
      cancelled = true
      window.removeEventListener('load', whenIdle)
      stopWatching?.()
    }
  }, [])
  return null
}
