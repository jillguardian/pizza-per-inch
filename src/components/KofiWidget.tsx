import { useEffect } from 'react'
import { FILL_TEXT, FILL_TOKENS } from '../theme'
import './KofiWidget.css'

const SCRIPT_URL = 'https://storage.ko-fi.com/cdn/scripts/overlay-widget.js'
const KOFI_PAGE = 'jillguardian'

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

function nameKofiFrames(): void {
  for (const [selector, name] of FRAME_NAMES) {
    for (const frame of document.querySelectorAll<HTMLIFrameElement>(selector)) {
      if (frame.title !== name) frame.title = name
    }
  }
}

function drawWidget(): void {
  window.kofiWidgetOverlay?.draw(KOFI_PAGE, {
    type: 'floating-chat',
    'floating-chat.donateButton.text': 'Leave a tip',
    'floating-chat.donateButton.background-color': FILL_TOKENS.tip,
    'floating-chat.donateButton.text-color': FILL_TEXT,
  })
}

function loadWidget(): void {
  if (document.querySelector(`script[src="${SCRIPT_URL}"]`) !== null) return
  const script = document.createElement('script')
  script.src = SCRIPT_URL
  script.async = true
  script.addEventListener('load', drawWidget)
  document.body.append(script)
}

// Loaded once the page is idle, so Ko-fi's script, styles and font never slow the first view.
export function KofiWidget(): null {
  useEffect(() => {
    let cancelled = false
    const start = (): void => {
      if (!cancelled) loadWidget()
    }
    const whenIdle = (): void => {
      if ('requestIdleCallback' in window) requestIdleCallback(start)
      else setTimeout(start, 0)
    }
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })

    const observer = new MutationObserver(nameKofiFrames)
    observer.observe(document.body, { childList: true, subtree: true })
    return (): void => {
      cancelled = true
      window.removeEventListener('load', whenIdle)
      observer.disconnect()
    }
  }, [])
  return null
}
