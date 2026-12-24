export interface EarlySearchSnapshot {
  value: string
  focused: boolean
  selectionStart: number | null
}

type EarlySearchWindow = Window & {
  __pmEarlySearch?: EarlySearchSnapshot
  __pmEarlySearchCleanup?: () => void
}

export function consumeEarlySearch(
  win: EarlySearchWindow | undefined,
  domInput?: { value: string; focused: boolean } | null,
): EarlySearchSnapshot | null {
  if (win) {
    win.__pmEarlySearchCleanup?.()
    const captured = win.__pmEarlySearch
    if (captured !== undefined) {
      delete win.__pmEarlySearch
      if (typeof captured?.value === 'string' && captured.value.length > 0) {
        return {
          value: captured.value,
          focused: Boolean(captured.focused || domInput?.focused),
          selectionStart:
            typeof captured.selectionStart === 'number' ? captured.selectionStart : null,
        }
      }
    }
  }

  if (domInput && domInput.value.length > 0) {
    return {
      value: domInput.value,
      focused: domInput.focused,
      selectionStart: domInput.value.length,
    }
  }

  return null
}

export function hasSearchRouteChanged(
  prev: { pathname: string; urlCategory: string; urlQuery: string },
  next: { pathname: string; urlCategory: string; urlQuery: string },
): boolean {
  return (
    prev.pathname !== next.pathname ||
    prev.urlCategory !== next.urlCategory ||
    prev.urlQuery !== next.urlQuery
  )
}
