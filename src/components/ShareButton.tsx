import { Button } from '@mantine/core'
import { useEffect, useState, type ReactElement } from 'react'
import { COPY_FAILED, LINK_COPIED } from '../lib/announcements'
import { CheckIcon } from './CheckIcon'
import { CloseIcon } from './CloseIcon'
import { ShareIcon } from './ShareIcon'

interface Props {
  offerCount: number
  // Made ahead of the click (useShareLink), or null when there is none to give.
  link: string | null
  announce: (message: string) => void
  // On a phone the label is hidden (Toolbar.css), and the system share sheet opens instead.
  phone: boolean
}

// How long "Copied" stays on the button.
const FEEDBACK_MS = 2000

const LABELS = { idle: 'Share', copied: 'Copied', failed: 'Failed' }
const ICONS = { idle: <ShareIcon />, copied: <CheckIcon />, failed: <CloseIcon /> }

// What the button says once the link is copied, or could not be. The share sheet speaks for
// itself. A new object for every click, so a second click starts the 2 seconds again.
interface Outcome {
  kind: 'copied' | 'failed'
}

// Copies a link that opens this comparison. The outcome replaces the label and icon for a moment,
// where the visitor is already looking. All the labels are stacked in the same place (Toolbar.css),
// so the button is as wide as the longest and nothing beside it moves. Its name stays "Share": a
// screen reader hears the outcome from the live region. There is nothing to share without offers.
export function ShareButton({ offerCount, link, announce, phone }: Readonly<Props>): ReactElement {
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  useEffect(() => {
    if (outcome === null) return
    const timer = setTimeout(() => setOutcome(null), FEEDBACK_MS)
    return (): void => clearTimeout(timer)
  }, [outcome])

  function failed(): void {
    announce(COPY_FAILED)
    setOutcome({ kind: 'failed' })
  }

  async function copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
      announce(LINK_COPIED)
      setOutcome({ kind: 'copied' })
    } catch {
      failed()
    }
  }

  // Nothing is awaited before copying or opening the share sheet, so the browser still counts it
  // as part of the click.
  function share(): void {
    if (link === null) {
      failed()
      return
    }
    if (phone && typeof navigator.share === 'function') {
      navigator.share({ title: document.title, url: link }).catch((error: unknown) => {
        // Closing the share sheet is not a failure. Anything else falls back to copying.
        if (error instanceof DOMException && error.name === 'AbortError') return
        void copy(link)
      })
      return
    }
    void copy(link)
  }

  const state = outcome?.kind ?? 'idle'
  return (
    <Button
      variant="default"
      leftSection={ICONS[state]}
      disabled={offerCount === 0}
      onClick={share}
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
