export interface Currency {
  code: string
  name: string
}

export interface CurrencyGroups {
  common: Currency[]
  other: Currency[]
}

const COMMON_CODES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD']

const EURO_REGIONS = [
  'AT',
  'BE',
  'BG',
  'CY',
  'DE',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'PT',
  'SI',
  'SK',
]

// Browsers expose no region-to-currency API, so this is a hand-written list of the regions people
// use the page from. A region that is not here falls back to USD.
export const REGION_CURRENCY: Readonly<Record<string, string>> = {
  ...Object.fromEntries(EURO_REGIONS.map((region) => [region, 'EUR'])),
  US: 'USD',
  GB: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  NZ: 'NZD',
  JP: 'JPY',
  CH: 'CHF',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  PL: 'PLN',
  CZ: 'CZK',
  HU: 'HUF',
  MX: 'MXN',
  BR: 'BRL',
  IN: 'INR',
  CN: 'CNY',
  KR: 'KRW',
  ZA: 'ZAR',
  SG: 'SGD',
  PH: 'PHP',
  TR: 'TRY',
  AE: 'AED',
  IS: 'ISK',
  RO: 'RON',
  UA: 'UAH',
  RS: 'RSD',
  RU: 'RUB',
  IL: 'ILS',
  SA: 'SAR',
  QA: 'QAR',
  KW: 'KWD',
  EG: 'EGP',
  NG: 'NGN',
  KE: 'KES',
  GH: 'GHS',
  MA: 'MAD',
  ID: 'IDR',
  MY: 'MYR',
  TH: 'THB',
  VN: 'VND',
  HK: 'HKD',
  TW: 'TWD',
  PK: 'PKR',
  BD: 'BDT',
  LK: 'LKR',
  AR: 'ARS',
  CL: 'CLP',
  CO: 'COP',
  PE: 'PEN',
}

// The time zones of a region. Browsers have this as a getTimeZones() method, and Chrome and Edge 99
// to 129 as a timeZones property. A browser with neither gives none.
function timeZonesOf(region: string): string[] {
  const locale: unknown = new Intl.Locale(`und-${region}`)
  const { getTimeZones, timeZones } = locale as {
    getTimeZones?: unknown
    timeZones?: unknown
  }
  if (typeof getTimeZones === 'function') return getTimeZones.call(locale) as string[]
  return Array.isArray(timeZones) ? (timeZones as string[]) : []
}

// Where the device is says more about what a pizza costs than the browser's language does: an
// English browser reports en-US wherever it is. The tests check that no time zone belongs to two
// regions with different currencies, so the first region that has the zone is the right one.
function currencyForTimeZone(timeZone: string): string | null {
  const region = Object.keys(REGION_CURRENCY).find((code) => timeZonesOf(code).includes(timeZone))
  return region ? REGION_CURRENCY[region] : null
}

function currencyForLanguage(locale: string): string | null {
  const region = new Intl.Locale(locale).maximize().region
  return (region && REGION_CURRENCY[region]) || null
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

// The time zone is looked at first, then the language. Without a time zone, only the language is.
export function detectCurrency(
  locale: string = navigator.language,
  timeZone?: string,
): string | null {
  return (timeZone && currencyForTimeZone(timeZone)) || currencyForLanguage(locale)
}

export function listCurrencies(locale?: string, timeZone?: string): CurrencyGroups {
  const names = new Intl.DisplayNames(locale, { type: 'currency' })
  const all = Intl.supportedValuesOf('currency').map((code) => ({
    code,
    name: names.of(code) ?? code,
  }))

  const localeCurrency = detectCurrency(locale, timeZone)
  const pinnedCodes = new Set([localeCurrency, ...COMMON_CODES])
  return {
    common: all
      .filter(({ code }) => pinnedCodes.has(code))
      .sort((a, b) => pinOrder(a.code, localeCurrency) - pinOrder(b.code, localeCurrency)),
    other: all.filter(({ code }) => !pinnedCodes.has(code)),
  }
}

function pinOrder(code: string, localeCurrency: string | null): number {
  if (code === localeCurrency) return -1
  return COMMON_CODES.indexOf(code)
}

export function isSupportedCurrency(code: string): boolean {
  return Intl.supportedValuesOf('currency').includes(code)
}
