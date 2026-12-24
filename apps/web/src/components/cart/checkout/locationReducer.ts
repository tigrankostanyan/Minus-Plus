import type { OrderLocation } from '~/types/shop'

export interface MapPoint {
  lat: number
  lng: number
}

export interface AddressSuggestion {
  lat: number
  lng: number
  address: string
  seq: number
}

export interface CheckoutLocationState {
  location: OrderLocation | null
  draftPoint: MapPoint | null
  suggestion: AddressSuggestion | null
  resolvingSuggestion: boolean
  locating: boolean
  locationError: string | null
  latestSeq: number
}

export type CheckoutLocationAction =
  | { type: 'START_DRAFT'; point: MapPoint; seq: number }
  | { type: 'DRAFT_RESOLVING'; seq: number }
  | { type: 'SUGGESTION_RESOLVED'; lat: number; lng: number; address: string; seq: number }
  | { type: 'SUGGESTION_FAILED'; seq: number }
  | { type: 'CONFIRM_POINT'; location: OrderLocation; seq: number }
  | { type: 'CANCEL_DRAFT'; seq: number }
  | { type: 'START_GPS'; seq: number }
  | { type: 'GPS_SUCCESS'; location: OrderLocation; seq: number }
  | { type: 'GPS_ERROR'; error: string; seq: number }
  | { type: 'CLEAR_LOCATION'; seq: number }
  | { type: 'DISMISS_SUGGESTION' }

export function createInitialCheckoutLocationState(
  location: OrderLocation | null = null,
): CheckoutLocationState {
  return {
    location,
    draftPoint: null,
    suggestion: null,
    resolvingSuggestion: false,
    locating: false,
    locationError: null,
    latestSeq: 0,
  }
}

export function checkoutLocationReducer(
  state: CheckoutLocationState,
  action: CheckoutLocationAction,
): CheckoutLocationState {
  switch (action.type) {
    case 'START_DRAFT':
      return {
        ...state,
        draftPoint: action.point,
        suggestion: null,
        resolvingSuggestion: false,
        locating: false,
        locationError: null,
        latestSeq: action.seq,
      }

    case 'DRAFT_RESOLVING':
      if (action.seq !== state.latestSeq) return state
      return { ...state, resolvingSuggestion: true }

    case 'SUGGESTION_RESOLVED': {
      // Ignore stale or cancelled reverse-geocode replies.
      if (action.seq !== state.latestSeq) return state
      const matchesDraft =
        state.draftPoint &&
        state.draftPoint.lat === action.lat &&
        state.draftPoint.lng === action.lng
      const matchesConfirmed =
        state.location &&
        state.location.lat === action.lat &&
        state.location.lng === action.lng
      if (!matchesDraft && !matchesConfirmed) {
        return { ...state, resolvingSuggestion: false }
      }
      return {
        ...state,
        resolvingSuggestion: false,
        location: matchesConfirmed
          ? { ...state.location!, resolvedAddress: action.address }
          : state.location,
        suggestion: {
          lat: action.lat,
          lng: action.lng,
          address: action.address,
          seq: action.seq,
        },
      }
    }

    case 'SUGGESTION_FAILED':
      if (action.seq !== state.latestSeq) return state
      return { ...state, resolvingSuggestion: false }

    case 'CONFIRM_POINT': {
      const keepSuggestion =
        state.suggestion &&
        state.suggestion.lat === action.location.lat &&
        state.suggestion.lng === action.location.lng
          ? state.suggestion
          : null
      return {
        ...state,
        location: {
          ...action.location,
          ...(keepSuggestion && !action.location.resolvedAddress
            ? { resolvedAddress: keepSuggestion.address }
            : {}),
        },
        draftPoint: null,
        suggestion: keepSuggestion,
        resolvingSuggestion: false,
        locating: false,
        locationError: null,
        latestSeq: action.seq,
      }
    }

    case 'CANCEL_DRAFT': {
      // Preserve both any confirmed location and any suggestion belonging to it.
      const keepConfirmedSuggestion =
        state.suggestion &&
        state.location &&
        state.suggestion.lat === state.location.lat &&
        state.suggestion.lng === state.location.lng
          ? state.suggestion
          : null
      return {
        ...state,
        draftPoint: null,
        suggestion: keepConfirmedSuggestion,
        resolvingSuggestion: false,
        locating: false,
        latestSeq: action.seq,
      }
    }

    case 'START_GPS':
      return {
        ...state,
        locating: true,
        locationError: null,
        resolvingSuggestion: false,
        latestSeq: action.seq,
      }

    case 'GPS_SUCCESS':
      if (action.seq !== state.latestSeq) return state
      return {
        ...state,
        location: action.location,
        draftPoint: null,
        suggestion: action.location.resolvedAddress
          ? {
              lat: action.location.lat,
              lng: action.location.lng,
              address: action.location.resolvedAddress,
              seq: action.seq,
            }
          : null,
        resolvingSuggestion: false,
        locating: false,
        locationError: null,
      }

    case 'GPS_ERROR':
      if (action.seq !== state.latestSeq) return state
      // GPS failure/denial leaves existing confirmed location untouched.
      return {
        ...state,
        locating: false,
        locationError: action.error,
      }

    case 'CLEAR_LOCATION':
      return {
        ...state,
        location: null,
        draftPoint: null,
        suggestion: null,
        resolvingSuggestion: false,
        locating: false,
        locationError: null,
        latestSeq: action.seq,
      }

    case 'DISMISS_SUGGESTION':
      return { ...state, suggestion: null }

    default:
      return state
  }
}
