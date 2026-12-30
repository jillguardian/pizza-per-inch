import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { exampleOffers } from '../lib/examples'
import { loadSaved } from '../lib/savedStorage'
import { useComparison } from './useComparison'

const anyCurrency = (): boolean => true

describe('useComparison', () => {
  it('starts a first visit with the example offers, and no currency picked', () => {
    const { result } = renderHook(() => useComparison())

    expect(result.current.offers).toEqual(exampleOffers(result.current.currency))
    expect(result.current.comparison.currencyChosen).toBe(false)
  })

  it('counts a currency as picked once the visitor picks it', () => {
    const { result } = renderHook(() => useComparison())

    act(() => result.current.pickCurrency('EUR'))

    expect(result.current.currency).toBe('EUR')
    expect(result.current.comparison.currencyChosen).toBe(true)
  })

  it('remembers every change, and starts from it on the next visit', () => {
    const first = renderHook(() => useComparison())
    act(() => first.result.current.pickCurrency('EUR'))
    act(() => first.result.current.setPriceUnit('cm'))
    act(() => first.result.current.setBundlesChosen(true))
    act(() => first.result.current.removeOffer(first.result.current.offers[0].id))
    first.unmount()

    const second = renderHook(() => useComparison())

    expect(second.result.current.comparison).toEqual(first.result.current.comparison)
    expect(loadSaved(anyCurrency)?.priceUnit).toBe('cm')
  })

  it('only replaces the offers together with the settings', () => {
    const { result } = renderHook(() => useComparison())

    expect(result.current).not.toHaveProperty('replaceOffers')
  })

  it('replaces the offers and the settings with a shared comparison, and counts its currency as picked', () => {
    const { result } = renderHook(() => useComparison())
    const shared = {
      offers: exampleOffers('JPY').slice(0, 2),
      currency: 'JPY',
      currencyChosen: false,
      priceUnit: 'cm' as const,
      bundlesChosen: true,
    }

    act(() => result.current.replaceComparison(shared))

    expect(result.current.comparison).toEqual({ ...shared, currencyChosen: true })
  })
})
