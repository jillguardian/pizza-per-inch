import { useEffect, useRef } from 'react'
import type { SavedComparison } from '../lib/saved'
import { readShared, sharedCode } from '../lib/shareLink'

// Hands over the comparison in a shared link: on load, and when a link is pasted into the address
// bar of the open page (only the "#" part changes then, so the page does not reload). It is given
// null for a link that cannot be opened. The "#" part is then removed from the address, so a
// reload or a bookmark shows the visitor's own comparison, not the link again.
export function useSharedLink(
  isCurrency: (code: string) => boolean,
  onShared: (shared: SavedComparison | null) => void,
): void {
  const latest = useRef(onShared)
  useEffect(() => {
    latest.current = onShared
  })

  useEffect(() => {
    // Strict mode runs this twice. The first run's result is dropped, and the "#" part is only
    // removed once a run delivers, so the second run can still read it.
    let active = true
    async function read(): Promise<void> {
      const code = sharedCode(window.location.hash)
      if (code === null) return
      const shared = await readShared(code, isCurrency)
      if (!active) return
      const { pathname, search } = window.location
      window.history.replaceState(window.history.state, '', pathname + search)
      latest.current(shared)
    }
    const onHashChange = (): void => void read()
    void read()
    window.addEventListener('hashchange', onHashChange)
    return (): void => {
      active = false
      window.removeEventListener('hashchange', onHashChange)
    }
  }, [isCurrency])
}
