import type { Offer } from './offer'
import type { Pizza } from './pizza'

// The sizes that count for a pizza's shape: the other ones are kept but not used.
function sizesOf(pizza: Pizza): number[] {
  return pizza.shape === 'round' ? [pizza.diameter] : [pizza.width, pizza.length]
}

const isPositive = (value: number): boolean => value > 0

const list = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })

// What an offer still needs before it can be compared, as a sentence for the card, or null when
// it has everything. The inputs cannot be negative, but saved data could be, so anything at or
// below 0 counts as missing. An offer with several pizzas names the pizza, because only one of
// them is on screen at a time.
export function missingToCompare(offer: Offer): string | null {
  const several = offer.pizzas.length > 1
  const forPizza = (index: number): string => (several ? ` for pizza ${index + 1}` : '')
  const missing: string[] = []
  if (!isPositive(offer.price)) missing.push('a price')
  offer.pizzas.forEach((pizza, index) => {
    if (!sizesOf(pizza).every(isPositive)) missing.push(`a size${forPizza(index)}`)
    if (!isPositive(pizza.quantity)) missing.push(`a quantity${forPizza(index)}`)
  })
  return missing.length === 0 ? null : `Add ${list.format(missing)} to compare`
}
