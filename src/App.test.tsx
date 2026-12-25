import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { createPizza } from './lib/pizza'
import { serializeSaved, type SavedComparison } from './lib/saved'
import { shareLink } from './lib/shareLink'
import { renderWithMantine } from './test/render'

describe('App', () => {
  it('explains that a card is one offer, a single pizza or a bundle', () => {
    renderWithMantine(<App />)
    expect(
      screen.getByText('Each card is one offer: a single pizza or a bundle, with one price.'),
    ).toBeTruthy()
  })

  it('names the page in its heading, with a slice icon that screen readers skip', () => {
    renderWithMantine(<App />)

    const heading = screen.getByRole('heading', { level: 1, name: 'Pizza per Inch' })

    expect(heading.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('starts with three offers to compare: a small, a medium and a large', () => {
    renderWithMantine(<App />)

    const names = screen.getAllByLabelText<HTMLInputElement>('Name').map((input) => input.value)

    expect(names).toEqual(['Small', 'Medium', 'Large'])
  })

  describe('on a first visit', () => {
    afterEach(() => vi.unstubAllEnvs())

    // The prices of the examples follow the currency, which follows where the device is.
    it.each([
      ['America/New_York', 'USD', ['9', '12', '18']],
      ['Europe/Berlin', 'EUR', ['8', '11', '16']],
      ['Asia/Tokyo', 'JPY', ['1100', '1500', '2200']],
      ['Asia/Manila', 'PHP', ['450', '600', '950']],
    ])('in %s, starts in %s with prices to suit it', (timeZone, code, prices) => {
      vi.stubEnv('TZ', timeZone)
      renderWithMantine(<App />)

      expect((screen.getByRole('combobox', { name: 'Currency' }) as HTMLSelectElement).value).toBe(
        code,
      )
      const shown = screen
        .getAllByLabelText<HTMLInputElement>(`Price (${code})`)
        .map((input) => input.value.replaceAll(',', ''))
      expect(shown).toEqual(prices)
    })
  })

  describe('the currency', () => {
    afterEach(() => vi.unstubAllEnvs())
    const currency = (): string =>
      (screen.getByRole('combobox', { name: 'Currency' }) as HTMLSelectElement).value

    it('follows the device on every visit until one is picked', () => {
      vi.stubEnv('TZ', 'Europe/Berlin')
      renderWithMantine(<App />).unmount()
      expect(JSON.parse(localStorage.getItem('pizza-per-inch:comparison') ?? '{}')).toMatchObject({
        currency: 'EUR',
        currencyChosen: false,
      })

      vi.stubEnv('TZ', 'Asia/Tokyo')
      renderWithMantine(<App />)

      expect(currency()).toBe('JPY')
    })

    it('prices the examples again for the new currency when they were never touched', () => {
      vi.stubEnv('TZ', 'Europe/Berlin')
      renderWithMantine(<App />).unmount()

      vi.stubEnv('TZ', 'Asia/Tokyo')
      renderWithMantine(<App />)

      const prices = screen
        .getAllByLabelText<HTMLInputElement>('Price (JPY)')
        .map((input) => input.value.replaceAll(',', ''))
      expect(prices).toEqual(['1100', '1500', '2200'])
    })

    it('keeps the prices of examples that were edited, when the currency follows the device', async () => {
      vi.stubEnv('TZ', 'Europe/Berlin')
      const first = renderWithMantine(<App />)
      const price = screen.getAllByLabelText('Price (EUR)')[0]
      await userEvent.clear(price)
      await userEvent.type(price, '13')
      first.unmount()

      vi.stubEnv('TZ', 'Asia/Tokyo')
      renderWithMantine(<App />)

      expect((screen.getAllByLabelText('Price (JPY)')[0] as HTMLInputElement).value).toBe('13')
    })

    it('keeps a picked currency on the next visit, wherever the device is', async () => {
      vi.stubEnv('TZ', 'Europe/Berlin')
      const first = renderWithMantine(<App />)
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'GBP')
      first.unmount()

      vi.stubEnv('TZ', 'Asia/Tokyo')
      renderWithMantine(<App />)

      expect(currency()).toBe('GBP')
    })

    it('keeps a picked currency after clearing', async () => {
      vi.stubEnv('TZ', 'Europe/Berlin')
      const first = renderWithMantine(<App />)
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'GBP')
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Clear' }),
      )
      await waitFor(() => expect(screen.queryAllByLabelText('Name')).toHaveLength(0))
      first.unmount()

      renderWithMantine(<App />)

      expect(currency()).toBe('GBP')
    })

    it('ignores a currency that an earlier version saved without it being picked', () => {
      vi.stubEnv('TZ', 'Asia/Manila')
      localStorage.setItem(
        'pizza-per-inch:comparison',
        JSON.stringify({
          version: 1,
          offers: [{ id: 1, name: 'Mine', notes: '', price: 9, pizzas: [createPizza(1, 10)] }],
          currency: 'USD',
          priceUnit: 'in',
          bundlesChosen: false,
        }),
      )

      renderWithMantine(<App />)

      expect(currency()).toBe('PHP')
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Mine')
    })
  })

  it('adds and removes offers', async () => {
    renderWithMantine(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))
    expect(screen.getAllByLabelText('Name')).toHaveLength(4)

    await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])
    expect(screen.getAllByLabelText('Name')).toHaveLength(3)
  })

  it('says what to do when the last offer is removed', async () => {
    renderWithMantine(<App />)

    for (let i = 0; i < 3; i++) {
      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])
    }

    expect(screen.queryAllByLabelText('Name')).toHaveLength(0)
    expect(screen.getByText('No offers yet. Add an offer to compare prices.')).toBeTruthy()
  })

  it('applies the chosen currency to every offer', async () => {
    renderWithMantine(<App />)

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'EUR')

    expect(screen.getAllByLabelText('Price (EUR)')).toHaveLength(3)
  })

  it('shows prices in the chosen area unit', async () => {
    renderWithMantine(<App />)

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show price per' }), 'cm')

    expect(screen.getAllByText(/ \/ cm²$/)).toHaveLength(3)
  })

  it('compacts every card, and still lets the size be changed', async () => {
    renderWithMantine(<App />)
    await userEvent.click(screen.getByRole('switch', { name: 'Compact layout' }))
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Notes' })).toBeNull()

    const diameter = screen.getAllByRole<HTMLInputElement>('textbox', { name: 'Diameter' })[0]
    await userEvent.clear(diameter)
    await userEvent.type(diameter, '14')
    await userEvent.click(screen.getByRole('switch', { name: 'Compact layout' }))

    expect(screen.getAllByRole<HTMLInputElement>('textbox', { name: 'Diameter' })[0].value).toBe(
      '14',
    )
    expect(screen.getAllByRole('textbox', { name: 'Notes' })).toHaveLength(3)
  })

  it('starts with full cards on every visit, because compact is not remembered', async () => {
    const { unmount } = renderWithMantine(<App />)
    await userEvent.click(screen.getByRole('switch', { name: 'Compact layout' }))
    unmount()

    renderWithMantine(<App />)

    expect(screen.getByRole<HTMLInputElement>('switch', { name: 'Compact layout' }).checked).toBe(
      false,
    )
    expect(screen.getAllByRole('textbox', { name: 'Diameter' })).toHaveLength(3)
  })

  it('adds a pizza to an offer and selects it', async () => {
    renderWithMantine(<App />)
    const offer = screen.getAllByLabelText<HTMLInputElement>('Name')[0].closest('section')
    if (!offer) throw new Error('Expected the offer card')
    expect(within(offer).getByText('$0.1146 / in²')).toBeTruthy()

    await userEvent.click(screen.getByRole('switch', { name: 'Multi-pizza deals' }))
    await userEvent.click(within(offer).getByRole('button', { name: 'Add pizza' }))

    expect(within(offer).getByText('Pizza 2 of 2')).toBeTruthy()
    expect(within(offer).getByText(/ \/ in²$/).textContent).not.toBe('$0.1146 / in²')
  })

  it('keeps the last pizza and goes back to a single pizza when one is removed', async () => {
    renderWithMantine(<App />)
    const offer = screen.getAllByLabelText<HTMLInputElement>('Name')[0].closest('section')
    if (!offer) throw new Error('Expected the offer card')
    await userEvent.click(screen.getByRole('switch', { name: 'Multi-pizza deals' }))
    await userEvent.click(within(offer).getByRole('button', { name: 'Add pizza' }))

    await userEvent.click(within(offer).getByRole('button', { name: 'Remove pizza' }))

    expect(within(offer).queryByRole('button', { name: 'Next pizza' })).toBeNull()
    expect(within(offer).getByText('$0.1146 / in²')).toBeTruthy()
  })

  it('hides bundle controls until the deals switch is turned on', async () => {
    renderWithMantine(<App />)
    expect(screen.queryByRole('button', { name: 'Add pizza' })).toBeNull()

    await userEvent.click(screen.getByRole('switch', { name: 'Multi-pizza deals' }))

    expect(screen.getAllByRole('button', { name: 'Add pizza' })).toHaveLength(3)
  })

  it('keeps bundles on while an offer is a bundle', async () => {
    renderWithMantine(<App />)
    const deals = screen.getByRole<HTMLInputElement>('switch', { name: 'Multi-pizza deals' })
    await userEvent.click(deals)
    await userEvent.click(screen.getAllByRole('button', { name: 'Add pizza' })[0])

    expect(deals.disabled).toBe(true)
    expect(deals.checked).toBe(true)
  })

  describe('sorting', () => {
    const names = (): string[] =>
      screen.getAllByLabelText<HTMLInputElement>('Name').map((input) => input.value)

    it('puts the best value first when asked', async () => {
      renderWithMantine(<App />)
      expect(names()).toEqual(['Small', 'Medium', 'Large'])

      await userEvent.click(screen.getByRole('button', { name: 'Sort by value' }))

      expect(names()).toEqual(['Large', 'Medium', 'Small'])
    })

    it('does not reorder cards while the user is typing', async () => {
      renderWithMantine(<App />)
      const smallPrice = screen.getAllByRole('textbox', { name: /Price/ })[0]

      await userEvent.clear(smallPrice)
      await userEvent.type(smallPrice, '100')

      expect(names()).toEqual(['Small', 'Medium', 'Large'])
    })

    it('sorts again by the latest prices on the next click', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Sort by value' }))
      expect(names()).toEqual(['Large', 'Medium', 'Small'])

      const largePrice = screen.getAllByRole('textbox', { name: /Price/ })[0]
      await userEvent.clear(largePrice)
      await userEvent.type(largePrice, '100')
      expect(names()).toEqual(['Large', 'Medium', 'Small'])

      await userEvent.click(screen.getByRole('button', { name: 'Sort by value' }))
      expect(names()).toEqual(['Medium', 'Small', 'Large'])
    })
  })

  describe('keyboard focus', () => {
    const addPizza = (): HTMLElement => screen.getAllByRole('button', { name: 'Add pizza' })[0]
    const removePizza = (): HTMLElement =>
      screen.getAllByRole('button', { name: 'Remove pizza' })[0]

    async function showBundleControls(): Promise<void> {
      await userEvent.click(screen.getByRole('switch', { name: 'Multi-pizza deals' }))
    }

    it('stays on Add pizza after adding a pizza', async () => {
      renderWithMantine(<App />)
      await showBundleControls()

      await userEvent.click(addPizza())

      expect(document.activeElement).toBe(addPizza())
    })

    it('stays on Remove pizza while more than one pizza is left', async () => {
      renderWithMantine(<App />)
      await showBundleControls()
      await userEvent.click(addPizza())
      await userEvent.click(addPizza())

      await userEvent.click(removePizza())

      expect(document.activeElement).toBe(removePizza())
    })

    it('moves to Add pizza when the removal leaves one pizza, as Remove pizza is then disabled', async () => {
      renderWithMantine(<App />)
      await showBundleControls()
      await userEvent.click(addPizza())

      await userEvent.click(removePizza())

      expect(document.activeElement).toBe(addPizza())
    })

    it('moves to the name of the next offer after removing an offer', async () => {
      renderWithMantine(<App />)

      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])

      const [next] = screen.getAllByRole<HTMLInputElement>('textbox', { name: 'Name' })
      expect(document.activeElement).toBe(next)
      expect(next.value).toBe('Medium')
    })

    it('moves to the name of the previous offer after removing the last offer', async () => {
      renderWithMantine(<App />)

      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[2])

      const previous = screen.getAllByRole<HTMLInputElement>('textbox', { name: 'Name' })[1]
      expect(document.activeElement).toBe(previous)
      expect(previous.value).toBe('Medium')
    })

    it('moves to Add offer after removing the only offer', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])
      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])

      await userEvent.click(screen.getByRole('button', { name: 'Remove offer' }))

      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add offer' }))
    })
  })

  describe('announcements for screen readers', () => {
    const status = (): string => screen.getByRole('status').textContent.trim()

    it('has a quiet status region to start with', () => {
      renderWithMantine(<App />)
      expect(status()).toBe('')
    })

    it('announces an added offer', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))
      expect(status()).toBe('Offer added. 4 offers.')
    })

    it('announces a removed offer', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])
      expect(status()).toBe('Small removed. 2 offers left.')
    })

    it('announces the order after sorting', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Sort by value' }))
      expect(status()).toBe('Sorted by value, best first: Large, Medium, Small.')
    })

    it('says when there is nothing to sort', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])
      await userEvent.click(screen.getAllByRole('button', { name: 'Remove offer' })[0])

      await userEvent.click(screen.getByRole('button', { name: 'Sort by value' }))

      expect(status()).toContain('Nothing to sort yet')
    })

    it('announces an added and a removed pizza', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('switch', { name: 'Multi-pizza deals' }))

      await userEvent.click(screen.getAllByRole('button', { name: 'Add pizza' })[0])
      expect(status()).toBe('Pizza 2 of 2 added to Small.')

      await userEvent.click(screen.getAllByRole('button', { name: 'Remove pizza' })[0])
      expect(status()).toBe('Pizza removed from Small. 1 pizza left.')
    })

    it('announces a new best value only after typing pauses', async () => {
      renderWithMantine(<App />)
      const smallPrice = screen.getAllByRole('textbox', { name: /Price/ })[0]

      await userEvent.clear(smallPrice)
      await userEvent.type(smallPrice, '1')
      expect(status()).toBe('')

      await waitFor(() => expect(status()).toBe('Small is now the best value.'), {
        timeout: 3000,
      })
    })
  })

  describe('remembering the comparison', () => {
    const KEY = 'pizza-per-inch:comparison'

    // A test that spies on storage must not leave the spy behind when it fails.
    afterEach(() => vi.restoreAllMocks())
    const savedText = JSON.stringify({
      version: 1,
      offers: [
        {
          id: 4,
          name: 'Friday special',
          notes: '',
          price: 21,
          pizzas: [
            { id: 6, shape: 'round', diameter: 15, width: 12, length: 16, unit: 'in', quantity: 1 },
          ],
        },
      ],
      currency: 'EUR',
      currencyChosen: true,
      priceUnit: 'cm',
      bundlesChosen: true,
    })

    // The currency, price unit and deals setting are preferences, so clearing the offers leaves them alone.
    function expectSettingsKept(): void {
      expect((screen.getByRole('combobox', { name: 'Currency' }) as HTMLSelectElement).value).toBe(
        'GBP',
      )
      expect(
        (screen.getByRole('combobox', { name: 'Show price per' }) as HTMLSelectElement).value,
      ).toBe('cm')
      expect(screen.getByRole('switch', { name: 'Multi-pizza deals' })).toHaveProperty(
        'checked',
        true,
      )
    }

    it('starts from the saved comparison', () => {
      localStorage.setItem(KEY, savedText)
      renderWithMantine(<App />)

      expect(screen.getAllByLabelText('Name')).toHaveLength(1)
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Friday special')
      expect((screen.getByRole('combobox', { name: 'Currency' }) as HTMLSelectElement).value).toBe(
        'EUR',
      )
      expect(screen.getByLabelText('Price (EUR)')).toBeTruthy()
      expect(screen.getByRole('switch', { name: 'Multi-pizza deals' })).toHaveProperty(
        'checked',
        true,
      )
    })

    it('carries on from the saved ids, so a new offer does not reuse one', async () => {
      localStorage.setItem(KEY, savedText)
      renderWithMantine(<App />)

      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))

      expect((screen.getAllByLabelText('Name')[1] as HTMLInputElement).value).toBe('Offer 5')
    })

    it('saves what is changed, so a reload gets it back', async () => {
      const first = renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'GBP')
      first.unmount()

      renderWithMantine(<App />)

      expect(screen.getAllByLabelText('Name')).toHaveLength(4)
      expect(screen.getAllByLabelText('Price (GBP)')).toHaveLength(4)
    })

    it('remembers an edited name', async () => {
      const first = renderWithMantine(<App />)
      const name = screen.getAllByLabelText('Name')[0]
      await userEvent.clear(name)
      await userEvent.type(name, 'Corner shop')
      first.unmount()

      renderWithMantine(<App />)

      expect((screen.getAllByLabelText('Name')[0] as HTMLInputElement).value).toBe('Corner shop')
    })

    it('clears every offer, keeps the settings, says so, and the saved copy follows', async () => {
      const first = renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'GBP')
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Show price per' }), 'cm')
      await userEvent.click(screen.getByRole('switch', { name: 'Multi-pizza deals' }))
      expect(screen.getAllByLabelText('Name')).toHaveLength(4)
      expect(screen.queryByText(/No offers yet/)).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      const dialog = await screen.findByRole('dialog', { name: 'Clear all 4 offers?' })
      await userEvent.click(within(dialog).getByRole('button', { name: 'Clear' }))

      await waitFor(() => expect(screen.queryAllByLabelText('Name')).toHaveLength(0))
      expect(screen.getByText('No offers yet. Add an offer to compare prices.')).toBeTruthy()
      expect(screen.getByRole('status').textContent).toBe(
        'All offers cleared. Add an offer to start comparing.',
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getByRole('button', { name: 'Clear' })).toHaveProperty('disabled', true)
      expectSettingsKept()

      first.unmount()
      renderWithMantine(<App />)
      expect(screen.queryAllByLabelText('Name')).toHaveLength(0)
      expect(screen.getByText('No offers yet. Add an offer to compare prices.')).toBeTruthy()
      expectSettingsKept()
    })

    it('moves focus to Add offer after clearing, so a keyboard user is not left at the top of the page', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Clear' }),
      )

      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add offer' })),
      )
    })

    it('gives focus back to Clear when the dialog is cancelled', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }),
      )

      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clear' })),
      )
    })

    it('starts again from "Offer 1" after clearing', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Clear' }),
      )
      await waitFor(() => expect(screen.queryAllByLabelText('Name')).toHaveLength(0))

      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))

      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Offer 1')
      expect(screen.queryByText(/No offers yet/)).toBeNull()
    })

    it('keeps the offers when clearing is cancelled', async () => {
      renderWithMantine(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))

      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      const dialog = await screen.findByRole('dialog')
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getAllByLabelText('Name')).toHaveLength(4)
    })

    it('keeps the saved comparison when a number field is emptied or only partly typed', async () => {
      const first = renderWithMantine(<App />)
      const name = screen.getAllByLabelText('Name')[0]
      await userEvent.clear(name)
      await userEvent.type(name, 'Keep me')
      await userEvent.clear(screen.getAllByLabelText('Price (USD)')[0])
      await userEvent.clear(screen.getAllByLabelText('Diameter')[0])
      await userEvent.type(screen.getAllByLabelText('Price (USD)')[1], '.')
      first.unmount()

      renderWithMantine(<App />)

      expect((screen.getAllByLabelText('Name')[0] as HTMLInputElement).value).toBe('Keep me')
    })

    it('starts with the example offers when the saved data is damaged', () => {
      localStorage.setItem(KEY, '{"version": 1, "offers": "oops"')
      renderWithMantine(<App />)

      expect(screen.getAllByLabelText('Name')).toHaveLength(3)
    })

    it('still works, with the examples, when storage is blocked', async () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('storage is blocked')
      })
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('storage is blocked')
      })
      renderWithMantine(<App />)

      expect(screen.getAllByLabelText('Name')).toHaveLength(3)
      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))
      expect(screen.getAllByLabelText('Name')).toHaveLength(4)
    })
  })

  describe('opening a shared link', () => {
    const KEY = 'pizza-per-inch:comparison'
    const shared: SavedComparison = {
      offers: [
        { id: 7, name: 'Shared special', notes: '', price: 15, pizzas: [createPizza(1, 14)] },
      ],
      currency: 'EUR',
      currencyChosen: true,
      priceUnit: 'cm',
      bundlesChosen: false,
    }
    const own: SavedComparison = {
      offers: [{ id: 1, name: 'My own', notes: '', price: 10, pizzas: [createPizza(1, 12)] }],
      currency: 'GBP',
      currencyChosen: true,
      priceUnit: 'in',
      bundlesChosen: false,
    }

    function visit(link: string): void {
      window.history.replaceState(null, '', new URL(link).hash)
    }

    const names = (): string[] =>
      screen.getAllByLabelText<HTMLInputElement>('Name').map((field) => field.value)
    const status = (): string => screen.getByRole('status').textContent ?? ''

    afterEach(() => {
      window.history.replaceState(null, '', '/')
    })

    it('opens it straight away on a first visit, and tidies the address', async () => {
      visit(await shareLink(shared, window.location.href))
      renderWithMantine(<App />)

      await waitFor(() => expect(names()).toEqual(['Shared special']))
      expect(screen.getByLabelText('Price (EUR)')).toBeTruthy()
      expect(window.location.hash).toBe('')
      expect(status()).toBe('Shared comparison opened. 1 offer.')
      expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toMatchObject({
        currency: 'EUR',
        currencyChosen: true,
      })
    })

    it('asks before replacing offers of your own, and keeps them if asked to', async () => {
      localStorage.setItem(KEY, serializeSaved(own))
      visit(await shareLink(shared, window.location.href))
      renderWithMantine(<App />)

      const dialog = await screen.findByRole('dialog', { name: 'Open the shared comparison?' })
      expect(dialog.textContent).toContain('It replaces your 1 offer with the 1 offer in the link')
      await userEvent.click(within(dialog).getByRole('button', { name: 'Keep mine' }))

      expect(names()).toEqual(['My own'])
      expect(window.location.hash).toBe('')
    })

    it('replaces offers of your own once you agree', async () => {
      localStorage.setItem(KEY, serializeSaved(own))
      visit(await shareLink(shared, window.location.href))
      renderWithMantine(<App />)

      const dialog = await screen.findByRole('dialog', { name: 'Open the shared comparison?' })
      await userEvent.click(within(dialog).getByRole('button', { name: 'Replace' }))

      expect(names()).toEqual(['Shared special'])
      expect(screen.getByLabelText('Price (EUR)')).toBeTruthy()
      await userEvent.click(screen.getByRole('button', { name: 'Add offer' }))
      expect(names()[1]).toBe('Offer 8')
    })

    it('says a broken link could not be opened, and keeps your own comparison', async () => {
      localStorage.setItem(KEY, serializeSaved(own))
      const link = await shareLink(shared, window.location.href)
      visit(link.slice(0, -12))
      renderWithMantine(<App />)

      const dialog = await screen.findByRole('dialog', { name: 'This link could not be opened' })
      await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))

      expect(names()).toEqual(['My own'])
      expect(window.location.hash).toBe('')
    })

    it('opens the same link again without asking, as it replaces nothing', async () => {
      const link = await shareLink({ ...shared, currencyChosen: false }, window.location.href)
      visit(link)
      renderWithMantine(<App />)
      await waitFor(() => expect(names()).toEqual(['Shared special']))

      visit(link)
      window.dispatchEvent(new HashChangeEvent('hashchange'))

      await waitFor(() => expect(window.location.hash).toBe(''))
      await expect(screen.findByRole('dialog', {}, { timeout: 300 })).rejects.toThrow()
    })

    it('opens a link pasted into the address bar of the open page', async () => {
      renderWithMantine(<App />)
      expect(names()).toEqual(['Small', 'Medium', 'Large'])

      visit(await shareLink(shared, window.location.href))
      window.dispatchEvent(new HashChangeEvent('hashchange'))

      await waitFor(() => expect(names()).toEqual(['Shared special']))
    })
  })
})
