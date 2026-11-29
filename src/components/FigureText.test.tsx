import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithMantine } from '../test/render'
import { FigureText } from './FigureText'

describe('FigureText', () => {
  it('shows a figure that was not shortened as plain text, with no tooltip', () => {
    renderWithMantine(<p>{<FigureText figure={{ shown: '$0.1146', full: '$0.1146' }} />}</p>)
    const text = screen.getByText('$0.1146')
    expect(text.closest('[title]')).toBeNull()
  })

  it('offers the full figure as a tooltip when it was shortened', () => {
    renderWithMantine(<FigureText figure={{ shown: '$12.7M', full: '$12,732,395.4346' }} />)
    expect(screen.getByText('$12.7M').closest('[title]')?.getAttribute('title')).toBe(
      '$12,732,395.4346',
    )
  })

  it('gives a screen reader the full figure, and hides the short one from it', () => {
    renderWithMantine(<FigureText figure={{ shown: '+14.2B%', full: '+14,222,222,108%' }} />)
    expect(screen.getByText('+14.2B%').getAttribute('aria-hidden')).toBe('true')
    expect(
      screen.getByText('+14,222,222,108%').closest('.mantine-VisuallyHidden-root'),
    ).toBeTruthy()
  })
})
