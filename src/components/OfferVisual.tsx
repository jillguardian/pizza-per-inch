import { type ReactElement } from 'react'
import { outline, type Pizza } from '../lib/pizza'
import { PizzaVisual } from './PizzaVisual'
import { usePizzaArrows } from './usePizzaArrows'
import './OfferVisual.css'

interface OfferVisualProps {
  pizza: Pizza
  maxSizeInches: number
  index: number
  count: number
  seed: number
  onSelect: (index: number) => void
}

function describe(pizza: Pizza): string {
  return pizza.shape === 'round'
    ? `${pizza.diameter} ${pizza.unit} pizza`
    : `${pizza.width} × ${pizza.length} ${pizza.unit} rectangular pizza`
}

// Draws the pizza being edited, with arrows to move through the pizzas of an offer. Every pizza
// of every offer shares one scale, so sizes can be compared by eye across cards and arrows.
export function OfferVisual({
  pizza,
  maxSizeInches,
  index,
  count,
  seed,
  onSelect,
}: Readonly<OfferVisualProps>): ReactElement {
  const { width, length } = outline(pizza, 'in')
  const arrow = usePizzaArrows(index, count, onSelect)

  return (
    <div className="offer-visual">
      {count > 1 && arrow('previous', { className: 'arrow previous' })}
      <div className="picture">
        <PizzaVisual
          shape={pizza.shape}
          width={width}
          length={length}
          maxSize={maxSizeInches}
          label={describe(pizza)}
          seed={seed}
        />
      </div>
      {count > 1 && arrow('next', { className: 'arrow next' })}
    </div>
  )
}
