import { describe, expect, it } from 'vitest'
import { rectangleLayout, roundLayout, type Topping, type ToppingKind } from './toppings'

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1)
const ROUND_SIZES = [20, 24, 30, 36, 45, 56, 64, 80, 100, 110, 130, 150]
const RECTANGLES: [number, number][] = [
  [150, 75],
  [150, 150],
  [150, 110],
  [110, 150],
  [100, 50],
  [64, 32],
  [64, 90],
  [36, 18],
  [36, 50],
  [20, 10],
  [20, 28],
  [20, 20],
]

function overlapping(toppings: Topping[]): [Topping, Topping][] {
  return toppings.flatMap((a, i) =>
    toppings
      .slice(i + 1)
      .filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r)
      .map((b): [Topping, Topping] => [a, b]),
  )
}

describe('roundLayout', () => {
  it.each(ROUND_SIZES)('keeps every piece inside the cheese at %ipx, for any seed', (size) => {
    for (const seed of SEEDS) {
      const { crust, toppings } = roundLayout(size, seed)
      const cheeseRadius = size / 2 - 0.5 - crust

      for (const { x, y, r } of toppings) {
        expect(Math.hypot(x - size / 2, y - size / 2) + r, `seed ${seed}`).toBeLessThanOrEqual(
          cheeseRadius,
        )
      }
    }
  })

  it.each(ROUND_SIZES)('keeps the pieces apart at %ipx, for any seed', (size) => {
    for (const seed of SEEDS) {
      expect(overlapping(roundLayout(size, seed).toppings), `seed ${seed}`).toEqual([])
    }
  })

  it('draws the same pizza for the same seed', () => {
    expect(roundLayout(120, 7)).toEqual(roundLayout(120, 7))
  })

  it('draws different toppings for different seeds', () => {
    const layouts = new Set(SEEDS.map((seed) => JSON.stringify(roundLayout(150, seed).toppings)))
    expect(layouts.size).toBe(SEEDS.length)
  })

  it('does not always put the same number of pieces on a big pizza', () => {
    const counts = new Set(SEEDS.map((seed) => roundLayout(150, seed).toppings.length))
    expect(counts.size).toBeGreaterThan(1)
  })

  it('puts more pieces on a bigger pizza', () => {
    expect(roundLayout(150, 1).toppings.length).toBeGreaterThan(roundLayout(20, 1).toppings.length)
  })

  it('has pieces of different sizes on a big pizza', () => {
    const sizes = new Set(roundLayout(150, 1).toppings.map(({ r }) => r.toFixed(2)))
    expect(sizes.size).toBeGreaterThan(3)
  })

  it('keeps the crust thin, even on the biggest pizza', () => {
    expect(roundLayout(150, 1).crust).toBeLessThanOrEqual(14)
  })

  it('keeps a crust that can be seen on the smallest pizza', () => {
    expect(roundLayout(20, 1).crust).toBeGreaterThanOrEqual(2)
  })
})

describe('rectangleLayout', () => {
  it.each(RECTANGLES)('keeps every piece inside the cheese at %i by %i, for any seed', (w, l) => {
    for (const seed of SEEDS) {
      const { crust, toppings } = rectangleLayout(w, l, seed)

      for (const { x, y, r } of toppings) {
        expect(x - r, `seed ${seed}`).toBeGreaterThanOrEqual(crust)
        expect(x + r, `seed ${seed}`).toBeLessThanOrEqual(w - crust)
        expect(y - r, `seed ${seed}`).toBeGreaterThanOrEqual(crust)
        expect(y + r, `seed ${seed}`).toBeLessThanOrEqual(l - crust)
      }
    }
  })

  it.each(RECTANGLES)('keeps the pieces apart at %i by %i, for any seed', (w, l) => {
    for (const seed of SEEDS) {
      expect(overlapping(rectangleLayout(w, l, seed).toppings), `seed ${seed}`).toEqual([])
    }
  })

  it.each(RECTANGLES)('puts at least one piece on it at %i by %i, for any seed', (w, l) => {
    for (const seed of SEEDS) {
      expect(rectangleLayout(w, l, seed).toppings.length, `seed ${seed}`).toBeGreaterThan(0)
    }
  })

  it('draws the same pizza for the same seed', () => {
    expect(rectangleLayout(150, 75, 7)).toEqual(rectangleLayout(150, 75, 7))
  })

  it('draws different toppings for different seeds', () => {
    const layouts = new Set(
      SEEDS.map((seed) => JSON.stringify(rectangleLayout(150, 75, seed).toppings)),
    )
    expect(layouts.size).toBe(SEEDS.length)
  })

  it('keeps the crust thin on a big square, where 10% of a side was too heavy', () => {
    expect(rectangleLayout(150, 150, 1).crust).toBeLessThanOrEqual(9)
  })

  it('spreads the pieces over the whole length of a long pizza, for any seed', () => {
    for (const seed of SEEDS) {
      const xs = rectangleLayout(150, 75, seed).toppings.map(({ x }) => x)

      expect(Math.min(...xs), `seed ${seed}`).toBeLessThan(45)
      expect(Math.max(...xs), `seed ${seed}`).toBeGreaterThan(105)
    }
  })

  it('offsets every other row, so the pieces are not in a plain grid', () => {
    const { toppings } = rectangleLayout(150, 150, 1)
    const rows = [...new Set(toppings.map(({ y }) => Math.round(y / 10)))]

    expect(rows.length).toBeGreaterThan(1)
  })
})

describe('a seed that is huge, negative or not a number', () => {
  // Ids come from saved data and shared links, which accept any positive whole number.
  it.each([Infinity, 1e303, -7, Number.NaN])('still gives toppings for the seed %s', (seed) => {
    for (const toppings of [
      roundLayout(150, seed).toppings,
      rectangleLayout(150, 75, seed).toppings,
    ]) {
      expect(toppings.length).toBeGreaterThan(0)
      expect(toppings.every(({ x, y, r }) => [x, y, r].every(Number.isFinite))).toBe(true)
    }
  })
})

describe('what goes on a pizza', () => {
  const kindsOn = (seed: number): Set<ToppingKind> =>
    new Set(roundLayout(150, seed).toppings.map(({ kind }) => kind))

  it('can have olives, pepper rings and mushrooms as well as pepperoni', () => {
    const seen = new Set(SEEDS.flatMap((seed) => [...kindsOn(seed)]))

    expect([...seen].sort()).toEqual(['mushroom', 'olive', 'pepper', 'pepperoni'])
  })

  it('leaves some pizzas with pepperoni only, and gives others something else', () => {
    const onlyPepperoni = SEEDS.filter((seed) => kindsOn(seed).size === 1)

    expect(onlyPepperoni.length).toBeGreaterThan(0)
    expect(onlyPepperoni.length).toBeLessThan(SEEDS.length)
  })

  it('picks the same toppings for the same seed', () => {
    expect(roundLayout(150, 9).toppings.map(({ kind }) => kind)).toEqual(
      roundLayout(150, 9).toppings.map(({ kind }) => kind),
    )
  })

  it('puts toppings other than pepperoni on rectangles too', () => {
    const seen = new Set(
      SEEDS.flatMap((seed) => rectangleLayout(150, 150, seed).toppings.map(({ kind }) => kind)),
    )

    expect(seen.size).toBe(4)
  })
})
