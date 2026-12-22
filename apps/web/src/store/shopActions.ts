import { createCartActions, type ShopActionsDeps } from './shopCartActions'
import { createCatalogActions } from './shopCatalogActions'
import type { ShopActions } from './shopTypes'

export type { ShopActionsDeps }

export function createShopActions(deps: ShopActionsDeps): ShopActions {
  return {
    ...createCartActions(deps),
    ...createCatalogActions(deps),
  }
}
