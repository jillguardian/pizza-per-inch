# Pizza per inch

Compare pizza prices by cost per square inch (or cm²). Enter each pizza's diameter and price, and the app shows the cost per area and highlights the best value. Pizzas are drawn to scale so size differences are easy to see.

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/jillguardian)

## Features

- Round pizzas with name, diameter, price, and notes
- One currency per comparison, starting from where your device is, with three example offers priced to suit it, with a size unit (inches or cm) per pizza
- Best-value highlight
- Compact layout, to see more offers at once
- Remembers your comparison in this browser. It stays on your device: nothing is sent anywhere.
- Share a comparison with a link. The offers travel inside the link, and nothing is stored on a server.
- A preview card when a link to the page is shared in a chat or on social media
- Two floating tip buttons, for Ko-fi and GCash. Each opens a modal: Ko-fi's tip panel, or a GCash QR code. Nothing is loaded from Ko-fi until its button is used.

## Tech stack

- React 19 + TypeScript
- Mantine (UI components)
- Vite
- Vitest
- oxlint
- GitHub Pages, deployed with GitHub Actions

## Development

```sh
npm install
npm run dev      # http://127.0.0.1:5173/pizza-per-inch/
npm test
npm run lint
npm run build
```

## Deployment

Pushes to `main` run `.github/workflows/deploy.yml`, which tests, builds, and publishes to GitHub Pages. It can also be started by hand from the Actions tab ("Run workflow"), for example to redeploy after a failed run. In the repo settings, set Pages → Source to "GitHub Actions".

Pull requests run lint, tests, and build (`.github/workflows/ci.yml`).

## License

[MIT](LICENSE). The licenses of the packages the site includes are in `licenses.txt`, which the build writes and publishes with the site: <https://jillguardian.github.io/pizza-per-inch/licenses.txt>.
