import type { Offer } from './offer'
import { createPizza } from './pizza'

// The offers a first visit starts with, so the page shows how it works. The prices suit the
// currency: 9 yen for a pizza would look absurd. All three rank colors show at once, because the
// large is the best value, the medium is second and the small is third.

type Prices = readonly [number, number, number]

// Small (10"), medium (12") and large (16").
const NAMES = ['Small', 'Medium', 'Large'] as const
const DIAMETERS = [10, 12, 16] as const

// Rough local price levels for a pizza, not exchange rates: they only have to look believable. A
// currency that is not here gets the US dollar prices.
export const EXAMPLE_PRICES: Readonly<Record<string, Prices>> = {
  USD: [9, 12, 18],
  EUR: [8, 11, 16],
  GBP: [8, 10, 15],
  CAD: [11, 15, 22],
  AUD: [12, 16, 24],
  NZD: [13, 17, 26],
  CHF: [14, 18, 27],
  SGD: [12, 16, 24],
  AED: [35, 45, 70],
  SEK: [110, 140, 210],
  NOK: [130, 170, 250],
  DKK: [75, 100, 150],
  PLN: [35, 45, 70],
  CZK: [190, 250, 380],
  HUF: [3500, 4500, 7000],
  TRY: [250, 350, 500],
  ZAR: [110, 150, 220],
  MXN: [150, 200, 300],
  BRL: [40, 50, 75],
  CNY: [45, 60, 90],
  INR: [350, 450, 700],
  PHP: [450, 600, 950],
  JPY: [1100, 1500, 2200],
  KRW: [11000, 15000, 23000],
  ISK: [2500, 3200, 4800],
  RON: [30, 40, 60],
  UAH: [180, 240, 360],
  RSD: [800, 1000, 1500],
  RUB: [450, 600, 900],
  ILS: [45, 60, 90],
  SAR: [30, 40, 60],
  QAR: [35, 45, 70],
  KWD: [3, 4, 6],
  EGP: [150, 200, 300],
  NGN: [6000, 8000, 12000],
  KES: [800, 1000, 1500],
  GHS: [90, 120, 180],
  MAD: [60, 80, 120],
  IDR: [70000, 90000, 140000],
  MYR: [25, 35, 50],
  THB: [250, 350, 500],
  VND: [120000, 160000, 240000],
  HKD: [80, 110, 160],
  TWD: [250, 350, 500],
  PKR: [1200, 1600, 2400],
  BDT: [500, 700, 1000],
  LKR: [1500, 2000, 3000],
  ARS: [9000, 12000, 18000],
  CLP: [6500, 8500, 13000],
  COP: [28000, 38000, 55000],
  PEN: [28, 38, 55],
}

export function exampleOffers(currency: string): Offer[] {
  const prices = EXAMPLE_PRICES[currency] ?? EXAMPLE_PRICES.USD
  return NAMES.map((name, index) => ({
    id: index + 1,
    name,
    notes: '',
    price: prices[index],
    pizzas: [createPizza(1, DIAMETERS[index])],
  }))
}

// Whether the offers are still the examples of some currency, which the visitor has not touched.
// The currency may have been switched since, so the prices of every currency count.
export function areExampleOffers(offers: Offer[]): boolean {
  const own = JSON.stringify(offers)
  return Object.keys(EXAMPLE_PRICES).some(
    (currency) => JSON.stringify(exampleOffers(currency)) === own,
  )
}
