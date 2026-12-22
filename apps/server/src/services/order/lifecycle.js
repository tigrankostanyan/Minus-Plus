const AppError = require("../../utils/appError");
const { runInTransaction } = require("../../utils/transaction");
const { broadcastAdminOrderEvent } = require("../../lib/sse");
const repo = require("../../repositories/orderRepository");
const DB = require("../../models");
const { Order, OrderItem } = DB.models;
const {
  ORDER_STATUS,
  ALLOWED_STATUSES,
  CANCELLED_STATUS,
  TERMINAL_STATUSES,
  ALLOWED_TRANSITIONS,
  VALID_PAYMENT_STATUSES,
  MAX_TIMEFRAME_LENGTH,
} = require("./constants");
const {
  restoreOrderInventory,
  invalidateCatalogCachesAfterRestore,
} = require("./stockReconciliation");

async function updateStatus(id, body, actorId = null) {
  let inventoryRestored = false;

  const updatedOrder = await runInTransaction(async (t) => {
    const order = await Order.findByPk(id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!order) throw new AppError("Պատվերը չի գտնվել", 404);

    const updates = {};
    const rawTimeframe =
      body.deliveryTimeframe !== undefined
        ? body.deliveryTimeframe
        : body.delivery_timeframe;
    const hasTimeframeInput = rawTimeframe !== undefined;
    const cleanTimeframe =
      typeof rawTimeframe === "string" ? rawTimeframe.trim() : "";

    if (cleanTimeframe.length > MAX_TIMEFRAME_LENGTH) {
      throw new AppError(
        `Առաքման ժամկետը չափազանց երկար է (առավելագույնը ${MAX_TIMEFRAME_LENGTH} նիշ)`,
        400,
      );
    }

    if (body.status !== undefined && body.status !== order.status) {
      if (!ALLOWED_STATUSES.includes(body.status)) {
        throw new AppError("Անվավեր պատվերի կարգավիճակ", 400);
      }
      if (TERMINAL_STATUSES.has(order.status)) {
        throw new AppError(
          "Ավարտված կամ չեղարկված պատվերի կարգավիճակը հնարավոր չէ փոխել",
          400,
        );
      }
      const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(body.status)) {
        throw new AppError(
          `Անթույլատրելի անցում՝ «${order.status}» → «${body.status}»`,
          400,
        );
      }

      let resolvedTimeframe = order.deliveryTimeframe || null;
      if (hasTimeframeInput) {
        resolvedTimeframe = cleanTimeframe || null;
        updates.deliveryTimeframe = resolvedTimeframe;
      }

      if (body.status === CANCELLED_STATUS) {
        const items = await OrderItem.findAll({
          where: { orderId: order.id },
          transaction: t,
        });
        await restoreOrderInventory(items, t);
        inventoryRestored = true;
      }
      updates.status = body.status;
      const currentHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
      updates.statusHistory = [
        ...currentHistory,
        {
          status: body.status,
          at: new Date().toISOString(),
          ...(body.status === ORDER_STATUS.CONFIRMED && resolvedTimeframe
            ? { deliveryTimeframe: resolvedTimeframe }
            : {}),
          ...(actorId ? { changedBy: actorId } : {}),
        },
      ];
    } else if (hasTimeframeInput) {
      if (
        order.status === ORDER_STATUS.CONFIRMED ||
        order.status === ORDER_STATUS.OUT_FOR_DELIVERY
      ) {
        updates.deliveryTimeframe = cleanTimeframe || null;
      }
    }
    if (body.paymentStatus !== undefined) {
      if (!VALID_PAYMENT_STATUSES.includes(body.paymentStatus)) {
        throw new AppError("Անվավեր վճարման կարգավիճակ", 400);
      }
      updates.paymentStatus = body.paymentStatus;
    }
    if (body.notes !== undefined) {
      updates.notes =
        typeof body.notes === "string" ? body.notes.trim() || null : null;
    }

    await order.update(updates, { transaction: t });
    await t.commit();
    return order;
  });

  if (inventoryRestored) {
    await invalidateCatalogCachesAfterRestore();
  }
  const fullOrder = await repo.findById(updatedOrder.id);
  broadcastAdminOrderEvent("order_updated", fullOrder);
  return fullOrder;
}

async function removeOrder(id) {
  let inventoryRestored = false;

  await runInTransaction(async (t) => {
    const order = await Order.findByPk(id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!order) throw new AppError("Պատվերը չի գտնվել", 404);

    if (!TERMINAL_STATUSES.has(order.status)) {
      const items = await OrderItem.findAll({
        where: { orderId: order.id },
        transaction: t,
      });
      await restoreOrderInventory(items, t);
      inventoryRestored = true;
    }

    await order.update({ deletedAt: new Date() }, { transaction: t });
    await t.commit();
  });

  if (inventoryRestored) {
    await invalidateCatalogCachesAfterRestore();
  }
  broadcastAdminOrderEvent("order_deleted", { id: Number(id) });
  return true;
}

module.exports = {
  updateStatus,
  removeOrder,
};
