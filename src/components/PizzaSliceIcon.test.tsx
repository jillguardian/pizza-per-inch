import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import favicon from '../../public/favicon.svg?raw'
import { PizzaSliceIcon } from './PizzaSliceIcon'

// Each shape and its attributes as text. The ids are left out, because the two copies name their
// clip path differently.
function shapes(root: Element): string[] {
  return [...root.querySelectorAll('*')].map((element) => {
    const attributes = [...element.attributes]
      .filter(({ name }) => name !== 'id' && name !== 'clip-path')
      .map(({ name, value }) => `${name}=${value}`)
      .sort()
    return `${element.localName.toLowerCase()} ${attributes.join(' ')}`
  })
}

describe('PizzaSliceIcon', () => {
  it('draws the same slice as the favicon, so the two stay one design', () => {
    const { container } = render(<PizzaSliceIcon />)
    const faviconRoot = new DOMParser().parseFromString(favicon, 'image/svg+xml').documentElement

    expect(shapes(container.querySelector('svg') as SVGSVGElement)).toEqual(shapes(faviconRoot))
  })

  it('is hidden from screen readers', () => {
    const { container } = render(<PizzaSliceIcon />)

    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
})
