import { Button, Group, Modal, Text } from '@mantine/core'
import { useState, type ReactElement } from 'react'
import type { SavedComparison } from '../lib/saved'

// What a shared link needs from the visitor: whether to replace their own offers, or to know that
// the link could not be opened.
export type SharedLinkQuestion =
  { kind: 'replace'; shared: SavedComparison; ownCount: number } | { kind: 'broken' }

interface Props {
  question: SharedLinkQuestion | null
  onReplace: (shared: SavedComparison) => void
  onClose: () => void
}

const offers = (count: number): string => `${count} offer${count === 1 ? '' : 's'}`

export function SharedLinkDialog({ question, onReplace, onClose }: Readonly<Props>): ReactElement {
  // The dialog fades out after the question is answered. It keeps showing the last question until
  // then, or it would lose its text and shrink while still on screen.
  const [last, setLast] = useState(question)
  if (question !== null && question !== last) setLast(question)
  const shown = question ?? last

  return (
    <Modal
      opened={question !== null}
      onClose={onClose}
      title={
        shown?.kind === 'broken' ? 'This link could not be opened' : 'Open the shared comparison?'
      }
      centered
    >
      {shown?.kind === 'broken' && (
        <>
          <Text mb="md">
            It may have been cut short or changed along the way. Your own comparison is as it was.
          </Text>
          <Group justify="flex-end">
            <Button onClick={onClose}>OK</Button>
          </Group>
        </>
      )}
      {shown?.kind === 'replace' && (
        <>
          <Text mb="md">
            It replaces your {offers(shown.ownCount)} with the {offers(shown.shared.offers.length)}{' '}
            in the link, and uses its currency and settings. Your own offers cannot be brought back.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Keep mine
            </Button>
            <Button onClick={() => onReplace(shown.shared)}>Replace</Button>
          </Group>
        </>
      )}
    </Modal>
  )
}
