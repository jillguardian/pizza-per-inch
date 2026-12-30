import { useEffect, useState } from 'react'
import { detectCurrency, deviceTimeZone, isSupportedCurrency } from '../lib/currencies'
import { areExampleOffers, exampleOffers } from '../lib/examples'
import type { Offer } from '../lib/offer'
import type { SizeUnit } from '../lib/pizza'
import type { SavedComparison } from '../lib/saved'
import { loadSaved, saveComparison } from '../lib/savedStorage'
import { useOffers, type UseOffers } from './useOffers'

// Examples that were never touched are priced for a currency that was never picked, so they move
// with it. Offers the visitor edited keep their numbers, because the visitor typed them.
function startingOffers(saved: SavedComparison | null, currency: string): Offer[] {
  if (saved === null) return exampleOffers(currency)
  const untouched = !saved.currencyChosen && areExampleOffers(saved.offers)
  return untouched ? exampleOffers(currency) : saved.offers
}

interface UseComparison extends Omit<UseOffers, 'replaceOffers'> {
  comparison: SavedComparison
  currency: string
  priceUnit: SizeUnit
  bundlesChosen: boolean
  pickCurrency: (code: string) => void
  setPriceUnit: (unit: SizeUnit) => void
  setBundlesChosen: (chosen: boolean) => void
  replaceComparison: (shared: SavedComparison) => void
}

// The comparison the visitor is building: the offers and the settings that go with them. It starts
// from what was saved, and saves again on every change.
export function useComparison(): UseComparison {
  const [saved] = useState(() => loadSaved(isSupportedCurrency))
  // What a first visit starts with: the currency of where the device is, and examples to suit it.
  const [firstCurrency] = useState(() => detectCurrency(undefined, deviceTimeZone()) ?? 'USD')
  // A currency that was never picked follows the device, so a wrong guess cannot stick.
  const [startCurrency] = useState(() => (saved?.currencyChosen ? saved.currency : firstCurrency))
  const { replaceOffers, ...offerActions } = useOffers(startingOffers(saved, startCurrency))
  const [currencyChosen, setCurrencyChosen] = useState(saved?.currencyChosen ?? false)
  const [currency, setCurrency] = useState(startCurrency)
  const [priceUnit, setPriceUnit] = useState<SizeUnit>(saved?.priceUnit ?? 'in')
  const [bundlesChosen, setBundlesChosen] = useState(saved?.bundlesChosen ?? false)
  const { offers } = offerActions

  useEffect(() => {
    saveComparison({ offers, currency, currencyChosen, priceUnit, bundlesChosen })
  }, [offers, currency, currencyChosen, priceUnit, bundlesChosen])

  function pickCurrency(code: string): void {
    setCurrency(code)
    setCurrencyChosen(true)
  }

  function replaceComparison(shared: SavedComparison): void {
    replaceOffers(shared.offers)
    pickCurrency(shared.currency)
    setPriceUnit(shared.priceUnit)
    setBundlesChosen(shared.bundlesChosen)
  }

  const comparison: SavedComparison = { offers, currency, currencyChosen, priceUnit, bundlesChosen }

  return {
    ...offerActions,
    comparison,
    currency,
    priceUnit,
    bundlesChosen,
    pickCurrency,
    setPriceUnit,
    setBundlesChosen,
    replaceComparison,
  }
}
