# Pizza per inch

Static React/TypeScript app that compares pizza prices per area. No backend.

## Commands

- `npm run dev`: dev server at `/pizza-per-inch/`
- `npm test`: Vitest
- `npm run lint`: oxlint
- `npm run format`: Prettier (`format:check` runs in CI)
- `npm run build`: type-check and production build
- `npm audit --audit-level=high`: vulnerability check (also runs in CI)

## Structure

- `src/lib/`: pure logic with colocated tests: `pizza.ts` (one pizza: sizes, shape, area), `offer.ts` (an offer's price per area and ranking), `currencies.ts`
- `src/components/`: React components, built with Mantine (`PizzaVisual.tsx` is plain SVG drawn to scale)
- `src/test/`: test setup (jsdom polyfills for Mantine) and `renderWithMantine`, which component tests must use
- `src/hooks/`: React hooks, with colocated tests: `useComparison.ts` holds the comparison being built (offers, currency, price unit, deals) and saves it
- `src/App.tsx`: page layout and wiring (focus, announcements, shared links)

## Conventions

@docs/conventions.md

## Gotchas

- `vite.config.ts` sets `base: '/pizza-per-inch/'` for GitHub Pages. Rename it together with the repo, or assets will 404.
- An offer is one price for one or more pizzas, and offers are what get ranked. Compared offers share one currency. Each pizza has its own size unit; areas are converted to a common unit to compare. Mixing currencies is out of scope.

## Decisions (v1)

- Round pizzas only
- No backend: the comparison is saved in the visitor's browser (`localStorage`) and shared by a link that carries it after `#`
- Currencies come from `Intl.supportedValuesOf`
- UI built with Mantine (`NativeSelect` for dropdowns: simpler to test and native on phones)
- Enhancements are tracked as GitHub issues.
