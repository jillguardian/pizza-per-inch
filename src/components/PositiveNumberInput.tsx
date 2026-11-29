import { NumberInput, VisuallyHidden, type NumberInputProps } from '@mantine/core'
import { useState, type ReactElement } from 'react'
import { numberSeparators } from '../lib/format'
import { toNumber } from './toNumber'

interface Props extends Omit<NumberInputProps, 'error' | 'onChange' | 'onFocus' | 'onBlur'> {
  // What the card says is missing ("Add a price to compare"). A screen reader hears it at the
  // field while the field needs a value.
  reason: string | null
  // The value the app holds for this field, which decides whether it is valid.
  current: number
  // The largest value the field accepts. Typing past it is refused, as the quantity field does, and
  // a larger value (from a comparison saved before the limit) is brought down to it on leaving.
  max: number
  onValue: (value: number) => void
}

// A price or a size. Anything at or below 0 cannot be compared, so the field gets a red border and
// is marked invalid. The card's result line already shows what is missing, and a visible message
// here would add a line and move the card, so the message is only for screen readers: Mantine's
// error slot holds it hidden, with no margin, and links it to the field. (Mantine builds the
// field's aria-describedby itself, so pointing at the result line is not possible.) The border
// waits until the visitor is not typing in the field, so clearing it to type a new number does not
// flash it.
const SEPARATORS = numberSeparators()

export function PositiveNumberInput({
  reason,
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
      // An edit that makes the number smaller is always allowed, so a value above the limit can be
      // deleted. Refusing it as well left such a field impossible to edit.
      isAllowed={({ floatValue }) =>
        floatValue === undefined || floatValue <= max || floatValue < current
      }
      hideControls
      error={
        invalid ? <VisuallyHidden>{reason ?? 'Enter a value above 0.'}</VisuallyHidden> : undefined
      }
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
