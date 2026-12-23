const AppError = require("../../utils/appError");
const {
  getDefaultPack,
  getPackPrice,
  getPackStockUnits,
  filterCompatiblePackOptions,
} = require("../../utils/packPrice");
const { resolveRegularPrice } = require("../../utils/pricing");
const { isValidArmenianPhone } = require("../../utils/phone");
const DB = require("../../models");
const { Product, Deal } = DB.models;
const { Op } = DB.Sequelize;
const {
  CHECKOUT_PAYMENT_METHODS,
  MAX_ORDER_ITEMS,
  MAX_ITEM_QTY,
} = require("./constants");
const { sanitizeMapsUrl } = require("./delivery");
const { parseStrictPositiveInt } = require("./idempotency");

function validateCheckoutInput(body) {
  const customerName = String(body?.customerName ?? body?.full_name ?? "").trim();
  const phone = String(body?.phone ?? body?.phone_number ?? "").trim().replace(/\s+/g, "");
  const address = String(body?.address ?? "").trim();
  const rawDeliveryDistrict =
    typeof body?.deliveryDistrict === "string"
      ? body.deliveryDistrict.trim().slice(0, 100)
      : "";
  const rawPayment = body?.payment ?? body?.payment_method;
  let payment = "cash";
  if (rawPayment !== undefined && rawPayment !== null && String(rawPayment).trim() !== "") {
    const normalizedPayment = String(rawPayment).trim().toLowerCase();
    if (!CHECKOUT_PAYMENT_METHODS.includes(normalizedPayment)) {
      throw new AppError("Անվավեր վճարման եղանակ", 400);
    }
    payment = normalizedPayment;
  }
  const notes =
    typeof body?.notes === "string" ? body.notes.trim().slice(0, 500) || null : null;
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (!customerName || customerName.length < 2 || customerName.length > 150) {
    throw new AppError("Անուն Ազգանունը պարտադիր է (2-150 նիշ)", 400);
  }
  if (
    phone.length > 50 ||
    !isValidArmenianPhone(phone, { allowEmpty: false })
  ) {
    throw new AppError(
      "Մուտքագրեք վավեր հեռախոսահամար (օր.՝ 091234567 կամ +374 91 234567)",
      400,
    );
  }
  if (!address || address.length < 4 || address.length > 500) {
    throw new AppError("Առաքման հասցեն պարտադիր է (առնվազն 4 նիշ)", 400);
  }
  if (rawItems.length === 0) {
    throw new AppError("Զամբյուղը դատարկ է", 400);
  }
  if (rawItems.length > MAX_ORDER_ITEMS) {
    throw new AppError(`Պատվերում ապրանքների առավելագույն քանակը ${MAX_ORDER_ITEMS} է`, 400);
  }

  return {
    customerName,
    phone,
    address,
    rawDeliveryDistrict,
    payment,
    notes,
    rawItems,
  };
}

function parseOrderLocation(body) {
  const loc = body?.location && typeof body.location === "object" ? body.location : null;
  const rawLat = loc ? Number(loc.lat) : NaN;
  const rawLng = loc ? Number(loc.lng) : NaN;
  const rawAcc = loc ? Number(loc.accuracy) : NaN;
  return {
    locationLat: Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : null,
    locationLng: Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180 ? rawLng : null,
    locationAccuracy:
      Number.isFinite(rawAcc) && rawAcc >= 0 ? Math.min(100000, Math.round(rawAcc)) : null,
    locationMapsUrl: sanitizeMapsUrl(loc?.mapsUrl),
    locationResolvedAddress: loc?.resolvedAddress
      ? String(loc.resolvedAddress).trim().slice(0, 500)
      : null,
  };
}

