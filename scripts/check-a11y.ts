import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import process from 'node:process'
import { chromium, type Browser, type Page } from 'playwright-core'
import { preview } from 'vite'

// Runs axe in real Chrome against the production build, at three widths, in light and dark mode,
// with the example offers, with a busy page (bundle controls on, four ranked offers, sorted) and
// with a price and a diameter left empty (the error messages) and with compact layout.
// Real Chrome is used because color contrast cannot be measured in jsdom. Fails on any violation,
// on an error thrown by the page, and on a run that could not finish. Prints axe's "incomplete"
// results as notes, because those need a human look. One more run asks Chrome for reduced motion
// and fails if anything still has a transition or animation. A last run checks that focusing a
// pinned control does not scroll the page, and one that locking the deals switch (an offer gets
// a second pizza) moves nothing, and one that the longest values the inputs allow keep each result
// on one line, and one that Tab never leaves a focused field under Ko-fi's floating button. Run it
// with `npm run a11y`.

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']
const WIDTHS = [375, 768, 1280]
const SCHEMES = ['light', 'dark'] as const
const STATES = ['example offers', 'busy page', 'missing values', 'compact layout'] as const
const PRICES = ['9', '18', '12', '30']

// Mantine fades some colors over 0.1 s. Switching that off means axe never measures a color
// half way through a fade.
const NO_MOTION =
  '*, *::before, *::after { transition: none !important; animation: none !important; }'

type Scheme = (typeof SCHEMES)[number]
type State = (typeof STATES)[number]

interface Violation {
  id: string
  impact: string | null
  help: string
  helpUrl: string
  nodes: { target: string[] }[]
}

interface AxeResult {
  violations: Violation[]
  incomplete: { id: string; nodes: unknown[] }[]
}

interface Scan {
  failures: string[]
  notes: string[]
}

// Lists the elements (and their ::before and ::after) that still have a transition or an
// animation. Written as a string, because this file is not type-checked against the DOM.
const FIND_MOTION = `(() => {
  const moves = (cs) => [cs.transitionDuration, cs.animationDuration].some((v) => v.split(',').some((x) => parseFloat(x) > 0))
  const found = new Set()
  for (const el of document.querySelectorAll('*')) {
    for (const pseudo of [null, '::before', '::after']) {
      if (moves(getComputedStyle(el, pseudo))) found.add(el.tagName.toLowerCase() + '.' + [...el.classList].slice(0, 2).join('.') + (pseudo ?? ''))
    }
  }
  return [...found]
})()`

function write(text: string): void {
  process.stdout.write(`${text}\n`)
}

// The busy page shows every rank color, the bundle controls and the locked deals switch, and
// has a status message in the live region.
async function makeBusy(page: Page): Promise<void> {
  await page.getByRole('switch', { name: 'Multi-pizza deals' }).check()
  await page.getByRole('button', { name: 'Add pizza' }).first().click()
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Add offer' }).click()
  const prices = page.getByRole('textbox', { name: /Price/ })
  const found = await prices.count()
  if (found !== PRICES.length) {
    throw new Error(`The busy page needs ${PRICES.length} price fields, but the page has ${found}.`)
  }
  for (const [index, price] of PRICES.entries()) await prices.nth(index).fill(price)
  await page.getByRole('button', { name: 'Sort by value' }).click()
  await page.evaluate('document.activeElement?.blur(); window.scrollTo(0, 0)')
}

// The compact layout leaves out the picture and Notes, and puts the rank tag beside the result. With
// the deals switch on, it has the info buttons, and one of them is open.
async function makeCompact(page: Page): Promise<void> {
  await page.getByRole('switch', { name: 'Multi-pizza deals' }).check()
  await page.getByRole('switch', { name: 'Compact layout' }).check()
  await page.getByRole('button', { name: 'About adding pizzas' }).first().click()
  await page.getByText(/nothing to do/).waitFor()
}

