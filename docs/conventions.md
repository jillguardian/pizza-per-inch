# Conventions

Rules for working in this repo, and why they exist. Add new ones here, not in `CLAUDE.md`.

## Dependencies

- **Pin exact versions** (no `^` or `~`). `.npmrc` sets `save-exact=true`, so `npm install <pkg>` pins automatically.
  _Why:_ upgrades happen on purpose, through reviewed Dependabot PRs, never by accident.
- **Keep `@types/node` on the same major as the Node version in the workflows** (`node-version` in `.github/workflows/`). Change them together.
  _Why:_ otherwise the type checker accepts Node APIs that don't exist in CI.
- **Pin GitHub Actions to a full commit SHA** with the version in a trailing comment (`uses: actions/checkout@<sha> # v7`). Dependabot updates both.
  _Why:_ tags can be moved, so a compromised action could change what runs in CI. A SHA can't.
- **Dependabot** opens weekly PRs for npm packages and GitHub Actions (`.github/dependabot.yml`). Merge them deliberately; CI must pass.
- **Vulnerability checks:**
  - PRs: a `dependency-review` job (GitHub's Dependency Review action) fails when a PR adds or changes a dependency with a known `high` or `critical` vulnerability.
  - Weekly: `npm audit --audit-level=high` (`audit.yml`) covers advisories published for dependencies that are already in the tree. Dependabot alerts do too.
    _Why:_ the PR check only looks at what the PR changes, so it can't fail because of an unrelated, newly published advisory and can safely be required. The weekly audit catches the rest.
- **Licenses:** every package the site ships (the production dependencies and what they depend on) must have a license on the list in `scripts/licenses.ts` (MIT, ISC, BSD, Apache-2.0, 0BSD, CC0). `npm run build` checks it and fails on any other, so a new dependency with, say, a GPL license is stopped until someone has read the license and added it to the list on purpose. The same step writes `dist/licenses.txt`, the notices that are published with the site.
  _Why:_ the MIT license and its relatives ask that their copyright notice travels with copies of the software, and the minifier removes the comments that used to carry it. Development tools are not shipped, so they are not checked.
- Before adding a dependency, check it earns its weight. Prefer the standard library or built-in browser APIs (e.g. `Intl`).

## Code

- **Format with Prettier** (`npm run format`). CI runs `npm run format:check` and fails on unformatted files. Settings are in `.prettierrc.json`: no semicolons, single quotes, 100 columns.
  _Why:_ formatting is decided by the tool, so reviews stay about the code.
- **Lint rules** live in `.oxlintrc.json`, and `npm run lint` fails on warnings (`--deny-warnings`). Beyond the defaults they ban `any`, non-null assertions (`!`), `@ts-ignore`-style comments, `console` and loose equality (`==`), and require `exhaustive-deps` in hooks and `import { type X }` for type-only imports. Fix the code instead of disabling a rule; if a rule really doesn't fit, change it in the config and say why in the PR.
  _Why:_ a warning that never fails the build gets ignored. oxlint has no rule against blanket `eslint-disable` comments, so reviews catch those.
- **Explicit return type on every function**, enforced by oxlint. React components return `ReactElement`.
  _Why:_ the type becomes part of the function's documented contract, and accidental return types can't leak.
- **Wrap component props in `Readonly<>`** (`props: Readonly<Props>`).
  _Why:_ components must never mutate their props.
  _Not enforced by a linter:_ oxlint has no rule for React props. The closest, `typescript/prefer-readonly-parameter-types`, needs type-aware linting and flags every function parameter, not only props. This stays a review item.
- **Keep `src/lib/` free of UI.** Pure logic only, so it is easy to test.
- **Coverage is measured on every PR, and a drop fails the `check` job.** `npm run coverage` runs the tests with V8 coverage (`@vitest/coverage-v8`) and fails when lines, statements or functions fall below 95%, or branches below 90% (set in `vite.config.ts`). CI prints the numbers in the job summary. Run it locally and open `coverage/index.html` to see which lines the tests miss.
  _Why Vitest's thresholds and not GitHub's coverage rule:_ the rule is in public preview, needs an owner-only setting and an upload step, while the thresholds work inside the job that is already required.
  _Keep the thresholds a little below what the tests reach:_ they should catch a drop, not fail on small changes. Raise them when coverage rises, and never lower them to get a PR through without saying why in the PR. `main.tsx`, tests and the test setup are not counted.
- **Colocate tests** next to the code they cover (`foo.ts` and `foo.test.ts`). Every module with logic or behavior has one; `main.tsx` and CSS are exempt.
- **Test behavior the way a user sees it**: Testing Library queries by role and label, `user-event` for interaction. Don't assert on class names or internals.

## Colors

- **Colors are chosen in `src/theme.ts` only**, as named tokens: text colors with a light and a dark value (`mutedText`, `bestValue`), and fills with one value and white text on them (`primary` and the rank colors). Components and styles use the names: Mantine's `c="dimmed"`, the rank palettes (`rank-1`, `rank-2`, `rank-3`, `rank-other`, handed out by `rankColor()`), or the CSS variable `--app-color-best-value`. Never write a hex value, a Mantine palette name (`green`) or a palette shade variable (`--mantine-color-green-6`) in a component or a stylesheet.
  _Why:_ one place decides the colors, so contrast can be checked once and a light and dark theme only needs the values changed there.
- **The test that finds stray colors reads the stylesheets too.** Vitest returns empty text for a `.css` file unless `test.css` is on, so `vite.config.ts` sets it, and a test fails if the stylesheets read back empty.
- **Every token needs a declared contrast** in `src/theme.test.ts`: text on each surface it sits on, or white text on the fill. Text needs 4.5:1 (WCAG AA), in light and in dark. A new text token fails the "left unchecked" test until it is declared, and a new fill is checked automatically.
- **The theme toggle** (light, dark, system) is Mantine's own color scheme. It saves the choice in `localStorage`, and a small script in `index.html` applies it before the page paints, so a saved "dark" does not flash light. That script repeats Mantine's storage key and attribute name, and a test fails if Mantine's differ.
- **How to add a color:**
  1. Add the token to `TEXT_TOKENS` (light and dark values) or `FILL_TOKENS` (one value) in `src/theme.ts`.
  2. Expose it: a Mantine palette in `theme.colors`, or a CSS variable in `cssVariablesResolver`.
  3. Declare its contrast pair in `src/theme.test.ts`.
- **Not covered:** the pizza drawings are artwork (`PizzaVisual.tsx`, and the header icon `PizzaSliceIcon.tsx`). The red remove button and the grey arrows use Mantine's own colors, are allowed by name in the test, and are checked by axe and by eye.
- **Mantine details** (9.8.x): `cssVariablesResolver` returns `{ variables, light, dark }`. Overriding Mantine's own `--mantine-color-dimmed` works, and it also fixes the description under inputs. A `color` prop on a filled component takes a palette name, so the rank colors are palettes of one shade.

## Saved data

- **The comparison is remembered in `localStorage`** under `pizza-per-inch:comparison`: the offers (with their pizzas), the currency and whether the visitor picked it, the price unit and the "Multi-pizza deals" checkbox. `src/lib/saved.ts` has the shape and the checks, and `src/lib/savedStorage.ts` reads and writes it. The theme is remembered separately, by Mantine.
- **Bump `SAVED_VERSION` when the saved shape changes** (a field added to, renamed in or retyped in `Offer`, `Pizza` or the comparison). Old data is then discarded, not migrated. Write a migration only if someone's saved work is worth keeping.
  _Why:_ a half-understood comparison is worse than a fresh one, and old data must never break the page.
- **Loading checks structure and types, not ranges.** The inputs can briefly hold values that are not final (a size of 0, say), and one of them must not throw away the whole comparison. Range checks belong to the input validation work. Any structural problem makes the whole comparison fall back to the defaults.
- **Two open tabs overwrite each other:** each keeps its own state and saves it on every change, and nothing reads the saved copy again after the first load, so the last tab to change anything wins. That is accepted for a one-person tool. Listening for the `storage` event would fix it, at the cost of merging.
- **Storage may be missing, blocked or full.** Reading failures mean "nothing saved", and a failed write is ignored. The page works either way.
- **Clear removes every offer** after a confirmation, and leaves the currency (if it was picked), price unit and deals setting alone, because those are preferences and not the comparison. The page then says "No offers yet" (it does the same when the last offer is removed by hand). The saved copy follows, because it is saved like any other change. The three example offers (see Currency) are for a first visit only, and there is no way back to them.
- **Share copies a link that opens the same comparison** (on a phone it opens the share sheet instead). The comparison travels after `#share=` in the link: the saved format, compressed (`deflate-raw`, built into browsers) and made link-safe. `src/lib/shareLink.ts` writes and reads it, with the same checks as saved data, so a cut-short, changed or other-version link is rejected whole and the visitor is told. A link that would unpack past 200 KB is not unpacked.
  _Why after `#`:_ browsers never send that part to the server, and there is no backend to keep a short code. The link is the comparison.
- **Opening a shared link asks before replacing your offers.** It opens straight away when there is nothing to lose: no offers, the examples (of any currency), or the same comparison. The `#share=` part is then removed from the address, so a reload shows your own comparison. A link pasted into the open page's address bar only changes the `#` part, so it is caught with `hashchange` (`src/hooks/useSharedLink.ts`).
- **Tests start with empty storage:** `src/test/setup.ts` clears `localStorage` after every test, so one test cannot leave a comparison for the next.

## Currency

- **The starting currency comes from where the device is, then from its language.** The time zone is looked at first (`Intl.Locale.getTimeZones()`, or the older `timeZones` property, lists the zones of a region), and the browser's language only when the time zone gives nothing. _Why:_ a language is a preference, not a place. An English browser reports `en-US` in Manila as well as in New York, so going by language alone gave US dollars to everyone who reads English.
- **A browser with neither goes by language,** as it did before. Browsers have no API from a region to a currency, so the list of regions in `src/lib/currencies.ts` is written by hand. A region that is not in it gets USD.
- **To add a region,** add it to that list. The tests check that its currency is one the browser can format, that its time zones find it again, and that no time zone is shared by two regions with different currencies.
- **A first visit starts with three example offers, priced for that currency:** a small (10"), a medium (12") and a large (16") pizza, ranked large, medium, small so every rank colour shows. `src/lib/examples.ts` has a table of prices per currency, with a row for every currency the app can detect, and a currency without a row gets the US dollar prices. The prices are rough local price levels, not exchange rates. A test fails when a detectable currency has no row, or a row ranks in the wrong order.
- **Only a currency the visitor picked is kept.** The saved data says whether it was picked (`currencyChosen`). Until then the currency follows the device on every visit, and Clear leaves it that way. Opening a shared link counts as picking, because the prices in it are in that currency.
  _Why:_ the detected currency used to be saved like a pick, so a wrong guess stuck, and only clearing the site data got rid of it.
- **Data saved before the flag existed has no `currencyChosen`,** and is read as "not picked". The offers are kept and the currency is forgotten once. The version is not bumped for this: the field is optional when reading, so nothing is thrown away, and old shared links still open.

## Tip jar

- **Two floating buttons, Ko-fi and GCash, sit one above the other at the bottom left** (`src/components/TipButtons.tsx`). Each opens a modal. There is no payment code in the app: Ko-fi's modal holds Ko-fi's own embed of the tip page, and GCash's holds a picture of a QR code.
- **Nothing is requested from Ko-fi until its button is used.** The frame is only put on the page while the modal is open, so a visit that never tips loads nothing from Ko-fi, and the README says so. This replaced Ko-fi's floating widget, which loaded a script, styles and a font on every visit and needed code to name its frames and to move around them.
- **The GCash QR code is a cropped image of the QR square only** (`src/assets/gcash-qr.png`). The screenshot it came from also shows a phone number and an ID: crop those off before a new image is committed, because the repo is public and its history is permanent. The masked account name that GCash shows is the only detail of the account that is in the modal, as text, so a tipper can tell it is the right account. The image keeps a white margin in dark mode too, because a QR code is read by contrast.
- **Both buttons are white in light and dark, with black text and the service's own logo** (`src/assets/kofi-logo.png`, `gcash-logo.svg`). The logos are drawn for a white background and are not part of the theme, like the pizza drawings. Neither button has a color token.
- **The page keeps room for the buttons** (`--tip-clearance` in `TipButtons.css`): the last card stops above them, and `scroll-padding-bottom` scrolls a focused field clear of them, like `scroll-padding-top` for the pinned bar. `npm run a11y` tabs through the busy page to the buttons and fails if a focused field ends up under them.
- **`npm run a11y` also runs axe with each modal open.** Ko-fi's frame is blocked for that run (it needs the network, and axe cannot see inside it), so it checks that the frame is there with a title. The content of Ko-fi's panel is checked by hand.
- **Mantine's modal close button has no name,** so both modals set `closeButtonProps` to name it "Close". A new modal needs the same.

## Pizza drawings

- **The pizzas on the cards are drawn in the browser** (`PizzaVisual.tsx`), as SVG shapes from the pizza's size, so they scale and change as you type. They are flat colors with no outline, so they look right on a light and on a dark card, and their colors are not in the theme.
- **Each pizza has its own toppings, and keeps them.** `src/lib/toppings.ts` makes the layout from a seed, which the card builds from the offer id and the pizza id. The same seed always gives the same pizza, so a pizza looks the same after an edit, a reload or a shared link. "Random" here never means different on every render: that would reshuffle the toppings as you type.
- **The toppings sit on a pattern, not at random spots:** rings on a round pizza, rows offset by half a piece on a rectangle. The seed changes the angle, how many pieces there are, their sizes and kinds (pepperoni, olives, pepper rings, mushrooms). That is why they cannot overlap or leave the cheese at any size, and the tests check it for many seeds. Changing the pattern changes how every saved pizza looks.
- **The favicon and the header icon are one design in two places:** a slice of pepperoni pizza. The favicon (`public/favicon.svg`) and the header icon are two copies of the same drawing, and a test fails if they drift apart. The link preview image is a different picture (see Search and link previews).

## Search and link previews

- **The site's address and description are written once, in `scripts/site.ts`.** `index.html` has `%SITE_URL%` and `%SITE_DESCRIPTION%` where the canonical link, the Open Graph and Twitter tags and the structured data need them, and a Vite plugin fills them in at build time. The same plugin writes `sitemap.xml` from the address. With a custom domain, change `SITE_URL` (and `base` in `vite.config.ts`) and nothing else.
  _Why absolute:_ link previews and canonical links need a full address, and the page lives under a path (`/pizza-per-inch/`), so a root-relative one would point at the wrong place.
- **There is no `robots.txt`.** Crawlers only read it at the root of a domain, and the site is a path on `github.io`. A missing one does not lower the Lighthouse SEO score.
- **`#root` holds the heading and intro as plain text** in the HTML that is served. Crawlers that do not run scripts read it, and React replaces it when the app mounts.
- **`public/preview.png` is the image shown in link previews** (2400×1260, twice the usual 1200×630, so it stays sharp on high-density screens). It is drawn outside the repo, flat and simplified, and shows only what the page is for: the three example offers, each with its rank, size, price and price per inch, and the page's own pizza drawing, scaled up and peeking up from the bottom edge. They stand like a podium, second, first and third, so the biggest is in the middle and the picture is balanced, and the best one wears a crown. The gaps between the pizzas are equal, because their widths differ. The pizzas are copied from the page, so they keep the spacing that was tuned there. The app's name and tagline are at the top left, with the red bar. There are no inputs or controls. The prices are the example offers' prices in PHP. "Per inch" in the image means per square inch, to match the app's name; the figures are the same ones the page shows as "/ in²". Redo it when the page's look, the pizza drawings or the example offers change, and keep the 1.91:1 shape that link previews expect. Chat apps and social sites cache previews, so a new image can take a while to show.

## Accessibility

- **`npm run a11y` runs axe in real Chrome** against the production build, at 375, 768 and 1280px, in light and dark, on the example offers, on a busy page (bundle controls on, four ranked offers, sorted) and with compact layout. It fails on any WCAG 2.x A/AA or best-practice violation, on an error thrown by the page, and on a run that could not finish. axe's "incomplete" results (checks it could not decide) are printed as notes, not failures. CI runs it as the `accessibility` job.
  _Why real Chrome:_ jsdom has no layout, so it cannot measure color contrast. The check also covers names, labels and roles on the whole page.
- **One more run asks Chrome for reduced motion** and fails if any element still has a transition or an animation. `src/App.css` switches them all off under `prefers-reduced-motion: reduce`, because Mantine's own `respectReducedMotion` setting (on in `theme.ts`) only reaches its pop-in components, not its plain CSS fades.
- **Chrome must be installed** to run it (it uses `channel: 'chrome'`, so no browser is downloaded). GitHub's Ubuntu runners have it.
- **Focusing a pinned control must not scroll the page.** `html` has a `scroll-padding-top` so a field that gets keyboard focus is scrolled clear of the pinned bar. The pinned controls (`.toolbar-actions` and `.page-actions`) already sit at the top of the screen, which is inside that padded zone, so they get a negative `scroll-margin-top` of the same size. Without it, a click or a Tab onto them scrolls the page. A last run of `npm run a11y` focuses each pinned control on a scrolled page and fails if the page moves. A new pinned control must sit inside one of those two elements, or get the same margin.
- **Add a state** to `scripts/check-a11y.ts` when a new screen or control appears that the busy page does not show.
- **Still manual:** axe finds only part of the problems. Keyboard-only use and a screen reader pass (VoiceOver) are checked by hand. The tests check where focus lands and what is announced.
- **Dev dependencies:** `axe-core` (MPL-2.0) and `playwright-core` (Apache-2.0) are used only by this check and are never shipped with the site.

## Screen sizes

Layouts are checked by hand in a real browser at these widths (jsdom can't lay out a page, so the tests don't cover them). Below 320px nothing is promised.

| Size    | Width         | Checked at | Toolbar                                                                                                                                                                                                                                                           |
| ------- | ------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile  | 320–767px     | 320, 375   | Currency and price unit share a row at full width. The pinned bar is the second row: Add offer (icon and text), then Sort, Share and Clear as icons only, Share and Clear at the right. The deals switch has the third row, at the left, with its label after it. |
| Tablet  | 768–1023px    | 768        | The selects share the first row with Share and Clear at the right end. The second row has the pinned add and sort buttons (icon and text) on the left and the deals switch at the right edge, with its label before it.                                           |
| Desktop | 1024px and up | 1024, 1280 | The selects keep a natural width and Share and Clear are at the right end of their row. The second row has the pinned add and sort buttons on the left and the deals switch at the right edge, under Clear.                                                       |

- The layout breakpoints are `48em` (768px) and `64em` (1024px). Media queries can't read CSS variables, so the values are repeated in `App.css` and `Toolbar.css`; change them together. `Toolbar.tsx` repeats the 48em one too (`PHONE`): below it Share and Clear are rendered among the pinned buttons, and above it in the settings row. They are rendered in one place only, so there is never a second set hidden in the page.
- **A button whose label changes for a moment (Share's "Copied") keeps its width:** all its labels are stacked in one grid cell, the hidden ones invisible but taking room, so nothing beside it moves.
- **The deals switch stays on the second row** (the third on a phone), and is not moved into the settings row. At tablet width the selects and Clear already fill that row, so it would sit in two places depending on width, which is the complexity Clear needed. From 768px its label is before the switch, so the switch itself stays at the right edge in either state.
- **The deals switch never changes the page's height.** While an offer has several pizzas it is on and greyed, and "(in use)" is added to its label (hidden from screen readers, who hear the sentence "An offer has several pizzas." as its description instead). A helper line under it moved every card by 20px on a phone and pulled the control 10px off line on tablet and desktop.
- **"Compact layout" sits above the deals switch, and the two are one under the other at every width,** so adding "(in use)" to the deals label can never make them wrap onto another line. The setting is not saved or shared: the cards start in full on every visit. A compact card hides the picture and Notes, and keeps everything that can be typed (name, price, shape, sizes, quantity, the bundle buttons), the result and the rank tag. For an offer with several pizzas the arrows stay, because they are the only way to another pizza.
- **A card's result line never wraps.** The price per area and the difference from the best offer share one line, so `src/lib/format.ts` shortens a figure only when it would not fit: three significant digits with a word for large numbers ("$12.7M", "+14.2B%"), significant digits for tiny prices ("$0.000123"), and scientific notation as the last resort. The budgets (9 characters for the price, 7 for the percentage) were measured on a 320px phone. A shortened figure keeps the full one as its tooltip, and a screen reader hears the full one (`FigureText`). The inputs also refuse prices above 9,999,999.99 and sizes above 999.99. `npm run a11y` fills in the most extreme values those limits allow and fails if a result line wraps or spills.
  _Why:_ a long number used to wrap the line and move the card, and a tiny one read as "$0.0000".
- Design for 375px first, and make sure nothing scrolls sideways at 320px.
- Only the add and sort buttons (and Share and Clear, on a phone) are pinned. Settings are chosen once, so they scroll away.
  _Why:_ a tall pinned toolbar takes too much of a phone screen.
- **From 768px a page-coloured band covers the top of the screen once the page is scrolled** (`.header-band` in `App.css`), so the pinned links never float over the text scrolling past them. It fades in over the first 1rem of scroll, because the title sits where it would be at the top of the page. It uses scroll-driven animations: a browser without them, or a visitor who asked for reduced motion, gets no band and keeps the small background behind the pinned links. Layers, bottom to top: the cards, the strip behind the pinned buttons (10), the settings and the deals switch (11), the band (12), the pinned buttons (13), the pinned links (14). `npm run a11y` checks that the band covers the top once scrolled and that the title and the pinned toggle stay reachable.

## Structure

Files are grouped by type (`lib/`, `components/`) while the app is small. When a second feature arrives (for example sharing or persistence), group by feature instead: `src/features/<feature>/{components,lib}`, with shared code in `src/shared/`.

### Splitting types and constants

Keep types and constants next to the code that uses them. Split only when one of these happens:

- The file passes roughly 150–200 lines, or mixes unrelated concerns.
- Several modules share the same types or constants, or two modules import each other.

When splitting:

- Turn the file into a folder (for example `lib/pizza/{types,area,ranking}.ts`) with an `index.ts`, so existing imports keep working.
- Name files by domain, not `constants.ts` or `utils.ts`, which become dumping grounds.
- A component's props type always stays in the component's file.

## Git

- **Commit format:** `Prefix: Short imperative summary`, for example `Fix: Grid column overflow`.
  Prefixes: `Feat`, `Fix`, `Refactor`, `Docs`, `Test`, `Upgrade`, `Chore`. Don't repeat the prefix verb in the summary (`Upgrade: React to 19`, not `Upgrade: Upgrade React`).
- **Merging:** PRs are squash-merged (the only method the repo allows), so `main` gets one commit per PR. Its subject is the PR title, with `(#<PR number>)` added by GitHub. PR titles therefore follow the same `Prefix: Summary` format.
- **Issue references:** every PR names its issue in the description: `Closes #12` when it finishes it (so the issue closes on merge), `Refs #12` when it is one part of it. Keep issue numbers out of commit subjects and PR titles.
  _Why:_ GitHub appends the PR number to the squashed subject, so an issue number there would look like a second PR link.
  - _Exempt:_ Dependabot PRs, and the rare PR with the `no-issue` label and a line `No issue: <why>` in the description, for example a typo. Whether a change deserves this is a judgement for the author and the reviewer: CI only checks that the label and the reason are there, and a change to behavior should have an issue.
- Commits inside a branch may carry `Refs #12` in the body. The squash folds them into one commit, so this mainly helps reviewers.
- **Branches:** `<type>/<issue-number>-<short-description>`, for example `feat/16-rank-pizzas` or `fix/5-validate-inputs`.
  - `<type>` is the lowercase commit prefix (`feat`, `fix`, `refactor`, `docs`, `test`, `upgrade`, `chore`).
  - The description is a few lowercase words joined by hyphens, under about 40 characters in total.
  - Work without an issue drops the number (`chore/bump-node`).
  - One topic per branch and PR. Branches are deleted on merge.
    _Why the issue number:_ branch names don't reach `main` after a squash, so it can't be mistaken for the PR link, and it makes the branch easy to trace back to its issue.
- **Rebase, don't merge.** Pull with `--rebase`. Rebasing a pushed branch needs `--force-with-lease`, never plain `--force`.
- **Pull requests** use `.github/pull_request_template.md`. CI must pass and conversations must be resolved before merging.
- **Dependabot** commits use the `Upgrade` prefix to match this format.

### Enforcement

- **CI** (`ci.yml`, the `check` job) checks the PR title and every commit subject in the PR with `scripts/check-subject.sh`, and that the PR description names an issue (or is exempt) with `scripts/check-pr-issue.sh`. It re-runs when the title or the description is edited. Adding a label does not re-run it, so add the `No issue:` line after the label. Maximum length is 100 characters, which leaves room for Dependabot's longer titles and the `(#N)` GitHub appends.
- **Local hook (optional):** `git config core.hooksPath .githooks` runs the same check on every commit message. `fixup!` and `squash!` commits are allowed locally for `git rebase --autosquash`, but CI rejects them, so squash them before pushing.
- A `git revert` message (`Revert "..."`) doesn't match the format. Reword it before pushing.
- Commits already on `main` from before this rule (the first Dependabot PRs) keep their old `Build(deps)` subjects.
- Not checked automatically: repeating the prefix verb in the summary (`Upgrade: Upgrade React`). That stays a review item.
