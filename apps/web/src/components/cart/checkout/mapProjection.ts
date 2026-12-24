export const TILE_SIZE = 256
export const MIN_ZOOM = 10
export const MAX_ZOOM = 19

export type MapLayer = 'standard' | 'satellite'

export const DEFAULT_MAP_CENTER = { lat: 40.6175, lng: 43.965 }

export function getMapTileUrl(
  layer: MapLayer,
  zoom: number,
  wrappedX: number,
  ty: number,
): string {
  if (layer === 'satellite') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${wrappedX}`
  }
  return `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`
}

export function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * Math.pow(2, zoom)
}

export function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85, Math.min(85, lat))
  const sin = Math.sin((clamped * Math.PI) / 180)
  const y = 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)
  return y * TILE_SIZE * Math.pow(2, zoom)
}

export function worldXToLng(x: number, zoom: number): number {
  return (x / (TILE_SIZE * Math.pow(2, zoom))) * 360 - 180
}

export function worldYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / (TILE_SIZE * Math.pow(2, zoom))
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}
