import { render, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FILL_TEXT, FILL_TOKENS } from '../theme'
import { KofiWidget } from './KofiWidget'

const SCRIPT = 'script[src="https://storage.ko-fi.com/cdn/scripts/overlay-widget.js"]'

afterEach(() => {
  document.querySelectorAll(SCRIPT).forEach((script) => script.remove())
  document.querySelectorAll('iframe').forEach((frame) => frame.remove())
  delete window.kofiWidgetOverlay
})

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

    await waitFor(() => expect(document.querySelector(SCRIPT)).not.toBeNull())
    document.querySelector(SCRIPT)?.dispatchEvent(new Event('load'))

    expect(draw).toHaveBeenCalledWith('jillguardian', {
      type: 'floating-chat',
      'floating-chat.donateButton.text': 'Leave a tip',
      'floating-chat.donateButton.background-color': FILL_TOKENS.tip,
      'floating-chat.donateButton.text-color': FILL_TEXT,
    })
  })

  it('names the frames Ko-fi draws, which come without a name', async () => {
    render(<KofiWidget />)

    const button = document.createElement('iframe')
    button.className = 'floatingchat-container'
    const panel = document.createElement('div')
    panel.className = 'floating-chat-kofi-popup-iframe-container'
    const panelFrame = document.createElement('iframe')
    panel.append(panelFrame)
    document.body.append(button, panel)

    await waitFor(() => expect(button.title).toBe('Leave a tip on Ko-fi'))
    expect(panelFrame.title).toBe('Tip with Ko-fi')
  })

  it('draws nothing, and does not fail, when Ko-fi cannot be reached', async () => {
    render(<KofiWidget />)

    await waitFor(() => expect(document.querySelector(SCRIPT)).not.toBeNull())

    expect(() => document.querySelector(SCRIPT)?.dispatchEvent(new Event('load'))).not.toThrow()
  })
})
