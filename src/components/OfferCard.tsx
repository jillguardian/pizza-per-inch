import {
  ActionIcon,
  Badge,
  Card,
  Group,
  Paper,
  Stack,
  Text,
  Textarea,
  TextInput,
  VisuallyHidden,
} from '@mantine/core'
import { useState, type ReactElement } from 'react'
import { pricePerSquareUnit, type Offer, type OfferRank } from '../lib/offer'
import type { Pizza, SizeUnit } from '../lib/pizza'
import { percentAboveBestFigure, pricePerAreaFigure } from '../lib/format'
import { missingToCompare } from '../lib/validation'
import { FigureText } from './FigureText'
import { offerNameId } from './focusIds'
import { HelpTip } from './HelpTip'
import { OfferVisual } from './OfferVisual'
import { PizzaFields } from './PizzaFields'
import { PositiveNumberInput } from './PositiveNumberInput'
import { rankColor } from './rankColor'
import { TrashIcon } from './TrashIcon'
import './OfferCard.css'

interface OfferCardProps {
  offer: Offer
  currency: string
  priceUnit: SizeUnit
  rank: OfferRank | null
  maxSizeInches: number
  showBundles: boolean
  compact: boolean
  onChange: (changes: Partial<Pick<Offer, 'name' | 'notes' | 'price'>>) => void
  onPizzaChange: (pizzaId: number, changes: Partial<Pizza>) => void
  onAddPizza: () => void
  onRemovePizza: (pizzaId: number) => void
  onRemove: () => void
}

const PRICE_HELP = 'What you pay for the whole offer.'

// Large enough for currencies with big numbers (a pizza costs hundreds of thousands of dong or
// rupiah), and short enough to stay readable in the field.
const MAX_PRICE = 9_999_999.99

export function OfferCard({
  offer,
  currency,
  priceUnit,
  rank,
  maxSizeInches,
  showBundles,
  compact,
  onChange,
  onPizzaChange,
  onAddPizza,
  onRemovePizza,
  onRemove,
}: Readonly<OfferCardProps>): ReactElement {
  const unitPrice = pricePerSquareUnit(offer, priceUnit)
  const missing = missingToCompare(offer)
  const isBest = rank?.rank === 1
  const [selectedIndex, setSelectedIndex] = useState(0)
  // A removed pizza can leave the selection past the end.
  const index = Math.min(selectedIndex, offer.pizzas.length - 1)
  const pizza = offer.pizzas[index]

  // The new pizza is appended, so it will be the last one.
  function handleAddPizza(): void {
    onAddPizza()
    setSelectedIndex(offer.pizzas.length)
  }

  const fields = (
    <PizzaFields
      pizza={pizza}
      index={index}
      count={offer.pizzas.length}
      showBundles={showBundles}
      compact={compact}
      onSelect={setSelectedIndex}
      onChange={(changes) => onPizzaChange(pizza.id, changes)}
      onAdd={handleAddPizza}
      onRemove={() => onRemovePizza(pizza.id)}
    />
  )

  const rankBadge = rank && (
    <Badge
      size={compact ? 'md' : 'lg'}
      color={rankColor(rank.rank)}
      title={isBest ? `Rank ${rank.rank}, best value` : `Rank ${rank.rank}`}
      className={compact ? undefined : 'rank'}
    >
      <VisuallyHidden>Rank </VisuallyHidden>#{rank.rank}
    </Badge>
  )

  return (
    <Card
      component="section"
      withBorder
      padding="md"
      radius="md"
      className={isBest ? 'offer best' : 'offer'}
    >
      <Stack gap="md">
        <Stack gap="xs">
          <Group gap="xs" wrap="nowrap">
            <TextInput
              id={offerNameId(offer.id)}
              aria-label="Name"
              value={offer.name}
              onChange={(event) => onChange({ name: event.currentTarget.value })}
              style={{ flex: 1, minWidth: 0 }}
            />
            <ActionIcon
              variant="light"
              color="red"
              size={36}
              aria-label="Remove offer"
              title="Remove offer"
              onClick={onRemove}
            >
              <TrashIcon />
            </ActionIcon>
          </Group>
          <PositiveNumberInput
            label={`Price (${currency})`}
            description={showBundles && !compact ? PRICE_HELP : undefined}
            rightSection={
              showBundles && compact ? (
                <HelpTip label="About the price">{PRICE_HELP}</HelpTip>
              ) : undefined
            }
            noun="price"
            current={offer.price}
            max={MAX_PRICE}
            decimalScale={2}
            defaultValue={offer.price}
            onValue={(price) => onChange({ price })}
          />
          <Group
            justify="space-between"
            wrap="nowrap"
            // As tall as the bold price line, so a card that shows what is missing in smaller text
            // stays the same height as the others.
            mih="calc(var(--mantine-font-size-md) * var(--mantine-line-height))"
            className="offer-result"
          >
            {unitPrice === null ? (
              <Text size="sm" c="dimmed">
                {missing ?? '—'}
              </Text>
            ) : (
              <Text fw={700}>
                <FigureText figure={pricePerAreaFigure(unitPrice, currency)} />
                {` / ${priceUnit}²`}
              </Text>
            )}
            {rank && (
              <Group gap="xs" wrap="nowrap">
                {compact && rankBadge}
                <Text
                  size="sm"
                  fw={isBest ? 700 : 400}
                  c={isBest ? 'var(--app-color-best-value)' : 'dimmed'}
                >
                  {isBest ? (
                    'Best value'
                  ) : (
                    <>
                      <FigureText figure={percentAboveBestFigure(rank.percentAboveBest)} />
                      {' vs best'}
                    </>
                  )}
                </Text>
              </Group>
            )}
          </Group>
        </Stack>
        {compact ? (
          fields
        ) : (
          <Paper withBorder radius="md" p="sm" className="pizza-box">
            <Stack gap="md">
              <div className="visual-frame">
                {rankBadge}
                <OfferVisual
                  pizza={pizza}
                  maxSizeInches={maxSizeInches}
                  index={index}
                  count={offer.pizzas.length}
                  onSelect={setSelectedIndex}
                />
              </div>
              {fields}
            </Stack>
          </Paper>
        )}
        {!compact && (
          <Textarea
            label="Notes"
            rows={2}
            resize="none"
            value={offer.notes}
            onChange={(event) => onChange({ notes: event.currentTarget.value })}
          />
        )}
      </Stack>
    </Card>
  )
}
