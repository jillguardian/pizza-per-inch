import { NumberInput, type NumberInputProps } from '@mantine/core'
import { useState, type ReactElement } from 'react'
import { toNumber } from './toNumber'

interface Props extends Omit<NumberInputProps, 'error' | 'onChange' | 'onFocus' | 'onBlur'> {
  // The word in the message: "Enter a price above 0."
  noun: string
  // The value the app holds for this field, which decides whether it is valid.
  current: number
  // The largest value the field accepts. Typing past it is refused, as the quantity field does.
  max: number
  onValue: (value: number) => void
}

// A price or a size. Anything at or below 0 cannot be compared, so the field says so. The message
// waits until the visitor is not typing in the field, so clearing it to type a new number does
// not flash an error. Mantine marks the field invalid and links the message to it.
export function PositiveNumberInput({
  noun,
  current,
  max,
  onValue,
  ...props
}: Readonly<Props>): ReactElement {
  const [editing, setEditing] = useState(false)
  const invalid = !editing && !(current > 0)
  return (
    <NumberInput
      {...props}
      min={0}
      allowNegative={false}
      allowLeadingZeros={false}
      isAllowed={({ floatValue }) => floatValue === undefined || floatValue <= max}
      hideControls
      error={invalid ? `Enter a ${noun} above 0.` : undefined}
      onFocus={() => setEditing(true)}
      onBlur={() => setEditing(false)}
      onChange={(value) => onValue(toNumber(value))}
    />
  )
}
