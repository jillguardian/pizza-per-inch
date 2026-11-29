import { NumberInput, VisuallyHidden, type NumberInputProps } from '@mantine/core'
import { useState, type ReactElement } from 'react'
import { numberSeparators } from '../lib/format'
import { toNumber } from './toNumber'

interface Props extends Omit<NumberInputProps, 'error' | 'onChange' | 'onFocus' | 'onBlur'> {
  // The word in the message a screen reader hears at the field: "Enter a price above 0."
  noun: string
  // The value the app holds for this field, which decides whether it is valid.
  current: number
  // The largest value the field accepts. Typing past it is refused, as the quantity field does, and
  // a larger value (from a comparison saved before the limit) is brought down to it on leaving.
  max: number
  onValue: (value: number) => void
}

// A price or a size. Anything at or below 0 cannot be compared, so the field gets a red border and
// is marked invalid. The card's result line already shows what the offer needs, and a visible
// message here would add a line and move the card, so the field's own message ("Enter a diameter
// above 0.") is only for screen readers: Mantine's error slot holds it hidden, with no margin, and
// links it to the field. The border waits until the visitor is not typing in the field, so clearing
// it to type a new number does not flash it.
const SEPARATORS = numberSeparators()

const wholeDigits = (value: number): number => String(Math.trunc(Math.abs(value))).length

// A value within the limit is allowed. A value above it (saved before the limit existed) can only
// lose digits, so it can be deleted down to the limit, but not replaced by another value above it.
// Refusing every edit left such a field impossible to edit.
function allowed(next: number | undefined, current: number, max: number): boolean {
  if (next === undefined || next <= max) return true
  return current > max && wholeDigits(next) < wholeDigits(current)
}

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
      max={max}
      allowNegative={false}
      allowLeadingZeros={false}
      thousandSeparator={SEPARATORS.thousand}
      decimalSeparator={SEPARATORS.decimal}
      // Only the visitor's own decimal separator. Mantine also takes "." and "," by default, so
      // typing "1,250" in English gave 1.25.
      allowedDecimalSeparators={[SEPARATORS.decimal]}
      isAllowed={({ floatValue }) => allowed(floatValue, current, max)}
      hideControls
      error={invalid ? <VisuallyHidden>{`Enter a ${noun} above 0.`}</VisuallyHidden> : undefined}
      // Out of the layout altogether: the slot is there only for screen readers.
      errorProps={{ style: { position: 'absolute', margin: 0 } }}
      // Only the border turns red. Mantine also colors the typed text, which adds nothing, and adds
      // a margin under the field for its message, which would make the card taller.
      styles={{ input: { color: 'var(--mantine-color-text)' }, wrapper: { marginBottom: 0 } }}
      onFocus={() => setEditing(true)}
      onBlur={() => setEditing(false)}
      onChange={(value) => onValue(toNumber(value))}
    />
  )
}
