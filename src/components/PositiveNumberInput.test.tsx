import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { renderWithMantine } from '../test/render'
import { PositiveNumberInput } from './PositiveNumberInput'

// Holds the value the way the app does, so the field's validity follows what is typed.
function Field({ start }: Readonly<{ start: number }>): ReactElement {
  const [value, setValue] = useState(start)
  return (
    <>
      <PositiveNumberInput
        label="Diameter"
        noun="diameter"
        current={value}
        max={999.99}
        defaultValue={start}
        onValue={setValue}
      />
    </>
  )
}

const field = (): HTMLElement => screen.getByLabelText('Diameter')
// Marked invalid, and described by its own message.
const flagged = (): boolean =>
  field().getAttribute('aria-invalid') === 'true' &&
  (field().getAttribute('aria-describedby') ?? '')
    .split(' ')
    .some((id) => document.getElementById(id)?.textContent === 'Enter a diameter above 0.')

describe('PositiveNumberInput', () => {
  it('is not flagged while the value is above 0', () => {
    renderWithMantine(<Field start={12} />)
    expect(flagged()).toBe(false)
  })

  it('waits while the visitor is clearing the field to type a new number', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    expect(flagged()).toBe(false)
  })

  it('is flagged and described by its own message once the visitor leaves the field empty', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.tab()

    expect(flagged()).toBe(true)
  })

  it('is flagged when 0 is typed', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '0')
    await userEvent.tab()
    expect(flagged()).toBe(true)
  })

  it('treats a lone "." as empty', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '.')
    await userEvent.tab()
    expect(flagged()).toBe(true)
  })

  it('is no longer flagged once a value above 0 is typed', async () => {
    renderWithMantine(<Field start={0} />)
    expect(flagged()).toBe(true)

    await userEvent.type(field(), '14')
    await userEvent.tab()

    expect(flagged()).toBe(false)
  })

  it('cannot hold a negative number', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '-5')
    expect((field() as HTMLInputElement).value).toBe('5')
  })

  it('refuses typing past its largest value', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '12345')
    expect((field() as HTMLInputElement).value).toBe('123')
  })

  it('accepts its largest value', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '999.99')
    expect((field() as HTMLInputElement).value).toBe('999.99')
  })

  it('lets a value above the limit, saved before the limit existed, be deleted digit by digit', async () => {
    renderWithMantine(<Field start={123456} />)
    await userEvent.click(field())
    await userEvent.keyboard('{End}{Backspace}{Backspace}{Backspace}')
    expect((field() as HTMLInputElement).value).toBe('123')
  })

  it('still refuses making such a value larger', async () => {
    renderWithMantine(<Field start={123456} />)
    await userEvent.click(field())
    await userEvent.keyboard('{End}7')
    expect((field() as HTMLInputElement).value).toBe('123,456')
  })

  it('refuses replacing a digit of such a value when the result is still above the limit', async () => {
    renderWithMantine(<Field start={123456} />)
    await userEvent.click(field())
    await userEvent.keyboard('{Home}{Delete}5')
    expect((field() as HTMLInputElement).value).toBe('23,456')
  })

  it('brings a value above the limit down to the limit when the visitor leaves the field', async () => {
    renderWithMantine(<Field start={123456} />)
    await userEvent.click(field())
    await userEvent.tab()
    expect((field() as HTMLInputElement).value).toBe('999.99')
  })

  it('groups thousands as the visitor types, and keeps the number itself', async () => {
    const values: number[] = []
    renderWithMantine(
      <PositiveNumberInput
        label="Price"
        noun="price"
        current={1}
        max={9_999_999.99}
        defaultValue={1}
        onValue={(value) => values.push(value)}
      />,
    )
    const price = screen.getByLabelText('Price') as HTMLInputElement
    await userEvent.clear(price)
    await userEvent.type(price, '1234567.5')

    expect(price.value).toBe('1,234,567.5')
    expect(values.at(-1)).toBe(1234567.5)
  })

  it('treats a typed thousands separator as grouping, not as a decimal point', async () => {
    const values: number[] = []
    renderWithMantine(
      <PositiveNumberInput
        label="Price"
        noun="price"
        current={1}
        max={9_999_999.99}
        defaultValue={1}
        onValue={(value) => values.push(value)}
      />,
    )
    const price = screen.getByLabelText('Price') as HTMLInputElement
    await userEvent.clear(price)
    await userEvent.type(price, '1,250')

    expect(price.value).toBe('1,250')
    expect(values.at(-1)).toBe(1250)
  })
})
