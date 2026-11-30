import { Button } from '@mantine/core'
import { useEffect, useState, type ReactElement } from 'react'
import { COPY_FAILED, LINK_COPIED } from '../lib/announcements'
import { CheckIcon } from './CheckIcon'
import { CloseIcon } from './CloseIcon'
import { ShareIcon } from './ShareIcon'

interface Props {
  offerCount: number
  makeLink: () => Promise<string>
  announce: (message: string) => void
  // On a phone the label is hidden (Toolbar.css), and the system share sheet opens instead.
  phone: boolean
}

// How long "Copied" stays on the button.
const FEEDBACK_MS = 2000

// What the button says once the link is copied, or could not be. The share sheet speaks for itself.
type Outcome = 'copied' | 'failed'

const LABELS = { idle: 'Share', copied: 'Copied', failed: 'Failed' }
const ICONS = { idle: <ShareIcon />, copied: <CheckIcon />, failed: <CloseIcon /> }

// Copies a link that opens this comparison. The outcome replaces the label and icon for a moment,
// where the visitor is already looking. All the labels are stacked in the same place (Toolbar.css),
// so the button is as wide as the longest and nothing beside it moves. Its name stays "Share": a
// screen reader hears the outcome from the live region. There is nothing to share without offers.
export function ShareButton({
  offerCount,
  makeLink,
  announce,
  phone,
}: Readonly<Props>): ReactElement {
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  useEffect(() => {
    if (outcome === null) return
    const timer = setTimeout(() => setOutcome(null), FEEDBACK_MS)
    return (): void => clearTimeout(timer)
  }, [outcome])

  async function copy(link: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(link)
      announce(LINK_COPIED)
      setOutcome('copied')
    } catch {
      announce(COPY_FAILED)
      setOutcome('failed')
    }
  }

  async function share(): Promise<void> {
    const link = await makeLink()
    if (phone && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: document.title, url: link })
        return
      } catch (error) {
        // Closing the share sheet is not a failure. Anything else falls back to copying.
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    await copy(link)
  }

  const state = outcome ?? 'idle'
  return (
    <Button
      variant="default"
      leftSection={ICONS[state]}
      disabled={offerCount === 0}
      onClick={() => void share()}
      aria-label="Share"
      title={phone ? 'Share' : undefined}
      classNames={{ root: 'toolbar-icon-only', section: 'toolbar-button-icon' }}
    >
      <span className="toolbar-button-label toolbar-stacked-labels">
        {Object.entries(LABELS).map(([key, text]) => (
          <span key={key} data-shown={key === state}>
            {text}
          </span>
        ))}
      </span>
    </Button>
  )
}
