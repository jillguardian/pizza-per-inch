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
    <PositiveNumberInput
      label="Diameter"
      noun="diameter"
      current={value}
      max={999.99}
      defaultValue={start}
      onValue={setValue}
    />
  )
}

const field = (): HTMLElement => screen.getByLabelText('Diameter')
const message = (): HTMLElement | null => screen.queryByText('Enter a diameter above 0.')

describe('PositiveNumberInput', () => {
  it('says nothing while the value is above 0', () => {
    renderWithMantine(<Field start={12} />)
    expect(message()).toBeNull()
    expect(field().getAttribute('aria-invalid')).not.toBe('true')
  })

  it('waits while the visitor is clearing the field to type a new number', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    expect(message()).toBeNull()
  })

  it('asks for a value once the visitor leaves the field empty', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.tab()

    expect(message()).toBeTruthy()
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(field().getAttribute('aria-describedby')).toContain(message()?.id ?? 'no message id')
  })

  it('asks for a value when 0 is typed', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '0')
    await userEvent.tab()
    expect(message()).toBeTruthy()
  })

  it('treats a lone "." as empty', async () => {
    renderWithMantine(<Field start={12} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '.')
    await userEvent.tab()
    expect(message()).toBeTruthy()
  })

  it('stops asking once a value above 0 is typed', async () => {
    renderWithMantine(<Field start={0} />)
    expect(message()).toBeTruthy()

    await userEvent.type(field(), '14')
    await userEvent.tab()

    expect(message()).toBeNull()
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
})
