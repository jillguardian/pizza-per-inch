import { Container, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import './App.css'
import { ColorSchemeToggle } from './components/ColorSchemeToggle'
import { ADD_OFFER_ID, offerNameId } from './components/focusIds'
import { LiveRegion } from './components/LiveRegion'
import { OfferCard } from './components/OfferCard'
import { PizzaSliceIcon } from './components/PizzaSliceIcon'
import { ProjectLinks } from './components/ProjectLinks'
import { SharedLinkDialog, type SharedLinkQuestion } from './components/SharedLinkDialog'
import { TipButtons } from './components/TipButtons'
import { Toolbar } from './components/Toolbar'
import { useAnnouncer } from './hooks/useAnnouncer'
import { useBestValueAnnouncement } from './hooks/useBestValueAnnouncement'
import { useOffers } from './hooks/useOffers'
import { useShareLink } from './hooks/useShareLink'
import { useSharedLink } from './hooks/useSharedLink'
import {
  NOTHING_TO_SORT,
  OFFERS_CLEARED,
  offerAdded,
  offerRemoved,
  pizzaAdded,
  pizzaRemoved,
  sharedOpened,
  sortedByValue,
} from './lib/announcements'
import { detectCurrency, deviceTimeZone, isSupportedCurrency } from './lib/currencies'
import { areExampleOffers, exampleOffers } from './lib/examples'
import { isBundle, rankOffers, sortByRank, type Offer } from './lib/offer'
import { outline, type SizeUnit } from './lib/pizza'
import { serializeSaved, type SavedComparison } from './lib/saved'
import { loadSaved, saveComparison } from './lib/savedStorage'

// Opening a link counts as picking its currency, so whether it was picked says nothing about
// whether two comparisons are the same.
function sameComparison(a: SavedComparison, b: SavedComparison): boolean {
  const picked = (saved: SavedComparison): string =>
    serializeSaved({ ...saved, currencyChosen: true })
  return picked(a) === picked(b)
}

function hasNothingToLose(own: SavedComparison, shared: SavedComparison): boolean {
  return own.offers.length === 0 || areExampleOffers(own.offers) || sameComparison(own, shared)
}

// Examples that were never touched are priced for a currency that was never picked, so they move
// with it. Offers the visitor edited keep their numbers, because the visitor typed them.
function startingOffers(saved: SavedComparison | null, currency: string): Offer[] {
  if (saved === null) return exampleOffers(currency)
  const untouched = !saved.currencyChosen && areExampleOffers(saved.offers)
  return untouched ? exampleOffers(currency) : saved.offers
}

export default function App(): ReactElement {
  const [saved] = useState(() => loadSaved(isSupportedCurrency))
  // What a first visit starts with: the currency of where the device is, and examples to suit it.
  const [firstCurrency] = useState(() => detectCurrency(undefined, deviceTimeZone()) ?? 'USD')
  // A currency that was never picked follows the device, so a wrong guess cannot stick.
  const [startCurrency] = useState(() => (saved?.currencyChosen ? saved.currency : firstCurrency))
  const {
    offers,
    addOffer,
    updateOffer,
    updatePizza,
    addPizza,
    removePizza,
    removeOffer,
    sortOffers,
    clearOffers,
    replaceOffers,
  } = useOffers(startingOffers(saved, startCurrency))
  const [currencyChosen, setCurrencyChosen] = useState(saved?.currencyChosen ?? false)
  const [currency, setCurrency] = useState(startCurrency)
  const [priceUnit, setPriceUnit] = useState<SizeUnit>(saved?.priceUnit ?? 'in')
  // Not saved or shared: the cards start in full on every visit.
  const [compact, setCompact] = useState(false)
  const [bundlesChosen, setBundlesChosen] = useState(saved?.bundlesChosen ?? false)

  useEffect(() => {
    saveComparison({ offers, currency, currencyChosen, priceUnit, bundlesChosen })
  }, [offers, currency, currencyChosen, priceUnit, bundlesChosen])

  const ranks = rankOffers(offers)
  const { message, announce } = useAnnouncer()
  useBestValueAnnouncement(offers, ranks, announce)
  const focusAfterRemove = useRef<string | null>(null)

  // A removed card takes the focused button with it, so focus moves to the card that takes its
  // place, or the one before it, or the add button when none is left.
  function handleRemoveOffer(id: number): void {
    const index = offers.findIndex((offer) => offer.id === id)
    const neighbour = offers[index + 1] ?? offers[index - 1]
    focusAfterRemove.current = neighbour ? offerNameId(neighbour.id) : ADD_OFFER_ID
    announce(offerRemoved(offers[index].name, offers.length - 1))
    removeOffer(id)
  }

  function handleAddOffer(): void {
    addOffer()
    announce(offerAdded(offers.length + 1))
  }

  function handleSortOffers(): void {
    announce(
      ranks.size === 0
        ? NOTHING_TO_SORT
        : sortedByValue(sortByRank(offers).map((offer) => offer.name)),
    )
    sortOffers()
  }

  function handleClear(): void {
    clearOffers()
    announce(OFFERS_CLEARED)
  }

  const comparison: SavedComparison = {
    offers,
    currency,
    currencyChosen,
    priceUnit,
    bundlesChosen,
  }
  const link = useShareLink(comparison)
  const [sharedQuestion, setSharedQuestion] = useState<SharedLinkQuestion | null>(null)

  function pickCurrency(code: string): void {
    setCurrency(code)
    setCurrencyChosen(true)
  }

  function openShared(shared: SavedComparison): void {
    replaceOffers(shared.offers)
    pickCurrency(shared.currency)
    setPriceUnit(shared.priceUnit)
    setBundlesChosen(shared.bundlesChosen)
    setSharedQuestion(null)
    announce(sharedOpened(shared.offers.length))
  }

  // Asks before replacing offers the visitor entered. The examples of a first visit, no offers,
  // or the very same comparison have nothing to lose.
  useSharedLink(isSupportedCurrency, (shared) => {
    if (shared === null) {
      setSharedQuestion({ kind: 'broken' })
    } else if (hasNothingToLose(comparison, shared)) {
      openShared(shared)
    } else {
      setSharedQuestion({ kind: 'replace', shared, ownCount: offers.length })
    }
  })

  function handleAddPizza(offer: Offer): void {
    addPizza(offer.id)
    announce(pizzaAdded(offer.name, offer.pizzas.length + 1))
  }

  function handleRemovePizza(offer: Offer, pizzaId: number): void {
    removePizza(offer.id, pizzaId)
    announce(pizzaRemoved(offer.name, offer.pizzas.length - 1))
  }

  useEffect(() => {
    if (focusAfterRemove.current === null) return
    document.getElementById(focusAfterRemove.current)?.focus()
    focusAfterRemove.current = null
  }, [offers])

  const bundlesLocked = offers.some(isBundle)
  const showBundles = bundlesChosen || bundlesLocked
  const maxSizeInches = Math.max(
    ...offers.flatMap((offer) =>
      offer.pizzas.map((pizza) => {
        const { width, length } = outline(pizza, 'in')
        return Math.max(width, length)
      }),
    ),
  )
  return (
    <Container component="main" size="lg" pt="md" className="page">
      <LiveRegion message={message} />
      <div className="header-band" aria-hidden="true" />
      <div className="page-actions">
        <div className="page-actions-group">
          <ColorSchemeToggle />
          <ProjectLinks />
        </div>
      </div>
      <Title order={1} mb="xs">
        <PizzaSliceIcon />
        Pizza per Inch
      </Title>
      <Text size="lg" c="dimmed" mb="md" className="subtitle">
        <span>Compare pizza prices and sizes to find the best deal.</span>{' '}
        <span>Each card is one offer: a single pizza or a bundle, with one price.</span>
      </Text>

      <div className="workspace">
        <Toolbar
          currency={currency}
          priceUnit={priceUnit}
          onCurrencyChange={pickCurrency}
          onPriceUnitChange={setPriceUnit}
          showBundles={showBundles}
          bundlesLocked={bundlesLocked}
          onAddOffer={handleAddOffer}
          onSortOffers={handleSortOffers}
          offerCount={offers.length}
          onClear={handleClear}
          shareLink={link}
          announce={announce}
          onBundlesChange={setBundlesChosen}
          compact={compact}
          onCompactChange={setCompact}
        />

        <div className="offers">
          {offers.length === 0 && (
            <Text c="dimmed" ta="center" py="xl" className="offers-empty">
              No offers yet. Add an offer to compare prices.
            </Text>
          )}
          {offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              currency={currency}
              priceUnit={priceUnit}
              rank={ranks.get(offer.id) ?? null}
              maxSizeInches={maxSizeInches}
              showBundles={showBundles}
              compact={compact}
              onChange={(changes) => updateOffer(offer.id, changes)}
              onPizzaChange={(pizzaId, changes) => updatePizza(offer.id, pizzaId, changes)}
              onAddPizza={() => handleAddPizza(offer)}
              onRemovePizza={(pizzaId) => handleRemovePizza(offer, pizzaId)}
              onRemove={() => handleRemoveOffer(offer.id)}
            />
          ))}
        </div>
      </div>
      <SharedLinkDialog
        question={sharedQuestion}
        onReplace={openShared}
        onClose={() => setSharedQuestion(null)}
      />
      <TipButtons />
    </Container>
  )
}
