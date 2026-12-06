import { ActionIcon } from '@mantine/core'
import { useEffect, useRef, type ReactElement } from 'react'
import { ChevronIcon } from './ChevronIcon'

export type ArrowDirection = 'previous' | 'next'

interface ArrowOptions {
  variant: 'subtle' | 'default'
  size?: number
  className?: string
}

// The arrows that move through the pizzas of an offer, for whichever place on the card shows them.
export function usePizzaArrows(
  index: number,
  count: number,
  onSelect: (index: number) => void,
): (direction: ArrowDirection, options: ArrowOptions) => ReactElement {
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

  return (direction, { variant, size = 32, className }) =>
    direction === 'previous' ? (
      <ActionIcon
        ref={previous}
        variant={variant}
        color="gray"
        size={size}
        aria-label="Previous pizza"
        disabled={index === 0}
        onClick={() => select(index - 1)}
        className={className}
      >
        <ChevronIcon direction="left" />
      </ActionIcon>
    ) : (
      <ActionIcon
        ref={next}
        variant={variant}
        color="gray"
        size={size}
        aria-label="Next pizza"
        disabled={index === count - 1}
        onClick={() => select(index + 1)}
        className={className}
      >
        <ChevronIcon direction="right" />
      </ActionIcon>
    )
}
