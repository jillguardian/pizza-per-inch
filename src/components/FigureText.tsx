import { VisuallyHidden } from '@mantine/core'
import type { ReactElement } from 'react'
import type { Figure } from '../lib/format'

// A figure as the card shows it. When it was shortened to fit ("$12.7M"), the full figure is the
// tooltip, and a screen reader hears it in place of the short one. A touch screen has no tooltip:
// the shortened figure is rare and still correct to three digits.
export function FigureText({ figure }: Readonly<{ figure: Figure }>): ReactElement {
  if (figure.shown === figure.full) return <>{figure.shown}</>
  return (
    <span title={figure.full}>
      <span aria-hidden="true">{figure.shown}</span>
      <VisuallyHidden>{figure.full}</VisuallyHidden>
    </span>
  )
}
