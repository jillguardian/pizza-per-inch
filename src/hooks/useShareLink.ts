import { useEffect, useState } from 'react'
import { serializeSaved, type SavedComparison } from '../lib/saved'
import { shareLinkFromSaved } from '../lib/shareLink'

// The link to this comparison, made ahead of the click. Safari only lets a page copy or open the
// share sheet right after a click, and compressing first can take it past that, so the click must
// find the link ready. It is remade after each change (well under a millisecond for a typical
// comparison), and is null until the link for the current comparison is ready, or when the
// browser cannot compress (Safari before 16.4, Firefox before 113).
export function useShareLink(comparison: SavedComparison): string | null {
  const savedText = serializeSaved(comparison)
  const [made, setMade] = useState<{ savedText: string; link: string } | null>(null)

  useEffect(() => {
    let active = true
    shareLinkFromSaved(savedText, window.location.href).then(
      (link) => {
        if (active) setMade({ savedText, link })
      },
      () => {
        // No link to give: Share says it failed when clicked.
      },
    )
    return (): void => {
      active = false
    }
  }, [savedText])

  return made?.savedText === savedText ? made.link : null
}
