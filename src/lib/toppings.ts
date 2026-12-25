// What goes on a drawn pizza, and where. Pieces sit on a regular pattern, so they are spread evenly
// at every size, and a seed changes the pattern's details (the angle, how many pieces, their sizes,
// how the rows are offset). The same seed always gives the same pizza, so a pizza keeps its look
// when it is edited, reloaded or shared. Nothing is random in the sense of changing from one
// render to the next.

export type ToppingKind = 'pepperoni' | 'olive' | 'pepper' | 'mushroom'

// Every kind fits inside a circle of radius r around (x, y), however it is turned.
export interface Topping {
  kind: ToppingKind
  x: number
  y: number
  r: number
  // How far a mushroom is turned, in degrees. The round kinds ignore it.
  turn: number
}

export interface PizzaLayout {
  // How thick the crust is, in pixels.
  crust: number
  toppings: Topping[]
}

// A seed that is too big, negative or not a number would break the formulas below, so it is
// reduced to a small whole number first. Ids come from saved data and shared links, which accept
// any positive whole number.
function usable(seed: number): number {
  return Number.isFinite(seed) ? Math.abs(seed) % 65521 : 0
}

// A fixed number between 0 and 1 for each seed, piece and kind of variation.
function unit(seed: number, piece: number, kind: number): number {
  const noise = Math.sin(seed * 74.7 + piece * 127.1 + kind * 311.7) * 43758.5453
  return noise - Math.floor(noise)
}

// The same, between -1 and 1.
function signed(seed: number, piece: number, kind: number): number {
  return unit(seed, piece, kind) * 2 - 1
}

// One of the values, picked by the seed.
function pick(seed: number, kind: number, values: number[]): number {
  return values[Math.min(values.length - 1, Math.floor(unit(seed, 0, kind) * values.length))]
}

// The seed also picks the style of the pizza: all pepperoni, pepperoni and olives, vegetables, or a mix.
function kindFor(seed: number, piece: number): ToppingKind {
  const style = pick(seed, 40, [0, 1, 2, 3])
  const draw = unit(seed, piece, 41)
  if (style === 0) return 'pepperoni'
  if (style === 1) return draw < 0.7 ? 'pepperoni' : 'olive'
  if (style === 2) return draw < 0.35 ? 'olive' : draw < 0.7 ? 'pepper' : 'mushroom'
  if (draw < 0.4) return 'pepperoni'
  return draw < 0.6 ? 'olive' : draw < 0.8 ? 'pepper' : 'mushroom'
}

function toppingAt(seed: number, piece: number, x: number, y: number, r: number): Topping {
  return { kind: kindFor(seed, piece), x, y, r, turn: unit(seed, piece, 42) * 360 }
}

interface Ring {
  pieces: number
  // Distance from the middle, and piece size, as a share of the cheese radius.
  distance: number
  size: number
}

function ringsFor(sizePx: number, seed: number): Ring[] {
  if (sizePx >= 110) {
    return [
      { pieces: pick(seed, 10, [2, 3]), distance: 0.27, size: 0.15 },
      { pieces: pick(seed, 11, [6, 7, 8]), distance: 0.68, size: 0.13 },
    ]
  }
  if (sizePx >= 56) {
    return [
      { pieces: 1, distance: 0, size: 0.18 },
      { pieces: pick(seed, 12, [5, 6, 7]), distance: 0.6, size: 0.16 },
    ]
  }
  return [{ pieces: sizePx < 30 ? 3 : pick(seed, 13, [3, 4]), distance: 0.5, size: 0.19 }]
}

export function roundLayout(sizePx: number, rawSeed: number): PizzaLayout {
  const seed = usable(rawSeed)
  const crust = Math.min(14, Math.max(2, sizePx * 0.1))
  const center = sizePx / 2
  const cheeseRadius = center - 0.5 - crust
  let piece = 0
  const toppings = ringsFor(sizePx, seed).flatMap(({ pieces, distance, size }, ring) => {
    const turn = unit(seed, ring, 20) * 360
    return Array.from({ length: pieces }, (_, k) => {
      const angle = ((turn + (k / pieces) * 360 + signed(seed, piece, 1) * 5) * Math.PI) / 180
      const from = distance * cheeseRadius * (1 + signed(seed, piece, 2) * 0.05)
      const r = size * cheeseRadius * (1 + signed(seed, piece, 3) * 0.28)
      const at = toppingAt(
        seed,
        piece,
        center + Math.cos(angle) * from,
        center + Math.sin(angle) * from,
        r,
      )
      piece++
      return at
    })
  })
  return { crust, toppings }
}

export function rectangleLayout(widthPx: number, lengthPx: number, rawSeed: number): PizzaLayout {
  const seed = usable(rawSeed)
  const short = Math.min(widthPx, lengthPx)
  const crust = Math.min(9, Math.max(2, short * 0.075))
  const cheeseWidth = widthPx - 2 * crust
  const cheeseLength = lengthPx - 2 * crust
  const cell = Math.max(short * (0.25 + unit(seed, 0, 30) * 0.06), 14)
  const columns = Math.max(1, Math.round(cheeseWidth / cell))
  const rows = Math.max(1, Math.round(cheeseLength / cell))
  const cellWidth = cheeseWidth / columns
  const cellLength = cheeseLength / rows
  // Which rows are shifted, and whether the pizza is mirrored, also depend on the seed.
  const firstShifted = pick(seed, 31, [0, 1])
  const mirrored = pick(seed, 32, [0, 1]) === 1

  let piece = 0
  const toppings = Array.from({ length: rows }, (_, row) => {
    // Every other row is shifted half a cell, as the pieces are on a real pizza, and has one fewer.
    const shifted = rows > 1 && columns > 1 && (row + firstShifted) % 2 === 1
    return Array.from({ length: shifted ? columns - 1 : columns }, (_, column) => {
      const roomX = cellWidth / 2
      const roomY = cellLength / 2
      const r = Math.min(
        Math.max(1.3, Math.min(cellWidth, cellLength) * (0.3 + signed(seed, piece, 3) * 0.06)),
        Math.min(roomX, roomY) - 0.5,
      )
      const across =
        crust +
        (column + (shifted ? 1 : 0.5)) * cellWidth +
        signed(seed, piece, 1) * Math.max(0, roomX - r - 1) * 0.4
      const y =
        crust + (row + 0.5) * cellLength + signed(seed, piece, 2) * Math.max(0, roomY - r - 1) * 0.4
      const at = toppingAt(seed, piece, mirrored ? widthPx - across : across, y, r)
      piece++
      return at
    })
  }).flat()
  return { crust, toppings }
}