// Ko-fi's floating button appears once the page is idle, which is after the page has loaded, so a
// run that is about it, or that scans the page, has to wait for it. The button counts as there once
// its frame has settled at full size (it first shows a few pixels tall, then grows to 65px, or 50px
// on a phone) and has the name KofiWidget gives it. Ko-fi is not ours: when it cannot be reached
// the run goes on without it, and says so.
const KOFI_FRAME = 'iframe.floatingchat-container, iframe.floatingchat-container-mobi'
const KOFI_WAIT_MS = 15_000
const KOFI_MIN_HEIGHT = 40

async function waitForKofi(page: Page): Promise<boolean> {
  const ready = `[...document.querySelectorAll('${KOFI_FRAME}')].some((f) => f.getBoundingClientRect().height >= ${KOFI_MIN_HEIGHT} && f.title !== '')`
  try {
    await page.waitForFunction(ready, undefined, { timeout: KOFI_WAIT_MS })
    return true
  } catch {
    return false
  }
}

const noKofi = (where: string): string =>
  `Ko-fi's button did not load within ${KOFI_WAIT_MS / 1000}s, so it was not checked (${where})`

// A price and a diameter left empty, so the error messages and the "what is missing" line are on
// the page and axe measures their contrast.
async function showMissingValues(page: Page): Promise<void> {
  // The message is in the result line; the fields are only flagged (red border, aria-invalid).
  await page.getByRole('textbox', { name: /Price/ }).first().fill('')
  await page.getByRole('textbox', { name: 'Diameter' }).first().fill('')
  await page.evaluate('document.activeElement?.blur(); window.scrollTo(0, 0)')
  const shown = await page.locator('.offer-result', { hasText: 'Add a price' }).count()
  if (shown === 0) throw new Error('The empty price shows no message in the result line.')
}

async function scan(
  browser: Browser,
  axeSource: string,
  url: string,
  colorScheme: Scheme,
  width: number,
  state: State,
): Promise<Scan> {
  const where = `${colorScheme}, ${width}px, ${state}`
  const context = await browser.newContext({ colorScheme, viewport: { width, height: 900 } })
  try {
    const page = await context.newPage()
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    await page.goto(url)
    await page.waitForSelector('h1')
    const kofiNotes = (await waitForKofi(page)) ? [] : [noKofi(where)]
    await page.addStyleTag({ content: NO_MOTION })
    if (state === 'busy page') await makeBusy(page)
    if (state === 'missing values') await showMissingValues(page)
    if (state === 'compact layout') await makeCompact(page)
    await page.mouse.move(0, 0)
    await page.addScriptTag({ content: axeSource })
    const options = JSON.stringify({ runOnly: { type: 'tag', values: AXE_TAGS } })
    const result = (await page.evaluate(`axe.run(document, ${options})`)) as AxeResult

    const violations = result.violations.map((violation) => {
      const targets = violation.nodes.map((node) => node.target.join(' ')).slice(0, 3)
      return (
        `[${violation.impact ?? 'unknown'}] ${violation.id}: ${violation.help}\n` +
        `    ${where}\n    ${targets.join('\n    ')}\n    ${violation.helpUrl}`
      )
    })
    return {
      failures: [
        ...pageErrors.map((message) => `[page error] ${where}\n    ${message}`),
        ...violations,
      ],
      notes: [
        ...kofiNotes,
        ...result.incomplete.map(
          (item) => `${item.id} on ${item.nodes.length} element(s) needs a human look (${where})`,
        ),
      ],
    }
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
    return { failures: [`[run failed] ${where}\n    ${message}`], notes: [] }
  } finally {
    await context.close()
  }
}

// With reduced motion asked for, nothing may move. Runs on the busy page, after every control has
// been used once, and without the NO_MOTION style the axe scans add.
async function scanReducedMotion(browser: Browser, url: string): Promise<Scan> {
  const where = 'reduced motion, 1280px, busy page'
  const context = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 900 },
  })
  try {
    const page = await context.newPage()
    await page.goto(url)
    await page.waitForSelector('h1')
    await makeBusy(page)
    const moving = (await page.evaluate(FIND_MOTION)) as string[]
    const list = moving.slice(0, 8).join('\n    ')
    return {
      failures: moving.length
        ? [`[motion] ${where}: ${moving.length} kind(s) of element still move\n    ${list}`]
        : [],
      notes: [],
    }
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
    return { failures: [`[run failed] ${where}\n    ${message}`], notes: [] }
  } finally {
    await context.close()
  }
}

