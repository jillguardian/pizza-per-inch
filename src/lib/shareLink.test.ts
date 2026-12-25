import { describe, expect, it } from 'vitest'
import { createOffer } from './offer'
import { createPizza } from './pizza'
import type { SavedComparison } from './saved'
import { readShared, sharedCode, shareLink } from './shareLink'

const PAGE = 'https://example.test/pizza-per-inch/'
const isCurrency = (code: string): boolean => ['USD', 'EUR'].includes(code)

const comparison: SavedComparison = {
  offers: [
    createOffer(1),
    createOffer(2),
    {
      id: 3,
      name: 'Duo deal 🍕',
      notes: 'Tuesdays only',
      price: 22,
      pizzas: [
        { ...createPizza(1, 10), quantity: 2 },
        { ...createPizza(2), shape: 'rectangular', unit: 'cm' },
      ],
    },
  ],
  currency: 'EUR',
  currencyChosen: true,
  priceUnit: 'cm',
  bundlesChosen: true,
}

async function codeOf(saved: SavedComparison): Promise<string> {
  const code = sharedCode(new URL(await shareLink(saved, PAGE)).hash)
  if (code === null) throw new Error('Expected a code in the link')
  return code
}

describe('shareLink', () => {
  it('opens the same comparison it was made from', async () => {
    expect(await readShared(await codeOf(comparison), isCurrency)).toEqual(comparison)
  })

  it('points at the same page, with the comparison after "#"', async () => {
    const link = new URL(await shareLink(comparison, `${PAGE}?ref=x#old`))
    expect(link.origin + link.pathname + link.search).toBe(`${PAGE}?ref=x`)
    expect(link.hash).toMatch(/^#share=[A-Za-z0-9_-]+$/)
  })

  it('keeps a typical comparison short enough to paste in a message', async () => {
    expect((await shareLink(comparison, PAGE)).length).toBeLessThan(500)
  })
})

describe('sharedCode', () => {
  it('finds no comparison in other links', () => {
    expect(sharedCode('')).toBeNull()
    expect(sharedCode('#top')).toBeNull()
  })
})

describe('readShared', () => {
  it('rejects a link that was cut short', async () => {
    const code = await codeOf(comparison)
    expect(await readShared(code.slice(0, -10), isCurrency)).toBeNull()
  })

  it('rejects a link with a changed character', async () => {
    const code = await codeOf(comparison)
    const middle = Math.floor(code.length / 2)
    const changed =
      code.slice(0, middle) + (code[middle] === 'A' ? 'B' : 'A') + code.slice(middle + 1)
    expect(await readShared(changed, isCurrency)).toBeNull()
  })

  it('rejects characters a link code never has', async () => {
    expect(await readShared('abc+/=', isCurrency)).toBeNull()
    expect(await readShared('<script>', isCurrency)).toBeNull()
  })

  it('rejects a comparison whose data does not check out', async () => {
    expect(
      await readShared(await codeOf({ ...comparison, currency: 'XYZ' }), isCurrency),
    ).toBeNull()
  })

  it('rejects a link that would unpack into far more than a comparison', async () => {
    const huge = {
      ...comparison,
      offers: [{ ...createOffer(1), notes: 'a'.repeat(300_000) }],
    }
    expect(await readShared(await codeOf(huge), isCurrency)).toBeNull()
  })
})