function parseExpectedUnitPrice(value) {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

async function resolveAndLockOrderItems(rawItems, t) {
  const parsedRaw = [];
  const numericIds = new Set();
  const skuSet = new Set();
  for (const raw of rawItems) {
    const qty = parseStrictPositiveInt(raw?.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_ITEM_QTY) {
      throw new AppError("Ապրանքի քանակը սխալ է", 400);
    }
    const idOrSku = String(raw?.productId ?? raw?.sku ?? raw?.id ?? "").trim();
    if (!idOrSku) throw new AppError("Անվավեր ապրանք պատվերում", 400);

    const numeric = Number(idOrSku);
    const isNumericId = Number.isInteger(numeric) && numeric > 0;
    if (isNumericId) numericIds.add(numeric);
    skuSet.add(idOrSku);

    parsedRaw.push({
      idOrSku,
      numeric: isNumericId ? numeric : null,
      qty,
      rawPack: typeof raw?.selectedPack === "string" ? raw.selectedPack.trim().slice(0, 100) : "",
      rawVariantId: typeof raw?.variantId === "string" ? raw.variantId.trim().slice(0, 64) : "",
      expectedUnitPrice: parseExpectedUnitPrice(raw?.expectedUnitPrice),
    });
  }

  const lookupConditions = [];
  if (numericIds.size > 0) lookupConditions.push({ id: Array.from(numericIds) });
  if (skuSet.size > 0) lookupConditions.push({ sku: Array.from(skuSet) });

  const matchedProducts = await Product.findAll({
    where: lookupConditions.length === 1 ? lookupConditions[0] : { [Op.or]: lookupConditions },
    attributes: ["id", "sku", "isActive"],
    transaction: t,
  });

  const foundById = new Map();
  const foundBySku = new Map();
  for (const p of matchedProducts) {
    foundById.set(p.id, p);
    if (p.sku) foundBySku.set(String(p.sku), p);
  }

  const resolvedRequests = [];
  for (const item of parsedRaw) {
    const found =
      (item.numeric !== null ? foundById.get(item.numeric) : undefined) ||
      foundBySku.get(item.idOrSku);
    if (!found || !found.isActive) {
      throw new AppError(`Ապրանքը (${item.idOrSku}) հասանելի չէ`, 404);
    }
    resolvedRequests.push({
      productId: found.id,
      qty: item.qty,
      rawPack: item.rawPack,
      rawVariantId: item.rawVariantId,
      expectedUnitPrice: item.expectedUnitPrice,
    });
  }

  // Lock products in deterministic ascending ID order to prevent InnoDB deadlocks.
  const sortedProductIds = Array.from(new Set(resolvedRequests.map((r) => r.productId))).sort(
    (a, b) => a - b,
  );
  const lockedProducts = await Product.findAll({
    where: { id: sortedProductIds },
    order: [["id", "ASC"]],
    transaction: t,
    lock: t.LOCK.UPDATE,
  });
  const productById = new Map(lockedProducts.map((p) => [p.id, p]));

  const now = new Date();
  const activeDeals = await Deal.findAll({
    where: {
      productId: sortedProductIds,
      isActive: true,
      [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: now } }],
    },
    transaction: t,
  });
  const dealByProductId = new Map();
  for (const deal of activeDeals) {
    if (deal.endsAt && new Date(deal.endsAt) <= now) continue;
    const dealPrice = Number(deal.price);
    if (!Number.isFinite(dealPrice) || dealPrice <= 0) continue;
    const existingDealPrice = dealByProductId.get(deal.productId);
    if (existingDealPrice === undefined || dealPrice < existingDealPrice) {
      dealByProductId.set(deal.productId, dealPrice);
    }
  }

  const totalQtyByProductId = new Map();
  const totalStockUnitsByProductId = new Map();
  const variantUnitsByProduct = new Map();
  const resolvedWithPacks = [];

  for (const reqItem of resolvedRequests) {
    const product = productById.get(reqItem.productId);
    if (!product || !product.isActive) {
      throw new AppError("Ապրանքը հասանելի չէ", 404);
    }
    const packOptions = filterCompatiblePackOptions(product.unit, product.packOptions);
    const selectedPack =
      reqItem.rawPack && packOptions.includes(reqItem.rawPack)
        ? reqItem.rawPack
        : getDefaultPack({ unit: product.unit, packOptions });
    const stockUnits = getPackStockUnits(reqItem.qty, product.unit, packOptions, selectedPack);

    const productVariants = Array.isArray(product.variants) ? product.variants : [];
    let matchedVariant = null;
    if (productVariants.length > 0) {
      if (reqItem.rawVariantId) {
        matchedVariant = productVariants.find((v) => v && v.id === reqItem.rawVariantId) || null;
        if (!matchedVariant) {
          throw new AppError(`«${product.name}» ապրանքի ընտրված գույնը հասանելի չէ`, 400);
        }
      } else {
        matchedVariant = productVariants.find((v) => Number(v.stock) > 0) || productVariants[0];
      }
      if (matchedVariant) {
        let perVar = variantUnitsByProduct.get(reqItem.productId);
        if (!perVar) {
          perVar = new Map();
          variantUnitsByProduct.set(reqItem.productId, perVar);
        }
        perVar.set(matchedVariant.id, (perVar.get(matchedVariant.id) || 0) + stockUnits);
      }
    }

    const dealPrice = dealByProductId.get(product.id);
    // Use regular expiry-aware price, lowered only by an active deal.
    const effectiveProductPrice = resolveRegularPrice(product).price;
    const basePrice =
      dealPrice !== undefined && Math.round(dealPrice) < effectiveProductPrice
        ? Math.round(dealPrice)
        : effectiveProductPrice;
    const unitPrice = getPackPrice(basePrice, product.unit, packOptions, selectedPack);
    if (
      !Number.isFinite(basePrice) ||
      basePrice <= 0 ||
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0
    ) {
      throw new AppError(
        `«${product.name}» ապրանքի գինը սահմանված չէ և պատվիրել հնարավոր չէ`,
        400,
      );
    }

    // The price the customer saw in the cart must still be the current price.
    if (reqItem.expectedUnitPrice !== null && reqItem.expectedUnitPrice !== unitPrice) {
      throw new AppError(
        `«${product.name}» ապրանքի գինը փոխվել է։ Խնդրում ենք ստուգել զամբյուղը և կրկին հաստատել պատվերը`,
        409,
      );
    }

    totalQtyByProductId.set(
      reqItem.productId,
      (totalQtyByProductId.get(reqItem.productId) || 0) + reqItem.qty,
    );
    totalStockUnitsByProductId.set(
      reqItem.productId,
      (totalStockUnitsByProductId.get(reqItem.productId) || 0) + stockUnits,
    );
    resolvedWithPacks.push({
      reqItem,
      product,
      packOptions,
      selectedPack,
      stockUnits,
      matchedVariant,
      unitPrice,
    });
  }

  for (const productId of sortedProductIds) {
    const product = productById.get(productId);
    const totalQty = totalQtyByProductId.get(productId) || 0;
    const totalStockUnits = totalStockUnitsByProductId.get(productId) || 0;
    if (!product || !product.isActive) {
      throw new AppError("Ապրանքը հասանելի չէ", 404);
    }
    if (totalQty > MAX_ITEM_QTY) {
      throw new AppError("Ապրանքի քանակը սխալ է", 400);
    }

    const productVariants = Array.isArray(product.variants) ? product.variants : [];
    const perVar = variantUnitsByProduct.get(productId);
    if (productVariants.length > 0 && perVar && perVar.size > 0) {
      const updatedVariants = productVariants.map((v) => {
        const needed = perVar.get(v.id) || 0;
        if (needed === 0) return v;
        const currentVarStock = Math.max(0, Math.trunc(Number(v.stock) || 0));
        if (currentVarStock < needed) {
          throw new AppError(
            `«${product.name} (${v.label})» տարբերակից պահեստում առկա է միայն ${currentVarStock} հատ`,
            409,
          );
        }
        return { ...v, stock: currentVarStock - needed };
      });
      const nextTotalStock = updatedVariants.reduce(
        (sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)),
        0,
      );
      await product.update(
        { variants: updatedVariants, stock: nextTotalStock },
        { transaction: t },
      );
    } else {
      if (product.stock < totalStockUnits) {
        throw new AppError(
          `«${product.name}» ապրանքից պահեստում առկա է միայն ${product.stock} հատ`,
          409,
        );
      }
      await product.update({ stock: product.stock - totalStockUnits }, { transaction: t });
    }
  }

  let subtotal = 0;
  let itemCount = 0;
  const preparedItems = [];

  for (const {
    reqItem,
    product,
    selectedPack,
    stockUnits,
    matchedVariant,
    unitPrice,
  } of resolvedWithPacks) {
    const lineTotal = unitPrice * reqItem.qty;
    if (!Number.isFinite(lineTotal) || lineTotal <= 0) {
      throw new AppError(
        `«${product.name}» ապրանքի գինը սահմանված չէ և պատվիրել հնարավոր չէ`,
        400,
      );
    }
    subtotal += lineTotal;
    itemCount += reqItem.qty;

    preparedItems.push({
      productId: product.id,
      productSku: product.sku,
      productName: product.name,
      productImage: matchedVariant?.image || product.image || null,
      selectedPack: String(selectedPack || product.unit).slice(0, 100),
      variantId: matchedVariant?.id || null,
      variantLabel: matchedVariant?.label ? String(matchedVariant.label).slice(0, 100) : null,
      variantColor: matchedVariant?.color ? String(matchedVariant.color).slice(0, 16) : null,
      unitPrice,
      quantity: reqItem.qty,
      stockUnits,
      lineTotal,
    });
  }

  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    throw new AppError("Պատվերի ընդհանուր արժեքը պետք է լինի 0-ից մեծ", 400);
  }

  return { subtotal, itemCount, preparedItems };
}

module.exports = {
  validateCheckoutInput,
  parseOrderLocation,
  resolveAndLockOrderItems,
};
