import { describe, expect, it } from 'vitest'
import { isSupportedCurrency, REGION_CURRENCY } from './currencies'
import { areExampleOffers, EXAMPLE_PRICES, exampleOffers } from './examples'
import { pricePerSquareUnit, rankOffers } from './offer'
import page from '../../index.html?raw'

const TABLE = Object.entries(EXAMPLE_PRICES)

describe('exampleOffers', () => {
  it('gives a small, a medium and a large pizza, in that order', () => {
    const offers = exampleOffers('USD')

    expect(offers.map(({ name }) => name)).toEqual(['Small', 'Medium', 'Large'])
    expect(offers.map(({ pizzas }) => pizzas[0].diameter)).toEqual([10, 12, 16])
    expect(offers.every(({ pizzas }) => pizzas.length === 1 && pizzas[0].shape === 'round')).toBe(
      true,
    )
  })

  it('gives the offers their own ids', () => {
    expect(exampleOffers('USD').map(({ id }) => id)).toEqual([1, 2, 3])
  })

  it('uses prices that suit the currency', () => {
    const smallPrice = (currency: string): number => exampleOffers(currency)[0].price

    expect(smallPrice('USD')).toBe(9)
    expect(smallPrice('EUR')).toBe(8)
    expect(smallPrice('JPY')).toBeGreaterThan(1000)
    expect(smallPrice('IDR')).toBeGreaterThan(10_000)
  })

  it('uses the US dollar prices for a currency that is not in the table', () => {
    expect(exampleOffers('XYZ')).toEqual(exampleOffers('USD'))
  })

  it.each(TABLE)('in %s, the large is the best value, then the medium, then the small', (code) => {
    const [small, medium, large] = exampleOffers(code)
    const ranks = rankOffers([small, medium, large])

    expect(ranks.get(large.id)?.rank).toBe(1)
    expect(ranks.get(medium.id)?.rank).toBe(2)
    expect(ranks.get(small.id)?.rank).toBe(3)
  })

  it.each(TABLE)(
    'in %s, keeps the same shape of prices as the other currencies',
    (_code, prices) => {
      const [small, medium, large] = prices

      expect(small).toBeGreaterThan(0)
      expect(small / medium).toBeGreaterThan(0.6)
      expect(small / medium).toBeLessThan(0.9)
      expect(large / medium).toBeGreaterThan(1.3)
      expect(large / medium).toBeLessThan(1.7)
    },
  )
})

describe('the table of example prices', () => {
  const detectable = [...new Set(Object.values(REGION_CURRENCY))]

  it('has a row for every currency the app can detect', () => {
    expect(detectable.filter((code) => !(code in EXAMPLE_PRICES))).toEqual([])
  })

  it('has only currencies the browser can format', () => {
    expect(Object.keys(EXAMPLE_PRICES).filter((code) => !isSupportedCurrency(code))).toEqual([])
  })
})

describe('areExampleOffers', () => {
  it('knows the examples of any currency', () => {
    expect(areExampleOffers(exampleOffers('USD'))).toBe(true)
    expect(areExampleOffers(exampleOffers('JPY'))).toBe(true)
  })

  it('knows that an example has been changed', () => {
    const offers = exampleOffers('USD')

    expect(areExampleOffers([{ ...offers[0], price: 10 }, offers[1], offers[2]])).toBe(false)
    expect(areExampleOffers([{ ...offers[0], name: 'Mine' }, offers[1], offers[2]])).toBe(false)
    expect(areExampleOffers(offers.slice(0, 2))).toBe(false)
  })

  it('does not count an empty list as the examples', () => {
    expect(areExampleOffers([])).toBe(false)
  })
})

// The link preview image is drawn outside the repo from the PHP examples, and its alt text repeats
// the figures. The alt text is the part a test can see, so it must change with the examples.
describe('the link preview', () => {
  it('describes the prices and the prices per inch of the PHP example offers', () => {
    const alt = /property="og:image:alt"\s+content="([^"]*)"/.exec(page)?.[1] ?? ''

    for (const offer of exampleOffers('PHP')) {
      expect(alt).toContain(`PHP ${offer.price}`)
      expect(alt).toContain(`PHP ${pricePerSquareUnit(offer, 'in')?.toFixed(4)}`)
    }
  })
})
