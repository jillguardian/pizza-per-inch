import { describe, expect, it } from 'vitest'
import type { Offer } from './offer'
import { createPizza, type Pizza } from './pizza'
import { missingToCompare } from './validation'

const offer = (price: number, ...pizzas: Partial<Pizza>[]): Offer => ({
  id: 1,
  name: 'Offer',
  notes: '',
  price,
  pizzas: pizzas.map((changes, index) => ({ ...createPizza(index + 1), ...changes })),
})

describe('missingToCompare', () => {
  it('has nothing to say when the offer can be compared', () => {
    expect(missingToCompare(offer(12, {}))).toBeNull()
  })

  it.each([
    ['a price of 0', offer(0, {}), 'Add a price to compare'],
    ['a negative price, as saved data could hold', offer(-5, {}), 'Add a price to compare'],
    ['a diameter of 0', offer(12, { diameter: 0 }), 'Add a size to compare'],
    ['a negative diameter', offer(12, { diameter: -1 }), 'Add a size to compare'],
    [
      'a rectangle with no width',
      offer(12, { shape: 'rectangular', width: 0 }),
      'Add a size to compare',
    ],
    [
      'a rectangle with no length',
      offer(12, { shape: 'rectangular', length: 0 }),
      'Add a size to compare',
    ],
    ['no price and no size', offer(0, { diameter: 0 }), 'Add a price and a size to compare'],
    [
      'a quantity of 0, as saved data could hold',
      offer(12, { quantity: 0 }),
      'Add a quantity to compare',
    ],
  ])('asks for what is missing with %s', (_name, value, message) => {
    expect(missingToCompare(value)).toBe(message)
  })

  it('ignores the sizes that do not count for the shape', () => {
    expect(missingToCompare(offer(12, { shape: 'round', width: 0, length: 0 }))).toBeNull()
    expect(missingToCompare(offer(12, { shape: 'rectangular', diameter: 0 }))).toBeNull()
  })

  it('names the pizza in an offer with several, because only one is on screen', () => {
    expect(missingToCompare(offer(12, {}, { diameter: 0 }))).toBe(
      'Add a size for pizza 2 to compare',
    )
  })

  it('lists everything that is missing, in order', () => {
    expect(missingToCompare(offer(0, { diameter: 0 }, {}, { diameter: 0 }))).toBe(
      'Add a price, a size for pizza 1, and a size for pizza 3 to compare',
    )
  })
})
