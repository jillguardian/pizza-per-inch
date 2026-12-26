import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithMantine } from '../test/render'
import { TipButtons } from './TipButtons'

describe('TipButtons', () => {
  it('has a button for Ko-fi and one for GCash', () => {
    renderWithMantine(<TipButtons />)

    expect(screen.getByRole('button', { name: 'Tip with Ko-fi' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tip with GCash' })).toBeTruthy()
  })

  it('puts nothing of Ko-fi on the page until its button is used', async () => {
    renderWithMantine(<TipButtons />)
    expect(document.querySelector('iframe')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Tip with Ko-fi' }))

    const dialog = await screen.findByRole('dialog', { name: 'Tip with Ko-fi' })
    const frame = within(dialog).getByTitle('Tip with Ko-fi')
    expect(frame.getAttribute('src')).toMatch(/^https:\/\/ko-fi\.com\/jillguardian\/\?/)
  })

  it('thanks the visitor, and links to the Ko-fi page in a new tab in case the panel does not load', async () => {
    renderWithMantine(<TipButtons />)
    await userEvent.click(screen.getByRole('button', { name: 'Tip with Ko-fi' }))
    const dialog = await screen.findByRole('dialog', { name: 'Tip with Ko-fi' })

    const link = within(dialog).getByRole('link', { name: /ko-fi\.com\/jillguardian/ })

    expect(within(dialog).getByText('Your support means a lot.')).toBeTruthy()
    expect(within(dialog).getByText('Thanks for even thinking about it!')).toBeTruthy()
    expect(link.getAttribute('href')).toBe('https://ko-fi.com/jillguardian')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(link.textContent).toContain('opens in a new tab')
  })

  it('takes Ko-fi off the page again when its modal is closed', async () => {
    renderWithMantine(<TipButtons />)
    await userEvent.click(screen.getByRole('button', { name: 'Tip with Ko-fi' }))
    await screen.findByRole('dialog')

    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(document.querySelector('iframe')).toBeNull())
  })

  it('shows the GCash QR code, with a line on how to use it', async () => {
    renderWithMantine(<TipButtons />)

    await userEvent.click(screen.getByRole('button', { name: 'Tip with GCash' }))

    const dialog = await screen.findByRole('dialog', { name: 'Tip with GCash' })
    expect(within(dialog).getByRole('img', { name: 'GCash QR code for tips' })).toBeTruthy()
    expect(within(dialog).getByText(/Scan this with GCash/)).toBeTruthy()
    expect(within(dialog).getByText('AN***A G.')).toBeTruthy()
    expect(within(dialog).getByText('Your support means a lot.')).toBeTruthy()
    expect(within(dialog).getByText('Thanks for even thinking about it!')).toBeTruthy()
  })

  it.each(['Tip with Ko-fi', 'Tip with GCash'])(
    'lets the %s modal be closed with a named button',
    async (name) => {
      renderWithMantine(<TipButtons />)
      await userEvent.click(screen.getByRole('button', { name }))
      const dialog = await screen.findByRole('dialog', { name })

      await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    },
  )

  it('gives focus back to the GCash button when its modal is closed', async () => {
    renderWithMantine(<TipButtons />)
    const button = screen.getByRole('button', { name: 'Tip with GCash' })
    await userEvent.click(button)
    await screen.findByRole('dialog')

    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(document.activeElement).toBe(button))
  })
})
