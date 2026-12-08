import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithMantine } from '../test/render'
import { HelpTip } from './HelpTip'

function renderTip(): void {
  renderWithMantine(<HelpTip label="About the price">What you pay.</HelpTip>)
}

describe('HelpTip', () => {
  it('keeps the text hidden until the button is used', () => {
    renderTip()

    expect(screen.getByRole('button', { name: 'About the price' })).toBeTruthy()
    expect(screen.queryByText('What you pay.')).toBeNull()
  })

  it('opens the text on a click', async () => {
    renderTip()

    await userEvent.click(screen.getByRole('button', { name: 'About the price' }))

    expect(await screen.findByText('What you pay.')).toBeTruthy()
  })

  it('opens from the keyboard and closes with Escape', async () => {
    renderTip()

    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('What you pay.')).toBeTruthy()
    const button = screen.getByRole('button', { name: 'About the price' })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(button.getAttribute('aria-expanded')).toBe('false'))
  })
})
