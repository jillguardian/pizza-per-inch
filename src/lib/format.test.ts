import { describe, expect, it } from 'vitest'
import {
  numberSeparators,
  percentAboveBestFigure,
  pricePerAreaFigure,
  formatPercentAboveBest,
  formatPricePerArea,
  PERCENT_BUDGET,
  PRICE_FIGURE_BUDGET,
} from './format'

const price = (value: number, currency = 'USD'): string =>
  formatPricePerArea(value, currency, 'en-US')
const percent = (value: number): string => formatPercentAboveBest(value, 'en-US')

describe('formatPricePerArea', () => {
  it.each([
    [0.1146, 'USD', '$0.1146'],
    [12.7324, 'USD', '$12.7324'],
    [123.4567, 'USD', '$123.4567'],
    [14.0057, 'JPY', '¥14.0057'],
  ])('shows %s %s in full when it fits: %s', (value, currency, expected) => {
    expect(price(value, currency)).toBe(expected)
  })

  it.each([
    [1234.5678, 'USD', '$1.23K'],
    [12_732_395.4346, 'USD', '$12.7M'],
    [127_323_954_473.5, 'USD', '$127B'],
    [35.6461, 'CHF', 'CHF\u00a035.6'],
  ])('shortens %s %s, which would not fit, to %s', (value, currency, expected) => {
    expect(price(value, currency)).toBe(expected)
  })

  it('keeps the digits of a tiny value, where four decimals would lose them', () => {
    expect(price(0.000123)).toBe('$0.000123')
    expect(price(0.0123)).toBe('$0.0123')
  })

  it('uses scientific notation for a value too tiny for the budget', () => {
    expect(price(0.0000000127)).toBe('$1.3E-8')
  })

  // From the smallest to the largest price per area the input limits allow.
  it.each([1.27e-8, 1e-6, 0.0001, 0.5, 9.9999, 99.9, 1000, 99_999, 1e7, 1e11, 1.27e11])(
    'never goes past the budget (%s)',
    (value) => {
      for (const currency of ['USD', 'EUR', 'GBP', 'JPY', 'KRW', 'INR']) {
        expect([...price(value, currency)].length).toBeLessThanOrEqual(PRICE_FIGURE_BUDGET)
      }
    },
  )
})

describe('formatPercentAboveBest', () => {
  it.each([
    [28.4, '+28%'],
    [999.4, '+999%'],
    [9999, '+9,999%'],
    [0.2, '+1%'],
  ])('shows %s in full when it fits: %s', (value, expected) => {
    expect(percent(value)).toBe(expected)
  })

  it.each([
    [12_345, '+12.3K%'],
    [14_222_222_108, '+14.2B%'],
    [7.8e23, '+8E23%'],
  ])('shortens %s to %s', (value, expected) => {
    expect(percent(value)).toBe(expected)
  })

  // Up to the largest difference the input limits allow (about 1e21%).
  it.each([5, 99, 9999, 10_000, 99_999, 1e6, 1e9, 1e12, 1e15, 1e21])(
    'stays within the budget (%s)',
    (value) => {
      expect([...percent(value)].length).toBeLessThanOrEqual(PERCENT_BUDGET)
    },
  )
})

describe('numberSeparators', () => {
  it.each([
    ['en-US', ',', '.'],
    ['de-DE', '.', ','],
    ['fr-FR', '\u202f', ','],
    // These write a four-digit number without a thousands separator, so it is read from millions.
    ['es-ES', '.', ','],
    ['pl-PL', '\u00a0', ','],
    ['pt-PT', '\u00a0', ','],
  ])('uses the separators of %s', (locale, thousand, decimal) => {
    expect(numberSeparators(locale)).toEqual({ thousand, decimal })
  })

  it.each([
    'en-US',
    'de-DE',
    'fr-FR',
    'es-ES',
    'pl-PL',
    'pt-PT',
    'it-IT',
    'nl-NL',
    'ja-JP',
    'hi-IN',
    'ar-EG',
    'de-CH',
  ])(
    'never gives the same thousands and decimal separator, which would crash the fields (%s)',
    (locale) => {
      const { thousand, decimal } = numberSeparators(locale)
      expect(thousand).not.toBe(decimal)
    },
  )
})

describe('the full figure behind a shortened one', () => {
  it('is the same as the shown one when nothing was shortened', () => {
    expect(pricePerAreaFigure(0.1146, 'USD', 'en-US')).toEqual({
      shown: '$0.1146',
      full: '$0.1146',
    })
    expect(percentAboveBestFigure(28.4, 'en-US')).toEqual({ shown: '+28%', full: '+28%' })
  })

  it.each([
    [12_732_395.4346, { shown: '$12.7M', full: '$12,732,395.4346' }],
    [0.0000000127, { shown: '$1.3E-8', full: '$0.0000000127' }],
  ])('gives the full price per area behind %s', (value, figure) => {
    expect(pricePerAreaFigure(value, 'USD', 'en-US')).toEqual(figure)
  })

  it('gives the full difference behind a shortened one', () => {
    expect(percentAboveBestFigure(14_222_222_108, 'en-US')).toEqual({
      shown: '+14.2B%',
      full: '+14,222,222,108%',
    })
  })
})
