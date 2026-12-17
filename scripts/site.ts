import type { Plugin } from 'vite'

// Where the site is, and how it describes itself to search engines and link previews. The one
// place the address is written down: `index.html` has %SITE_URL% and %SITE_DESCRIPTION% where they
// go, and the sitemap is made from the same address. With a custom domain, change SITE_URL.
export const SITE_URL = 'https://jillguardian.github.io/pizza-per-inch/'
export const SITE_DESCRIPTION =
  'Compare pizza prices by area. Enter each size and price, for single pizzas or bundles, and see the best value per square inch or cm².'

export function fillSitePlaceholders(html: string): string {
  return html.replaceAll('%SITE_URL%', SITE_URL).replaceAll('%SITE_DESCRIPTION%', SITE_DESCRIPTION)
}

export function sitemap(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}</loc>
  </url>
</urlset>
`
}

export function sitePlugin(): Plugin {
  return {
    name: 'site',
    transformIndexHtml: fillSitePlaceholders,
    generateBundle(): void {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
    },
  }
}
