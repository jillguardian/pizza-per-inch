import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { exampleOffers } from '../lib/examples'
import type { SavedComparison } from '../lib/saved'
import { readShared, sharedCode } from '../lib/shareLink'
import { useShareLink } from './useShareLink'

const comparison: SavedComparison = {
  offers: exampleOffers('USD'),
  currency: 'USD',
  currencyChosen: true,
  priceUnit: 'in',
  bundlesChosen: false,
}

async function opened(link: string | null): Promise<SavedComparison | null> {
  const code = link === null ? null : sharedCode(new URL(link).hash)
  return code === null ? null : readShared(code, () => true)
}

describe('useShareLink', () => {
  it('has the link ready for the comparison', async () => {
    const { result } = renderHook(() => useShareLink(comparison))
    await waitFor(() => expect(result.current).not.toBeNull())
    expect(await opened(result.current)).toEqual(comparison)
  })

  // A click right after a change must not share what was there before.
  it('never gives the link of an earlier comparison', async () => {
    const { result, rerender } = renderHook((current) => useShareLink(current), {
      initialProps: comparison,
    })
    await waitFor(() => expect(result.current).not.toBeNull())

    const changed = { ...comparison, currency: 'EUR' }
    rerender(changed)
    expect(result.current).toBeNull()

    await waitFor(() => expect(result.current).not.toBeNull())
    expect(await opened(result.current)).toEqual(changed)
  })
})
