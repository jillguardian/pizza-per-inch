import { MantineProvider } from '@mantine/core'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { exampleOffers } from '../lib/examples'
import { renderWithMantine } from '../test/render'
import { theme } from '../theme'
import { SharedLinkDialog, type SharedLinkQuestion } from './SharedLinkDialog'

const replace: SharedLinkQuestion = {
  kind: 'replace',
  shared: {
    offers: exampleOffers('USD').slice(0, 2),
    currency: 'EUR',
    currencyChosen: true,
    priceUnit: 'cm',
    bundlesChosen: false,
  },
  ownCount: 3,
}

// The dialog stays on screen while it fades out, so its text must stay until it is gone.
describe('SharedLinkDialog', () => {
  it.each([
    ['replace', replace, 'It replaces your 3 offers with the 2 offers in the link'],
    ['broken', { kind: 'broken' } as const, 'It may have been cut short'],
  ])('keeps the %s question while it fades out', (_, question, text) => {
    const props = { onReplace: vi.fn(), onClose: vi.fn() }
    const { rerender } = renderWithMantine(<SharedLinkDialog question={question} {...props} />)
    expect(screen.getByRole('dialog').textContent).toContain(text)

    rerender(
      <MantineProvider theme={theme}>
        <SharedLinkDialog question={null} {...props} />
      </MantineProvider>,
    )

    const fading = screen.queryByRole('dialog')
    expect(fading).not.toBeNull()
    expect(fading?.textContent).toContain(text)
  })
})
