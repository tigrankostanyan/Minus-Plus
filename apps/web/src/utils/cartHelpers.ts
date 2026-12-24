export {
  MAX_CART_LINES,
  deductStockFromCart,
  getCartItemUnitPrice,
  getCartLineKey,
  getDefaultPack,
  getEffectiveVariantStock,
  getLineStockUnits,
  getMaxAddablePackQuantity,
  getVariantProduct,
  getStoredCartQuantity,
  getStoredCartStockUnits,
  getVariantStockKey,
  hasOrderableProductPrice,
  isOrderablePrice,
  resolveProductVariant,
  type AddProductResult,
  type CartTotals,
} from '~/utils/cart/cartStock'

export {
  buildStoredCartPackQuantityMap,
  buildStoredCartQuantityMap,
  computeCartTotals,
  computeEffectiveCartLineQuantities,
  resolveCartItems,
  toStoredCartEntries,
} from '~/utils/cart/cartSelectors'

export {
  addMultipleProductsToStoredCart,
  addProductToStoredCart,
  removeProductFromStoredCart,
  updateStoredCartQuantity,
} from '~/utils/cart/cartMutations'
