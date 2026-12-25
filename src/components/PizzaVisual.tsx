import type { ReactElement } from 'react'
import { rectangleLayout, roundLayout, type Topping } from '../lib/toppings'
import type { PizzaShape } from '../lib/pizza'

interface PizzaVisualProps {
  shape: PizzaShape
  width: number
  length: number
  maxSize: number
  label: string
  // Different seeds give different toppings, and the same seed always gives the same ones.
  seed: number
}

const MAX_SIZE_PX = 150
const MIN_SIZE_PX = 20

// Flat colors, with no outline, so the drawing works on a light and on a dark card. It is artwork,
// not interface color, so it does not come from the theme.
const CRUST_COLOR = '#d9a05b'
const CHEESE_COLOR = '#f2c14e'
const PEPPERONI_COLOR = '#e0554b'
const OLIVE_COLOR = '#2f2a5c'
const PEPPER_COLOR = '#5fa75b'
const MUSHROOM_COLOR = '#fff1d6'

function toPx(size: number, maxSize: number): number {
  return Math.max(MIN_SIZE_PX, (size / Math.max(maxSize, 1)) * MAX_SIZE_PX)
}

export function PizzaVisual({
  shape,
  width,
  length,
  maxSize,
  label,
  seed,
}: Readonly<PizzaVisualProps>): ReactElement {
  const widthPx = toPx(width, maxSize)
  const lengthPx = toPx(length, maxSize)

  return shape === 'round' ? (
    <RoundPizza sizePx={widthPx} label={label} seed={seed} />
  ) : (
    <RectangularPizza widthPx={widthPx} lengthPx={lengthPx} label={label} seed={seed} />
  )
}

function Piece({ kind, x, y, r, turn }: Readonly<Topping>): ReactElement {
  if (kind === 'olive') {
    return (
      <>
        <circle cx={x} cy={y} r={r} fill={OLIVE_COLOR} />
        {r > 3 && <circle cx={x} cy={y} r={r * 0.38} fill={CHEESE_COLOR} />}
      </>
    )
  }
  if (kind === 'pepper') {
    return (
      <circle
        cx={x}
        cy={y}
        r={r * 0.78}
        fill="none"
        stroke={PEPPER_COLOR}
        strokeWidth={Math.max(1.2, r * 0.5)}
      />
    )
  }
  if (kind === 'mushroom') {
    // Drawn in units of r: a cap and a stem, so the piece fits in a circle of radius r when turned.
    return (
      <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${r})`} fill={MUSHROOM_COLOR}>
        <path d="M-0.95 0.1a0.95 0.9 0 0 1 1.9 0z" />
        <rect x="-0.28" y="0.05" width="0.56" height="0.8" rx="0.15" />
      </g>
    )
  }
  return <circle cx={x} cy={y} r={r} fill={PEPPERONI_COLOR} />
}

function Toppings({ toppings }: Readonly<{ toppings: Topping[] }>): ReactElement {
  return (
    <>
      {toppings.map((topping) => (
        <Piece key={`${topping.x}-${topping.y}`} {...topping} />
      ))}
    </>
  )
}

// The viewBox matches the pixel size, so the crust and the pepperoni keep their size in pixels
// however big or small the pizza is.
function RoundPizza({
  sizePx,
  label,
  seed,
}: Readonly<{ sizePx: number; label: string; seed: number }>): ReactElement {
  const { crust, toppings } = roundLayout(sizePx, seed)
  const center = sizePx / 2

  return (
    <svg
      viewBox={`0 0 ${sizePx} ${sizePx}`}
      width={sizePx}
      height={sizePx}
      role="img"
      aria-label={label}
    >
      <circle cx={center} cy={center} r={center - 0.5} fill={CRUST_COLOR} />
      <circle cx={center} cy={center} r={center - 0.5 - crust} fill={CHEESE_COLOR} />
      <Toppings toppings={toppings} />
    </svg>
  )
}

function RectangularPizza({
  widthPx,
  lengthPx,
  label,
  seed,
}: Readonly<{ widthPx: number; lengthPx: number; label: string; seed: number }>): ReactElement {
  const { crust, toppings } = rectangleLayout(widthPx, lengthPx, seed)
  const outerRadius = Math.min(10, Math.min(widthPx, lengthPx) * 0.14)

  return (
    <svg
      viewBox={`0 0 ${widthPx} ${lengthPx}`}
      width={widthPx}
      height={lengthPx}
      role="img"
      aria-label={label}
    >
      <rect width={widthPx} height={lengthPx} rx={outerRadius} fill={CRUST_COLOR} />
      <rect
        x={crust}
        y={crust}
        width={widthPx - 2 * crust}
        height={lengthPx - 2 * crust}
        rx={Math.max(1, outerRadius - crust / 2)}
        fill={CHEESE_COLOR}
      />
      <Toppings toppings={toppings} />
    </svg>
  )
}
