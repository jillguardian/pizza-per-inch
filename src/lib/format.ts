// The result line under the price holds the price per area and the difference from the best offer
// side by side. A figure longer than these budgets would wrap it onto a second line and move the
// card, so it is shortened instead. The budgets were measured in Chrome on a 320px phone, the
// narrowest screen supported: a 9-character price figure fits beside "+9,999% vs best". Wider
// screens have more room, so a figure that fits here fits everywhere.
export const PRICE_FIGURE_BUDGET = 9
export const PERCENT_BUDGET = 7

// Counts characters as a reader sees them, so a symbol such as "₩" counts once.
const lengthOf = (text: string): number => [...text].length

// What a card shows, and the figure it stands for. They are the same unless the shown one was
// shortened to fit, and then the full one is offered as a tooltip and to screen readers.
export interface Figure {
  shown: string
  full: string
}

// The first candidate that fits the budget, or the last one, which is the shortest. The first
// candidate is the figure in full.
function firstThatFits(candidates: string[], budget: number): Figure {
  const shown =
    candidates.find((text) => lengthOf(text) <= budget) ?? candidates[candidates.length - 1]
  return { shown, full: candidates[0] }
}

// "$0.1146" as before. A figure that would not fit is shortened to three significant digits, with
// a word for large numbers ("$12.7M"). Below 0.01 four decimals would lose digits ("$0.0001" for
// 0.000123), so a tiny value keeps its significant digits. Scientific notation is the last resort,
// for differences the input limits still allow, such as a 1¢ pizza against a huge one.
export function pricePerAreaFigure(value: number, currency: string, locale?: string): Figure {
  const format = (options: Intl.NumberFormatOptions): string =>
    new Intl.NumberFormat(locale, { style: 'currency', currency, ...options }).format(value)
  const candidates = [
    format({ notation: value >= 1 ? 'compact' : 'standard', maximumSignificantDigits: 3 }),
    format({ notation: 'scientific', maximumSignificantDigits: 2 }),
  ]
  // In full: four decimals, or a tiny value's significant digits.
  candidates.unshift(
    value >= 0.01 ? format({ minimumFractionDigits: 4 }) : format({ maximumSignificantDigits: 3 }),
  )
  return firstThatFits(candidates, PRICE_FIGURE_BUDGET)
}

export function formatPricePerArea(value: number, currency: string, locale?: string): string {
  return pricePerAreaFigure(value, currency, locale).shown
}

// "+28%" as before, and at least "+1%", because an offer that is not the best is never 0% worse.
// A difference that would not fit is shortened the same way ("+14.2B%").
export function percentAboveBestFigure(percent: number, locale?: string): Figure {
  const rounded = Math.max(1, Math.round(percent))
  const format = (options: Intl.NumberFormatOptions): string =>
    `+${new Intl.NumberFormat(locale, options).format(rounded)}%`
  return firstThatFits(
    [
      format({}),
      format({ notation: 'compact', maximumSignificantDigits: 3 }),
      format({ notation: 'scientific', maximumSignificantDigits: 2 }),
      format({ notation: 'scientific', maximumSignificantDigits: 1 }),
    ],
    PERCENT_BUDGET,
  )
}

export function formatPercentAboveBest(percent: number, locale?: string): string {
  return percentAboveBestFigure(percent, locale).shown
}

// The visitor's own separators ("1,234,567.5" or "1.234.567,5"), so a number typed in a field is
// grouped the same way as the prices the cards show. They are read from a number with millions:
// Spanish, Polish and Portuguese write a four-digit number without a thousands separator. When a
// language has none, or it would equal the decimal separator, the field does not group at all,
// because the two must differ.
export function numberSeparators(locale?: string): { thousand?: string; decimal: string } {
  const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5)
  const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.'
  const group = parts.find((part) => part.type === 'group')?.value
  return { thousand: group !== undefined && group !== decimal ? group : undefined, decimal }
}
