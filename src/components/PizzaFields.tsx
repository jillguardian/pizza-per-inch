import { Button, Group, NativeSelect, Stack, Text } from '@mantine/core'
import { useRef, type ReactElement } from 'react'
import type { Pizza, PizzaShape, SizeUnit } from '../lib/pizza'
import { CloseIcon } from './CloseIcon'
import { PlusIcon } from './PlusIcon'
import { PositiveNumberInput } from './PositiveNumberInput'
import { QuantityInput } from './QuantityInput'
import { usePizzaArrows } from './usePizzaArrows'

interface PizzaFieldsProps {
  pizza: Pizza
  index: number
  count: number
  showBundles: boolean
  compact: boolean
  onSelect: (index: number) => void
  onChange: (changes: Partial<Pizza>) => void
  onAdd: () => void
  onRemove: () => void
}

const SIZE_UNIT_OPTIONS = ['in', 'cm']
const SHAPE_OPTIONS = [
  { value: 'round', label: 'Round' },
  { value: 'rectangular', label: 'Rectangle' },
]

// Well past any real pizza in inches or centimetres, and short enough to stay readable.
const MAX_SIZE = 999.99

// The number fields are uncontrolled (defaultValue) so Mantine owns the typed text,
// including partial input like "0." and cleared fields. They are keyed by pizza, so showing
// another pizza starts them afresh. The buttons are not, so they keep keyboard focus.

export function PizzaFields({
  pizza,
  index,
  count,
  showBundles,
  compact,
  onSelect,
  onChange,
  onAdd,
  onRemove,
}: Readonly<PizzaFieldsProps>): ReactElement {
  const addButton = useRef<HTMLButtonElement>(null)
  const arrow = usePizzaArrows(index, count, onSelect)
  const arrows = compact && count > 1

  // Remove is disabled once one pizza is left, and a disabled button cannot keep focus.
  const removeLeavesOnePizza = count === 2

  function handleRemove(): void {
    if (removeLeavesOnePizza) addButton.current?.focus()
    onRemove()
  }

  return (
    <Stack
      component="fieldset"
      gap="xs"
      aria-label={`Pizza ${index + 1}`}
      style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
    >
      {showBundles && (
        <div>
          {/* A card that shows no picture has no arrows beside it, so they go with the label. */}
          <Group gap="xs" wrap="nowrap" justify="space-between" mb={4}>
            <Text size="sm" fw={500}>
              {count > 1 ? `Pizza ${index + 1} of ${count}` : `Pizza ${index + 1}`}
            </Text>
            {arrows && (
              <Group gap="xs" wrap="nowrap">
                {arrow('previous', { variant: 'default', size: 30 })}
                {arrow('next', { variant: 'default', size: 30 })}
              </Group>
            )}
          </Group>
          {!compact && (
            <Text size="xs" c="dimmed" mb={6}>
              Just one pizza → nothing to do
              <br />
              Same pizza, several of them → Quantity
              <br />A different pizza in the deal → Add
            </Text>
          )}
          <Button.Group className="pizza-actions">
            <Button
              ref={addButton}
              variant="default"
              size="sm"
              leftSection={<PlusIcon />}
              aria-label="Add pizza"
              style={{ flex: 1 }}
              onClick={onAdd}
            >
              Add
            </Button>
            <Button
              variant="default"
              size="sm"
              leftSection={<CloseIcon />}
              aria-label="Remove pizza"
              style={{ flex: 1 }}
              disabled={count === 1}
              onClick={handleRemove}
            >
              Remove
            </Button>
          </Button.Group>
        </div>
      )}
      <Group gap="xs" align="flex-end" wrap="nowrap">
        <NativeSelect
          label="Shape"
          data={SHAPE_OPTIONS}
          value={pizza.shape}
          onChange={(event) => onChange({ shape: event.currentTarget.value as PizzaShape })}
          style={{ flex: 1 }}
        />
        {showBundles && (
          <QuantityInput
            key={pizza.id}
            value={pizza.quantity}
            onChange={(quantity) => onChange({ quantity })}
          />
        )}
      </Group>
      {/* Aligned to the top, so a message under a size field does not pull the unit select down. */}
      <Group gap="xs" align="flex-start" wrap="nowrap">
        {pizza.shape === 'round' ? (
          <PositiveNumberInput
            key={pizza.id}
            label="Diameter"
            noun="diameter"
            max={MAX_SIZE}
            decimalScale={2}
            current={pizza.diameter}
            defaultValue={pizza.diameter}
            onValue={(diameter) => onChange({ diameter })}
            style={{ flex: 1, minWidth: 0 }}
          />
        ) : (
          <>
            <PositiveNumberInput
              key={`${pizza.id}-width`}
              label="Width"
              noun="width"
              max={MAX_SIZE}
              decimalScale={2}
              current={pizza.width}
              defaultValue={pizza.width}
              onValue={(width) => onChange({ width })}
              style={{ flex: 1, minWidth: 0 }}
            />
            <PositiveNumberInput
              key={`${pizza.id}-length`}
              label="Length"
              noun="length"
              max={MAX_SIZE}
              decimalScale={2}
              current={pizza.length}
              defaultValue={pizza.length}
              onValue={(length) => onChange({ length })}
              style={{ flex: 1, minWidth: 0 }}
            />
          </>
        )}
        <NativeSelect
          aria-label="Size unit"
          // A label that takes the same height as the size fields' labels, but is not shown, so
          // the select lines up with them. The spoken name stays "Size unit".
          label="Unit"
          labelProps={{ style: { visibility: 'hidden' } }}
          data={SIZE_UNIT_OPTIONS}
          value={pizza.unit}
          onChange={(event) => onChange({ unit: event.currentTarget.value as SizeUnit })}
          w={72}
        />
      </Group>
    </Stack>
  )
}
