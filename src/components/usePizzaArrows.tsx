import { ActionIcon, Button } from '@mantine/core'
import { useEffect, useRef, type ReactElement } from 'react'
import { ChevronIcon } from './ChevronIcon'

export type ArrowDirection = 'previous' | 'next'

interface ArrowOptions {
  // In a button group, the arrow is a button like its neighbors. Beside the picture it is a bare
  // icon.
  inGroup?: boolean
  className?: string
}

// The arrows that move through the pizzas of an offer, for whichever place on the card shows them.
export function usePizzaArrows(
  index: number,
  count: number,
  onSelect: (index: number) => void,
): (direction: ArrowDirection, options?: ArrowOptions) => ReactElement {
  const previous = useRef<HTMLButtonElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  // An arrow is disabled at the end of the list, and a disabled button cannot keep focus. Once the
  // new pizza is showing, the other arrow is enabled again and can take it.
  const focusAfterSelect = useRef<ArrowDirection | null>(null)

  function select(target: number): void {
    if (target === 0) focusAfterSelect.current = 'next'
    else if (target === count - 1) focusAfterSelect.current = 'previous'
    onSelect(target)
  }

  useEffect(() => {
    if (focusAfterSelect.current === null) return
    const arrow = focusAfterSelect.current === 'next' ? next : previous
    arrow.current?.focus()
    focusAfterSelect.current = null
  }, [index])

  return (direction, { inGroup = false, className } = {}): ReactElement => {
    const isPrevious = direction === 'previous'
    const common = {
      ref: isPrevious ? previous : next,
      'aria-label': isPrevious ? 'Previous pizza' : 'Next pizza',
      disabled: isPrevious ? index === 0 : index === count - 1,
      onClick: (): void => select(isPrevious ? index - 1 : index + 1),
      className,
    }
    const icon = <ChevronIcon direction={isPrevious ? 'left' : 'right'} />
    return inGroup ? (
      <Button {...common} variant="default" size="sm" px="xs">
        {icon}
      </Button>
    ) : (
      <ActionIcon {...common} variant="subtle" color="gray" size={32}>
        {icon}
      </ActionIcon>
    )
  }
}
