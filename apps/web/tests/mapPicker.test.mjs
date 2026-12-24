import test from 'node:test'
import assert from 'node:assert/strict'

import {
  MAX_ZOOM,
  getMapTileUrl,
  latToWorldY,
  lngToWorldX,
  worldXToLng,
  worldYToLat,
} from '../src/components/cart/checkout/mapProjection.ts'
import { buildGoogleMapsUrl } from '../src/utils/geolocation.ts'
import { getSafeMapsUrl } from '../src/utils/safeHtml.ts'

test('mapProjection supports zoom 19, satellite/OSM tile URLs, and accurate round-trip projection', () => {
  assert.equal(MAX_ZOOM, 19)
  assert.equal(
    getMapTileUrl('standard', 19, 326456, 197321),
    'https://tile.openstreetmap.org/19/326456/197321.png',
  )
  assert.equal(
    getMapTileUrl('satellite', 19, 326456, 197321),
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/197321/326456',
  )

  const lat = 40.668518
  const lng = 43.956406
  const roundTripLat = worldYToLat(latToWorldY(lat, MAX_ZOOM), MAX_ZOOM)
  const roundTripLng = worldXToLng(lngToWorldX(lng, MAX_ZOOM), MAX_ZOOM)
  assert.ok(Math.abs(roundTripLat - lat) < 1e-6)
  assert.ok(Math.abs(roundTripLng - lng) < 1e-6)
})

test('buildGoogleMapsUrl returns hybrid satellite pin URL accepted by getSafeMapsUrl', () => {
  const url = buildGoogleMapsUrl(40.668518, 43.956406)
  assert.equal(url, 'https://www.google.com/maps?q=40.668518,43.956406&t=h&z=18')
  assert.equal(getSafeMapsUrl(url, 40.668518, 43.956406), url)
})

test('getSafeMapsUrl falls back to exact coordinates when embedded URL coordinates are stale', () => {
  const stale = 'https://www.google.com/maps?q=40.6175,43.965&t=h&z=18'
  assert.equal(
    getSafeMapsUrl(stale, 40.668518, 43.956406),
    'https://www.google.com/maps?q=40.668518,43.956406',
  )
  const stalePlace =
    'https://www.google.com/maps/place/40.6175,43.965/@40.6175,43.965,17z/data=!3m1!1e3'
  assert.equal(
    getSafeMapsUrl(stalePlace, 40.668518, 43.956406),
    'https://www.google.com/maps?q=40.668518,43.956406',
  )
  const matching = 'https://www.google.com/maps?q=40.668518,43.956406&t=h&z=18'
  assert.equal(getSafeMapsUrl(matching, 40.668518, 43.956406), matching)
})
