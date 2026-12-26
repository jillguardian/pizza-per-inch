import { Anchor, Button, Modal, Text, VisuallyHidden } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import type { ReactElement } from 'react'
import gcashLogo from '../assets/gcash-logo.svg'
import gcashQr from '../assets/gcash-qr.png'
import kofiLogo from '../assets/kofi-logo.png'
import './TipButtons.css'

// Ko-fi's own embed of the tip page. It is only put on the page when its modal is open, so nothing
// is requested from Ko-fi before a visitor asks for it.
const KOFI_PAGE = 'https://ko-fi.com/jillguardian'
const KOFI_PANEL = `${KOFI_PAGE}/?hidefeed=true&widget=true&embed=true&preview=true`
// Set by hand against Ko-fi's panel, because Ko-fi refuses automated browsers and a script cannot
// measure it. The frame's padding (see TipButtons.css) comes on top.
const KOFI_PANEL_HEIGHT = 580

// Two lines, one under the other. Thanks for considering a tip, not for tipping: nobody has
// tipped yet.
const THANKS = ['Your support means a lot.', 'Thanks for even thinking about it!']

function Thanks(): ReactElement {
  return (
    <Text mb="xs" className="tip-thanks">
      {THANKS.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </Text>
  )
}

// The account name as GCash itself shows it to someone who scans the code, so a tipper can tell it
// is the right account before they pay. It is masked by GCash, and nothing else about the account
// is shown.
const GCASH_ACCOUNT_NAME = 'AN***A G.'

// Mantine's close button has no name of its own, so a screen reader would only say "button".
const CLOSE_BUTTON = { 'aria-label': 'Close' }

// Two floating buttons, one above the other, that each open a way to leave a tip in a modal.
export function TipButtons(): ReactElement {
  const [kofiOpened, kofi] = useDisclosure(false)
  const [gcashOpened, gcash] = useDisclosure(false)

  return (
    <>
      <div className="tip-buttons">
        <Button
          variant="default"
          radius="xl"
          className="tip-button"
          onClick={kofi.open}
          aria-label="Tip with Ko-fi"
        >
          <span className="tip-label">
            Tip with
            <img src={kofiLogo} alt="" className="tip-logo tip-logo-kofi" />
          </span>
        </Button>
        <Button
          variant="default"
          radius="xl"
          className="tip-button"
          onClick={gcash.open}
          aria-label="Tip with GCash"
        >
          <span className="tip-label">
            Tip with
            <img src={gcashLogo} alt="" className="tip-logo tip-logo-gcash" />
          </span>
        </Button>
      </div>

      <Modal
        opened={kofiOpened}
        onClose={kofi.close}
        title="Tip with Ko-fi"
        closeButtonProps={CLOSE_BUTTON}
        centered
      >
        <Thanks />
        <iframe
          src={KOFI_PANEL}
          title="Tip with Ko-fi"
          className="tip-kofi-panel"
          height={KOFI_PANEL_HEIGHT}
        />
        <Text ta="center" c="dimmed" mt="xs">
          Panel not loading?{' '}
          <Anchor href={KOFI_PAGE} target="_blank" rel="noopener noreferrer">
            ko-fi.com/jillguardian
            <VisuallyHidden> (opens in a new tab)</VisuallyHidden>
          </Anchor>
        </Text>
      </Modal>

      <Modal
        opened={gcashOpened}
        onClose={gcash.close}
        title="Tip with GCash"
        closeButtonProps={CLOSE_BUTTON}
        centered
      >
        <Thanks />
        <img src={gcashQr} alt="GCash QR code for tips" className="tip-gcash-qr" />
        <Text fw={600} mt="sm">
          {GCASH_ACCOUNT_NAME}
        </Text>
        <Text c="dimmed">Scan this with GCash. Transfer fees may apply.</Text>
      </Modal>
    </>
  )
}