// The controls that are pinned at the top of the screen, by width. The selectors name the pinned
// containers, so a second link or button elsewhere on the page cannot match. The theme toggle and
// the GitHub link are pinned from 768px.
const PINNED_BUTTONS = [
  '.toolbar-actions button:has-text("Add offer")',
  '.toolbar-actions button[aria-label="Sort by value"]',
]
const PINNED_CONTROLS = [
  // On a phone Clear is among the pinned buttons. From 768px it is in the settings row.
  { width: 375, controls: [...PINNED_BUTTONS, '.toolbar-actions button[aria-label="Clear"]'] },
  {
    width: 768,
    controls: [
      ...PINNED_BUTTONS,
      ...[0, 1, 2].map((index) => `.page-actions input[type=radio] >> nth=${index}`),
      '.page-actions a[href*="github.com"]',
    ],
  },
]

// The pinned controls stay at the top of the screen, so focusing one (a click, or Tab onto a
// button) must not move the page. Runs with the page scrolled down, at each width where the
// control is pinned. Smooth scrolling is switched off, so the page has stopped moving by the time
// it is measured.
async function scanFocusScroll(browser: Browser, url: string): Promise<Scan> {
  const failures: string[] = []
  for (const { width, controls } of PINNED_CONTROLS) {
    const where = `focus scroll, ${width}px, busy page`
    const context = await browser.newContext({ viewport: { width, height: 700 } })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await page.waitForSelector('h1')
      await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' })
      await makeBusy(page)
      for (const control of controls) {
        await page.evaluate('document.activeElement?.blur(); window.scrollTo(0, 800)')
        const before = (await page.evaluate('window.scrollY')) as number
        if (before < 300) throw new Error(`The page is too short to scroll (${before}px).`)
        await page.locator(control).focus()
        const after = (await page.evaluate('window.scrollY')) as number
        if (Math.abs(after - before) > 1) {
          failures.push(
            `[focus scroll] ${where}: focusing ${control} moved the page from ${before}px to ${after}px`,
          )
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
      failures.push(`[run failed] ${where}\n    ${message}`)
    } finally {
      await context.close()
    }
  }
  return { failures, notes: [] }
}

// The widths that are checked for Ko-fi's button: a phone, where it is smallest and the cards are
// widest, and a desktop. Both are measured with the page 700px tall.
const KOFI_WIDTHS = [375, 1280]
const MAX_TABS = 200

// Ko-fi's floating button sits over the bottom left of the screen, so a field that gets keyboard
// focus there must be scrolled clear of it, or a keyboard user cannot see what they type. Tabs
// through the busy page, from the top to Ko-fi's own button (which comes last), and fails for any
// focused control whose box overlaps the button's frame.
async function scanKofiFocus(browser: Browser, url: string): Promise<Scan> {
  const failures: string[] = []
  const notes: string[] = []
  for (const width of KOFI_WIDTHS) {
    const where = `Ko-fi button, ${width}px, busy page`
    const context = await browser.newContext({ viewport: { width, height: 700 } })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await page.waitForSelector('h1')
      if (!(await waitForKofi(page))) {
        notes.push(noKofi(where))
        continue
      }
      await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' })
      await makeBusy(page)
      const covered = new Set<string>()
      let reachedKofi = false
      for (let press = 0; press < MAX_TABS && !reachedKofi; press++) {
        await page.keyboard.press('Tab')
        const found = (await page.evaluate(`(() => {
          const el = document.activeElement
          if (!el || el === document.body) return { kind: 'none' }
          if (el.tagName === 'IFRAME') return { kind: 'kofi' }
          const box = el.getBoundingClientRect()
          const frame = [...document.querySelectorAll('${KOFI_FRAME}')].map((f) => f.getBoundingClientRect()).find((r) => r.height >= ${KOFI_MIN_HEIGHT})
          const overlaps = frame && box.left < frame.right && box.right > frame.left && box.top < frame.bottom && box.bottom > frame.top
          const name = el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.textContent || el.id
          return { kind: overlaps ? 'covered' : 'clear', name: el.tagName.toLowerCase() + ' "' + String(name).trim().slice(0, 30) + '"' }
        })()`)) as { kind: string; name?: string }
        if (found.kind === 'kofi') reachedKofi = true
        if (found.kind === 'covered' && found.name) covered.add(found.name)
      }
      if (!reachedKofi) throw new Error(`Tab never reached Ko-fi's button in ${MAX_TABS} presses.`)
      for (const name of covered) {
        failures.push(`[Ko-fi button] ${where}: ${name} is under the button when it has focus`)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
      failures.push(`[run failed] ${where}\n    ${message}`)
    } finally {
      await context.close()
    }
  }
  return { failures, notes }
}

// While an offer has several pizzas the deals switch is locked on and says so. That must not change
// the height of anything: a helper line under it once moved every card by 20px on a phone. The
// buttons, the switch and the first card are measured before and after.
async function scanLockShift(browser: Browser, url: string): Promise<Scan> {
  const failures: string[] = []
  for (const width of WIDTHS) {
    const where = `lock shift, ${width}px`
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await page.waitForSelector('h1')
      const measure = async (): Promise<Record<string, number>> => {
        const top = async (selector: string): Promise<number> =>
          ((await page.locator(selector).first().boundingBox())?.y ?? Number.NaN) as number
        return {
          'Add offer': await top('.toolbar-actions button:has-text("Add offer")'),
          'deals switch': await top('.toolbar-deals'),
          'first card': await top('.offers input'),
        }
      }
      const before = await measure()
      await page.getByRole('switch', { name: 'Multi-pizza deals' }).check()
      await page.getByRole('button', { name: 'Add pizza' }).first().click()
      await page.evaluate('document.activeElement?.blur(); window.scrollTo(0, 0)')
      const after = await measure()
      for (const [name, y] of Object.entries(before)) {
        const later = after[name]
        if (Number.isNaN(y) || Number.isNaN(later)) {
          const when = Number.isNaN(y) ? 'before' : 'after'
          failures.push(`[lock shift] ${where}: the ${name} could not be measured ${when} locking`)
        } else if (Math.abs(later - y) > 1) {
          failures.push(
            `[lock shift] ${where}: the ${name} moved from y${Math.round(y)} to y${Math.round(later)} when the deals switch locked`,
          )
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
      failures.push(`[run failed] ${where}\n    ${message}`)
    } finally {
      await context.close()
    }
  }
  return { failures, notes: [] }
}

// From 768px a page-coloured band fills the top of the screen once the page is scrolled, so
// nothing shows through between the pinned links and the pinned buttons. At the top of the page
// it is invisible and lets the title be selected. Scrolled a little, whatever is at the top of the
// screen (between the pinned buttons and the pinned links) must be the band, and the pinned links
// must still be on top. Where the band does not show (reduced motion, or a page too short to
// scroll) the title must still be reachable.
const BAND_WIDTHS = [768, 1280]
const BAND_CASES = [
  { name: 'scrolled', scrolls: true, height: 700, reducedMotion: 'no-preference' },
  { name: 'reduced motion', scrolls: false, height: 700, reducedMotion: 'reduce' },
  {
    name: 'a page too short to scroll',
    scrolls: false,
    height: 4000,
    reducedMotion: 'no-preference',
  },
] as const

// What a click at a point reaches: "the band", "the title", a control's tag, or the element's tag.
const WHAT_IS_AT = `(([x, y]) => {
  const e = document.elementFromPoint(x, y)
  if (!e) return 'nothing'
  const hit = e.closest('.header-band, h1, input, select, button, label')
  if (!hit) return e.tagName
  if (hit.classList.contains('header-band')) return 'the band'
  return hit.tagName === 'H1' ? 'the title' : hit.tagName
})`

async function scanHeaderBand(browser: Browser, url: string): Promise<Scan> {
  const failures: string[] = []
  for (const width of BAND_WIDTHS) {
    for (const band of BAND_CASES) {
      const where = `header band, ${width}px, ${band.name}`
      const context = await browser.newContext({
        viewport: { width, height: band.height },
        reducedMotion: band.reducedMotion,
      })
      try {
        const page = await context.newPage()
        await page.goto(url)
        await page.waitForSelector('h1')
        const title = await page.locator('h1').boundingBox()
        const titlePoint = title ? [title.x + 40, title.y + title.height / 2] : [0, 0]
        const atTitle = await page.evaluate(`${WHAT_IS_AT}(${JSON.stringify(titlePoint)})`)
        if (atTitle !== 'the title') {
          failures.push(`[header band] ${where}: a click on the title reaches ${atTitle}`)
        }
        if (!band.scrolls) continue

        await page.evaluate('window.scrollTo(0, 150)')
        await page.waitForFunction(
          `getComputedStyle(document.querySelector('.header-band'), '::before').opacity === '1'`,
        )
        // Between the pinned buttons and the pinned links, where only the band can be.
        const gap = await page.evaluate(
          `[(document.querySelector('.toolbar-actions').getBoundingClientRect().right + document.querySelector('.page-actions-group').getBoundingClientRect().left) / 2, 30]`,
        )
        const atTop = await page.evaluate(`${WHAT_IS_AT}(${JSON.stringify(gap)})`)
        if (atTop !== 'the band') {
          failures.push(`[header band] ${where}: scrolled 150px, ${atTop} shows at the top`)
        }
        const toggle = page.getByRole('radiogroup', { name: 'Color theme' })
        if ((await toggle.count()) === 0) {
          failures.push(`[header band] ${where}: the theme toggle is missing`)
          continue
        }
        const box = await toggle.boundingBox()
        const covered = await page.evaluate(
          `(([x, y]) => !document.elementFromPoint(x, y)?.closest('[role=radiogroup]'))(${JSON.stringify(box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0])})`,
        )
        if (covered) failures.push(`[header band] ${where}: the pinned theme toggle is covered`)
      } catch (error) {
        const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
        failures.push(`[run failed] ${where}\n    ${message}`)
      } finally {
        await context.close()
      }
    }
  }
  return { failures, notes: [] }
}

// A field that needs a value gets a red border, and its message is hidden for screen readers,
// because the card's result line already says what is missing. Flagging must not change the
// card's height, or the cards stop lining up: Mantine adds room under a field with an error, and
// the result line's message is smaller text than the price it replaces.
async function scanFlagShift(browser: Browser, url: string): Promise<Scan> {
  const failures: string[] = []
  for (const width of WIDTHS) {
    const where = `flag shift, ${width}px`
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await page.waitForSelector('h1')
      const heights = async (): Promise<number[]> =>
        (await page
          .locator('.offer')
          .evaluateAll((cards) =>
            cards.map((card) => card.getBoundingClientRect().height),
          )) as number[]
      const before = await heights()
      await page.getByRole('textbox', { name: /Price/ }).first().fill('')
      await page.getByRole('textbox', { name: 'Diameter' }).first().fill('')
      await page.evaluate('document.activeElement?.blur()')
      const after = await heights()
      after.forEach((height, index) => {
        if (Math.abs(height - before[index]) > 1) {
          failures.push(
            `[flag shift] ${where}: card ${index + 1} went from ${Math.round(before[index])}px to ${Math.round(height)}px when its fields were flagged`,
          )
        }
      })
    } catch (error) {
      const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
      failures.push(`[run failed] ${where}\n    ${message}`)
    } finally {
      await context.close()
    }
  }
  return { failures, notes: [] }
}

// The longest values the inputs allow must keep each result line ("$0.1146 / in²   +28% vs best")
// on one line: a wrapped line moves the card. src/lib/format.ts shortens figures to budgets
// measured on a 320px phone, so this checks 320px too, then two common widths.
const LONG_VALUE_WIDTHS = [320, 375, 1280]
const EXTREMES = [
  { name: 'the highest price on the smallest pizza', price: '9999999.99', diameter: '0.01' },
  { name: 'the lowest price on the largest pizza', price: '0.01', diameter: '999.99' },
]

async function scanLongValues(browser: Browser, url: string): Promise<Scan> {
  const failures: string[] = []
  for (const width of LONG_VALUE_WIDTHS) {
    for (const extreme of EXTREMES) {
      const where = `long values, ${width}px, ${extreme.name}`
      const context = await browser.newContext({ viewport: { width, height: 900 } })
      try {
        const page = await context.newPage()
        await page.goto(url)
        await page.waitForSelector('h1')
        const lineHeight = (await page.locator('.offer-result').first().boundingBox())?.height ?? 0
        await page.getByRole('textbox', { name: /Price/ }).first().fill(extreme.price)
        await page.getByRole('textbox', { name: 'Diameter' }).first().fill(extreme.diameter)
        await page.evaluate('document.activeElement?.blur()')
        const lines = (await page.locator('.offer-result').evaluateAll((rows) =>
          rows.map((row) => ({
            text: row.textContent ?? '',
            height: row.getBoundingClientRect().height,
            spills: row.scrollWidth > row.clientWidth + 1,
          })),
        )) as { text: string; height: number; spills: boolean }[]
        for (const line of lines) {
          if (line.height > lineHeight + 1 || line.spills) {
            failures.push(
              `[long values] ${where}: "${line.text}" ${line.spills ? 'spills out of the card' : `takes ${Math.round(line.height)}px, not one line of ${Math.round(lineHeight)}px`}`,
            )
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
        failures.push(`[run failed] ${where}\n    ${message}`)
      } finally {
        await context.close()
      }
    }
  }
  return { failures, notes: [] }
}

async function main(): Promise<void> {
  const axeSource = await readFile(
    createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
    'utf8',
  )
  const server = await preview({ preview: { host: '127.0.0.1', open: false } })
  const url = server.resolvedUrls?.local[0]
  if (!url) throw new Error('The preview server did not start. Run `npm run build` first.')
  const browser = await chromium.launch({ channel: 'chrome' })
  const failures: string[] = []
  const notes: string[] = []
  let runs = 0

  try {
    for (const colorScheme of SCHEMES) {
      for (const width of WIDTHS) {
        for (const state of STATES) {
          const result = await scan(browser, axeSource, url, colorScheme, width, state)
          failures.push(...result.failures)
          notes.push(...result.notes)
          runs += 1
        }
      }
    }
    const motion = await scanReducedMotion(browser, url)
    failures.push(...motion.failures)
    runs += 1
    const focus = await scanFocusScroll(browser, url)
    failures.push(...focus.failures)
    runs += PINNED_CONTROLS.length
    const lock = await scanLockShift(browser, url)
    failures.push(...lock.failures)
    runs += WIDTHS.length
    const flag = await scanFlagShift(browser, url)
    failures.push(...flag.failures)
    runs += WIDTHS.length
    const band = await scanHeaderBand(browser, url)
    failures.push(...band.failures)
    runs += BAND_WIDTHS.length * BAND_CASES.length
    const long = await scanLongValues(browser, url)
    failures.push(...long.failures)
    runs += LONG_VALUE_WIDTHS.length * EXTREMES.length
    const kofi = await scanKofiFocus(browser, url)
    failures.push(...kofi.failures)
    notes.push(...kofi.notes)
    runs += KOFI_WIDTHS.length
  } finally {
    await browser.close()
    await server.close()
  }

  if (notes.length > 0) write(`Not failures, but worth a look:\n  ${notes.join('\n  ')}\n`)
  if (failures.length > 0) {
    write(`Found ${failures.length} problem(s) in ${runs} runs:\n`)
    for (const failure of failures) write(`${failure}\n`)
    process.exitCode = 1
    return
  }
  write(
    `No problems in ${runs} runs: axe at ${WIDTHS.join(', ')} px in light and dark, nothing moves with reduced motion, focusing a pinned control does not scroll the page, locking the deals switch or flagging an empty field moves nothing, the header band covers the top once scrolled, the longest values keep each result on one line, and Tab never leaves a focused field under Ko-fi's button.`,
  )
}

await main()
