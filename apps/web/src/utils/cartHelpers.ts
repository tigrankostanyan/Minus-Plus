export {
  MAX_CART_LINES,
  deductStockFromCart,
  getCartItemUnitPrice,
  getDefaultPack,
  getLineStockUnits,
  getMaxAddablePackQuantity,
  getStoredCartQuantity,
  getStoredCartStockUnits,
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
