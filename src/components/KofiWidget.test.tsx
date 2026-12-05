import { render, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FILL_TEXT, FILL_TOKENS } from '../theme'
import { DRAWN_CLASS, KofiWidget } from './KofiWidget'

const SCRIPT = 'script[src="https://storage.ko-fi.com/cdn/scripts/overlay-widget.js"]'

// The stylesheet as text (a plain `?raw` import of a .css file comes back empty in Vitest).
const css = Object.values(
  import.meta.glob('./KofiWidget.css', { query: '?raw', import: 'default', eager: true }) as Record<
    string,
    string
  >,
)[0]

afterEach(() => {
  document.querySelectorAll(SCRIPT).forEach((script) => script.remove())
  document
    .querySelectorAll('iframe, .floating-chat-kofi-popup-iframe-container')
    .forEach((node) => {
      node.remove()
    })
  document.documentElement.classList.remove(DRAWN_CLASS)
  delete window.kofiWidgetOverlay
  vi.restoreAllMocks()
})

async function loadScript(): Promise<Element> {
  await waitFor(() => expect(document.querySelector(SCRIPT)).not.toBeNull())
  const script = document.querySelector(SCRIPT)
  if (script === null) throw new Error('Expected the Ko-fi script')
  return script
}

// What Ko-fi's script does once it has loaded: it draws a frame for the button, and one for the panel.
function addKofiFrames(): { button: HTMLIFrameElement; panel: HTMLIFrameElement } {
  const button = document.createElement('iframe')
  button.className = 'floatingchat-container'
  const container = document.createElement('div')
  container.className = 'floating-chat-kofi-popup-iframe-container'
  const panel = document.createElement('iframe')
  container.append(panel)
  document.body.append(button, container)
  return { button, panel }
}

describe('KofiWidget', () => {
  it('loads Ko-fi only after the page is idle, and only once', async () => {
    vi.useFakeTimers()
    try {
      render(
        <StrictMode>
          <KofiWidget />
        </StrictMode>,
      )
      expect(document.querySelector(SCRIPT)).toBeNull()

      await vi.runAllTimersAsync()

      expect(document.querySelectorAll(SCRIPT)).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('draws the floating button with our words and colors once the script has loaded', async () => {
    const draw = vi.fn()
    window.kofiWidgetOverlay = { draw }
    render(<KofiWidget />)

    ;(await loadScript()).dispatchEvent(new Event('load'))

    expect(draw).toHaveBeenCalledWith('jillguardian', {
      type: 'floating-chat',
      'floating-chat.donateButton.text': 'Leave a tip',
      'floating-chat.donateButton.background-color': FILL_TOKENS.tip,
      'floating-chat.donateButton.text-color': FILL_TEXT,
    })
  })

  it('names the frames Ko-fi draws, which come without a name', async () => {
    window.kofiWidgetOverlay = { draw: vi.fn() }
    render(<KofiWidget />)
    ;(await loadScript()).dispatchEvent(new Event('load'))

    const { button, panel } = addKofiFrames()

    await waitFor(() => expect(button.title).toBe('Leave a tip on Ko-fi'))
    expect(panel.title).toBe('Tip with Ko-fi')
  })

  it('stops watching the page once the frames are named', async () => {
    window.kofiWidgetOverlay = { draw: vi.fn() }
    render(<KofiWidget />)
    ;(await loadScript()).dispatchEvent(new Event('load'))
    const { button } = addKofiFrames()
    await waitFor(() => expect(button.title).toBe('Leave a tip on Ko-fi'))

    const lookup = vi.spyOn(document, 'querySelectorAll')
    document.body.append(document.createElement('div'))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(lookup).not.toHaveBeenCalled()
  })

  it('does not watch the page when Ko-fi never loads', async () => {
    const lookup = vi.spyOn(document, 'querySelectorAll')
    render(<KofiWidget />)
    await loadScript()
    lookup.mockClear()

    document.body.append(document.createElement('div'))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(lookup).not.toHaveBeenCalled()
  })

  describe('when Ko-fi cannot be reached', () => {
    it('draws nothing, makes no room for a button, and does not fail', async () => {
      const draw = vi.fn()
      window.kofiWidgetOverlay = { draw }
      render(<KofiWidget />)

      const script = await loadScript()
      expect(() => script.dispatchEvent(new Event('error'))).not.toThrow()

      expect(draw).not.toHaveBeenCalled()
      expect(document.documentElement.classList.contains(DRAWN_CLASS)).toBe(false)
    })

    it('does the same when the script loads but offers nothing to draw with', async () => {
      render(<KofiWidget />)

      ;(await loadScript()).dispatchEvent(new Event('load'))

      expect(document.documentElement.classList.contains(DRAWN_CLASS)).toBe(false)
    })
  })

  describe('room for the button', () => {
    it('is made once the button is drawn', async () => {
      window.kofiWidgetOverlay = { draw: vi.fn() }
      render(<KofiWidget />)
      const script = await loadScript()
      expect(document.documentElement.classList.contains(DRAWN_CLASS)).toBe(false)

      script.dispatchEvent(new Event('load'))

      expect(document.documentElement.classList.contains(DRAWN_CLASS)).toBe(true)
    })

    // jsdom cannot lay the page out, so the stylesheet is checked for the rules; `npm run a11y`
    // checks in Chrome that no focused field ends up under the button.
    it('leaves room below the last card and scrolls a focused field clear of the button', () => {
      expect(css).toContain(`html.${DRAWN_CLASS} .page`)
      expect(css).toMatch(new RegExp(`html\\.${DRAWN_CLASS}\\s*{[^}]*scroll-padding-bottom`))
    })
  })
})
