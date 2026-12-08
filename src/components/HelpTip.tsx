import { ActionIcon, Popover } from '@mantine/core'
import { useState, type ReactElement, type ReactNode } from 'react'
import { InfoIcon } from './InfoIcon'

interface HelpTipProps {
  // What the button is called, for a screen reader: "About the price".
  label: string
  children: ReactNode
}

// An info button that opens a short help text. A hover tooltip does not work on a phone and cannot
// be reached by keyboard, so the text opens on a tap, Enter or Space, and closes on Escape or a tap
// elsewhere.
export function HelpTip({ label, children }: Readonly<HelpTipProps>): ReactElement {
  const [opened, setOpened] = useState(false)
  return (
    <Popover
      width={240}
      position="bottom-end"
      shadow="md"
      withArrow
      opened={opened}
      onChange={setOpened}
    >
      <Popover.Target>
        {/* Focus stays on the button, so Escape is heard here and not by the text. */}
        <ActionIcon
          variant="subtle"
          color="gray"
          size={28}
          aria-label={label}
          onClick={() => setOpened((open) => !open)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpened(false)
          }}
        >
          <InfoIcon />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown fz="xs">{children}</Popover.Dropdown>
    </Popover>
  )
}
