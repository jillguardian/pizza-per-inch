import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// The tests expect US-style number formats ("$0.1146", "1,234,567.5"), and the app formats with
// the locale of whatever runs it. Many English locales format the same way (en-US, en-PH), so the
// formats are checked, not the locale's name. Fail once, clearly, instead of in many puzzling ways.
const sample = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(
  1234567.5,
)
if (sample !== '$1,234,567.50') {
  throw new Error(
    `The tests expect US-style number formats ("$1,234,567.50"), but this machine's locale (${new Intl.NumberFormat().resolvedOptions().locale}) gives "${sample}". Run them with LANG=en_US.UTF-8.`,
  )
}

// jsdom lacks these browser APIs, which Mantine relies on.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList,
})

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
window.ResizeObserver = ResizeObserverStub

// The comparison is remembered in localStorage, so a test must not leave one for the next.
afterEach(() => {
  cleanup()
  localStorage.clear()
})
