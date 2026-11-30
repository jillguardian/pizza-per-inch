import { Button, Group, Modal, Text } from '@mantine/core'
import type { ReactElement } from 'react'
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
  if (question?.kind === 'broken') {
    return (
      <Modal opened onClose={onClose} title="This link could not be opened" centered>
        <Text mb="md">
          It may have been cut short or changed along the way. Your own comparison is as it was.
        </Text>
        <Group justify="flex-end">
          <Button onClick={onClose}>OK</Button>
        </Group>
      </Modal>
    )
  }
  return (
    <Modal
      opened={question !== null}
      onClose={onClose}
      title="Open the shared comparison?"
      centered
    >
      {question !== null && (
        <>
          <Text mb="md">
            It replaces your {offers(question.ownCount)} with the{' '}
            {offers(question.shared.offers.length)} in the link, and uses its currency and settings.
            Your own offers cannot be brought back.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Keep mine
            </Button>
            <Button onClick={() => onReplace(question.shared)}>Replace</Button>
          </Group>
        </>
      )}
    </Modal>
  )
}
