import { describe, expect, it } from 'vitest'
import { detectCurrency, isSupportedCurrency, listCurrencies, REGION_CURRENCY } from './currencies'

// Runs a check as if the browser had no getTimeZones method. With \`withOlderProperty\`, it has the
// older \`timeZones\` property instead, as Chrome and Edge 99 to 129 do.
function withoutGetTimeZones(withOlderProperty: boolean, check: () => void): void {
  const prototype = Intl.Locale.prototype
  const method = Object.getOwnPropertyDescriptor(prototype, 'getTimeZones')
  const zones = method?.value as (this: Intl.Locale) => string[]
  Object.defineProperty(prototype, 'getTimeZones', { value: undefined, configurable: true })
  if (withOlderProperty) {
    Object.defineProperty(prototype, 'timeZones', {
      get(this: Intl.Locale) {
        return zones.call(this)
      },
      configurable: true,
    })
  }
  try {
    check()
  } finally {
    if (method) Object.defineProperty(prototype, 'getTimeZones', method)
    Reflect.deleteProperty(prototype, 'timeZones')
  }
}

describe('detectCurrency', () => {
  it('maps a locale region to its currency', () => {
    expect(detectCurrency('en-GB')).toBe('GBP')
    expect(detectCurrency('de-DE')).toBe('EUR')
  })

  it('returns null for regions it does not know', () => {
    expect(detectCurrency('en-BT')).toBeNull()
  })

  it('knows the regions that were added, such as those of South East Asia', () => {
    expect(detectCurrency('en-ID')).toBe('IDR')
    expect(detectCurrency('th-TH')).toBe('THB')
    expect(detectCurrency('vi-VN')).toBe('VND')
    expect(detectCurrency('en-KE')).toBe('KES')
    expect(detectCurrency('es-AR')).toBe('ARS')
  })

  describe('with a time zone', () => {
    it('trusts the time zone over the language: an English browser in Manila gets PHP', () => {
      expect(detectCurrency('en-US', 'Asia/Manila')).toBe('PHP')
      expect(detectCurrency('en', 'Asia/Manila')).toBe('PHP')
    })

    it('still gives the US dollar to an English browser in a US time zone', () => {
      expect(detectCurrency('en-US', 'America/New_York')).toBe('USD')
      expect(detectCurrency('en-US', 'America/Los_Angeles')).toBe('USD')
    })

    it('keeps the language when the time zone belongs to no known region', () => {
      expect(detectCurrency('en-GB', 'UTC')).toBe('GBP')
      expect(detectCurrency('en-GB', 'Asia/Thimphu')).toBe('GBP')
      expect(detectCurrency('en-GB', 'not/a-zone')).toBe('GBP')
    })

    it('keeps the language when the browser cannot list the zones of a region', () => {
      withoutGetTimeZones(false, () => expect(detectCurrency('en-US', 'Asia/Manila')).toBe('USD'))
    })

    it('reads the zones from the older property in a browser that has no getTimeZones method', () => {
      withoutGetTimeZones(true, () => expect(detectCurrency('en-US', 'Asia/Manila')).toBe('PHP'))
    })

    it('uses only the language when it is given no time zone', () => {
      expect(detectCurrency('en-US')).toBe('USD')
    })
  })
})

describe('the region map', () => {
  const zonesOf = (region: string): string[] =>
    (new Intl.Locale(`und-${region}`) as unknown as { getTimeZones(): string[] }).getTimeZones()

  it('holds only currencies the browser can format', () => {
    for (const [region, currency] of Object.entries(REGION_CURRENCY)) {
      expect(isSupportedCurrency(currency), `${region} ${currency}`).toBe(true)
    }
  })

  it('has no time zone shared by two regions with different currencies', () => {
    const owners = new Map<string, Set<string>>()
    for (const [region, currency] of Object.entries(REGION_CURRENCY)) {
      for (const zone of zonesOf(region))
        owners.set(zone, (owners.get(zone) ?? new Set()).add(currency))
    }
    const shared = [...owners].filter(([, currencies]) => currencies.size > 1).map(([zone]) => zone)

    expect(shared).toEqual([])
  })

  it("finds the currency of every region from that region's own time zones", () => {
    for (const [region, currency] of Object.entries(REGION_CURRENCY)) {
      const zones = zonesOf(region)
      expect(zones.length, region).toBeGreaterThan(0)
      for (const zone of zones)
        expect(detectCurrency('en-BT', zone), `${region} ${zone}`).toBe(currency)
    }
  })
})

describe('listCurrencies', () => {
  it('pins the locale currency first, then the common ones', () => {
    const { common } = listCurrencies('ja-JP')
    expect(common.map(({ code }) => code)).toEqual(['JPY', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'])
  })

  it('does not duplicate a locale currency that is already common', () => {
    const { common, other } = listCurrencies('en-US')
    expect(common.map(({ code }) => code)).toEqual(['USD', 'EUR', 'GBP', 'CAD', 'AUD'])
    expect(other.some(({ code }) => code === 'USD')).toBe(false)
  })

  it('pins the currency of the time zone first, even for an English browser', () => {
    const { common } = listCurrencies('en-US', 'Asia/Manila')
    expect(common.map(({ code }) => code)).toEqual(['PHP', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'])
  })

  it('gives readable names', () => {
    expect(listCurrencies('en-US').common[0]).toEqual({ code: 'USD', name: 'US Dollar' })
  })
})

describe('isSupportedCurrency', () => {
  it('knows the currencies the browser can format', () => {
    expect(isSupportedCurrency('USD')).toBe(true)
    expect(isSupportedCurrency('EUR')).toBe(true)
  })

  it('does not know made-up or lowercase codes', () => {
    expect(isSupportedCurrency('XXZ')).toBe(false)
    expect(isSupportedCurrency('usd')).toBe(false)
    expect(isSupportedCurrency('')).toBe(false)
  })
})
