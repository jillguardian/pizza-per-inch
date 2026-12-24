import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fillSitePlaceholders, SITE_DESCRIPTION, SITE_URL, sitemap } from './site'

describe('site', () => {
  it('fills in the address and the description wherever index.html asks for them', () => {
    const html = fillSitePlaceholders(
      '<link href="%SITE_URL%"><meta content="%SITE_DESCRIPTION%"><meta content="%SITE_URL%preview.png">',
    )

    expect(html).toBe(
      `<link href="${SITE_URL}"><meta content="${SITE_DESCRIPTION}"><meta content="${SITE_URL}preview.png">`,
    )
  })

  it('leaves no placeholder in the page that is built', () => {
    const filled = fillSitePlaceholders(readFileSync('index.html', 'utf8'))

    expect(filled).not.toMatch(/%SITE_[A-Z_]+%/)
  })

  it('keeps the structured data valid JSON once the description is in it', () => {
    const filled = fillSitePlaceholders(readFileSync('index.html', 'utf8'))
    const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(filled)

    const data = JSON.parse(block?.[1] ?? '')

    expect(data).toMatchObject({
      '@type': 'WebApplication',
      url: SITE_URL,
      description: SITE_DESCRIPTION,
    })
  })

  it('is a full https address that ends in a slash, so the preview image can be joined to it', () => {
    expect(SITE_URL).toMatch(/^https:\/\/[^/]+(\/.*)?\/$/)
  })

  it('lists the page in the sitemap, with the same address', () => {
    expect(sitemap()).toContain(`<loc>${SITE_URL}</loc>`)
  })
})
