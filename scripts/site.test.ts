import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { describe, expect, it, vi } from 'vitest'
import { fillSitePlaceholders, SITE_DESCRIPTION, SITE_URL, sitemap, sitePlugin } from './site'

const filledPage = (): string => fillSitePlaceholders(readFileSync('index.html', 'utf8'))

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
    expect(filledPage()).not.toMatch(/%SITE_[A-Z_]+%/)
  })

  it('keeps the structured data valid JSON once the description is in it', () => {
    const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(filledPage())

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

  describe('as a Vite plugin', () => {
    const plugin = sitePlugin() as Required<Pick<Plugin, 'transformIndexHtml' | 'generateBundle'>>

    it('fills the placeholders in the page', () => {
      const transform = plugin.transformIndexHtml as (html: string) => string

      expect(transform('<link href="%SITE_URL%">')).toBe(`<link href="${SITE_URL}">`)
    })

    it('adds sitemap.xml to the files that are built', () => {
      const emitFile = vi.fn()
      const generate = plugin.generateBundle as (this: { emitFile: typeof emitFile }) => void

      generate.call({ emitFile })

      expect(emitFile).toHaveBeenCalledWith({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: sitemap(),
      })
    })
  })
})
