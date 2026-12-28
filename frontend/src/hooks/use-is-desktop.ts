import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 64rem)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia?.(QUERY)
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

/** For layouts where hiding with CSS would leave two copies of the same control. */
export const useIsDesktop = () => useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? true)
