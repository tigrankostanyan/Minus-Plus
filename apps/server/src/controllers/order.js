const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const orderService = require("../services/order.service");
const { notifyNewOrder } = require("../utils/notify");

const UUID_IDEMPOTENCY_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sanitizePublicOrderItem(item) {
  if (!item) return null;
  const plain = typeof item.get === "function" ? item.get({ plain: true }) : item;
  return {
    id: plain.id,
    productId: plain.productId ?? null,
    productSku: plain.productSku,
    productName: plain.productName,
    productImage: plain.productImage ?? null,
    selectedPack: plain.selectedPack,
    variantId: plain.variantId ?? null,
    variantLabel: plain.variantLabel ?? null,
    variantColor: plain.variantColor ?? null,
    unitPrice: plain.unitPrice,
    quantity: plain.quantity,
    lineTotal: plain.lineTotal,
  };
}

function sanitizePublicOrder(order) {
  if (!order) return null;
  const plain = typeof order.get === "function" ? order.get({ plain: true }) : order;
  return {
    id: plain.id,
    orderNumber: plain.orderNumber,
    status: plain.status,
    paymentMethod: plain.paymentMethod,
    paymentStatus: plain.paymentStatus,
    address: plain.address,
    deliveryDistrict: plain.deliveryDistrict,
    subtotal: plain.subtotal,
    discountAmount: plain.discountAmount ?? 0,
    deliveryFee: plain.deliveryFee,
    deliveryDistanceKm: plain.deliveryDistanceKm ?? null,
    deliveryFeePerKm: plain.deliveryFeePerKm ?? null,
    deliveryDistanceSource: plain.deliveryDistanceSource ?? null,
    total: plain.total,
    itemCount: plain.itemCount,
    deliveryTimeframe: plain.deliveryTimeframe ?? null,
    createdAt: plain.createdAt,
    ...(Array.isArray(plain.items)
      ? { items: plain.items.map(sanitizePublicOrderItem).filter(Boolean) }
      : {}),
  };
}

function sanitizeReplayOrder(order) {
  if (!order) return null;
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    deliveryDistanceKm: order.deliveryDistanceKm ?? null,
    deliveryFeePerKm: order.deliveryFeePerKm ?? null,
    deliveryDistanceSource: order.deliveryDistanceSource ?? null,
    total: order.total,
    deliveryTimeframe: order.deliveryTimeframe ?? null,
    createdAt: order.createdAt,
  };
}

exports.createOrder = catchAsync(async (req, res) => {
  const hasRawKey =
    req.body?.idempotencyKey !== undefined &&
    req.body?.idempotencyKey !== null &&
    String(req.body.idempotencyKey).trim() !== "";
  const rawIdempotencyKey =
    typeof req.body?.idempotencyKey === "string"
      ? req.body.idempotencyKey.trim().slice(0, 64)
      : null;
  if (hasRawKey && (!rawIdempotencyKey || !UUID_IDEMPOTENCY_RE.test(rawIdempotencyKey))) {
    throw new AppError("Անվավեր idempotencyKey", 400);
  }
  const idempotencyKey = hasRawKey ? rawIdempotencyKey : null;

  const order = await orderService.createOrder({
    ...req.body,
    idempotencyKey,
  });

  if (order?.__idempotentReplay) {
    return res.status(201).json({
      status: "success",
      order: sanitizeReplayOrder(order),
    });
  }

  void notifyNewOrder(order).catch((err) => {
    console.error("[Notify] New order notification error:", err?.message || err);
  });

  res.status(201).json({
    status: "success",
    order: sanitizePublicOrder(order),
  });
});

exports.getDeliveryQuote = catchAsync(async (req, res) => {
  const lat = req.query?.lat !== undefined && req.query?.lat !== "" ? Number(req.query.lat) : NaN;
  const lng = req.query?.lng !== undefined && req.query?.lng !== "" ? Number(req.query.lng) : NaN;
  const rawSub = req.query?.subtotal !== undefined && req.query?.subtotal !== "" ? Number(req.query.subtotal) : 0;
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new AppError("Անվավեր քարտեզի կոորդինատներ", 400);
  }
  const subtotal = Number.isFinite(rawSub) && rawSub > 0 ? Math.round(rawSub) : 0;
  const quote = await orderService.getDeliveryQuote({ lat, lng, subtotal });
  res.status(200).json({ status: "success", quote });
});

exports.getOrders = catchAsync(async (req, res) => {
  const result = await orderService.listOrders(req.query);
  res.status(200).json({
    status: "success",
    time: `${Date.now() - req.time} ms`,
    ...result,
  });
});

exports.getOrder = catchAsync(async (req, res) => {
  const order = await orderService.getById(req.params.id);
  res.status(200).json({
    status: "success",
    order,
  });
});

exports.updateOrderStatus = catchAsync(async (req, res) => {
  const order = await orderService.updateStatus(
    req.params.id,
    req.body,
    req.user?.id || null,
  );
  res.status(200).json({
    status: "success",
    order,
  });
});

exports.deleteOrder = catchAsync(async (req, res) => {
  await orderService.removeOrder(req.params.id);
  res.status(200).json({ status: "success" });
});

exports.getStockReviewItems = catchAsync(async (req, res) => {
  const result = await orderService.listStockReviewItems(req.query);
  res.status(200).json({ status: "success", ...result });
});

exports.resolveStockReviewItem = catchAsync(async (req, res) => {
  const item = await orderService.resolveStockReviewItem(req.params.itemId, req.body?.stockUnits);
  res.status(200).json({ status: "success", item });
});
