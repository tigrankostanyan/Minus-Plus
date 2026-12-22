const DB = require("../models");
const AppError = require("../utils/appError");
const cache = require("../utils/cache");
const Files = require("../controllers/File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const { DEALS_ALL_KEY, DEALS_TTL } = require("../constants/cache");
const {
  DEAL_INCLUDE,
  DEAL_ORDER,
  invalidateDealCaches,
  serializeDeal,
  parseBool,
  findProductByIdOrSku,
} = require("./deal.helpers");

const { Deal, File } = DB.models;
const { Op } = DB.Sequelize;

let _inFlightDeals = null;

async function listDeals({ includeInactive = false } = {}) {
  if (!includeInactive) {
    const cached = await cache.get(DEALS_ALL_KEY);
    if (cached) {
      const nowMs = Date.now();
      const activeCached = Array.isArray(cached)
        ? cached.filter((d) => !d.endsAt || new Date(d.endsAt).getTime() > nowMs)
        : cached;
      return { deals: activeCached, fromCache: true };
    }
    if (_inFlightDeals) {
      const deals = await _inFlightDeals;
      return { deals, fromCache: true };
    }
    _inFlightDeals = (async () => {
      try {
        const now = new Date();
        const rows = await Deal.findAll({
          where: {
            isActive: true,
            [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: now } }],
          },
          include: DEAL_INCLUDE,
          order: DEAL_ORDER,
        });
        const deals = rows.map(serializeDeal);
        await cache.set(DEALS_ALL_KEY, deals, DEALS_TTL);
        return deals;
      } finally {
        _inFlightDeals = null;
      }
    })();
    const deals = await _inFlightDeals;
    return { deals, fromCache: false };
  }

  const rows = await Deal.findAll({
    where: {},
    include: DEAL_INCLUDE,
    order: DEAL_ORDER,
  });
  return { deals: rows.map(serializeDeal), fromCache: false };
}

async function createDeal(body = {}, files = null) {
  const { code, productId, name, producer, price, oldPrice, image, endsAtOffsetHours, endsAt } = body;
  if (!productId || price === undefined || oldPrice === undefined) {
    throw new AppError("Պարտադիր դաշտերը բացակայում են", 400);
  }
  const parsedPrice = Number(price);
  const parsedOldPrice = Number(oldPrice);
  let endsAtDate;
  let parsedHours;
  if (endsAt) {
    const parsed = new Date(endsAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError("Անվավեր ավարտի ամսաթիվ", 400);
    }
    endsAtDate = parsed;
    parsedHours = Math.max(1, Math.round((parsed.getTime() - Date.now()) / 3600_000));
  } else {
    parsedHours = endsAtOffsetHours !== undefined ? Number(endsAtOffsetHours) : 24;
    if (!Number.isFinite(parsedHours) || parsedHours < 1) {
      throw new AppError("Անվավեր տևողություն (նվազագույնը 1 ժամ)", 400);
    }
    endsAtDate = new Date(Date.now() + parsedHours * 3600 * 1000);
  }
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || !Number.isFinite(parsedOldPrice) || parsedOldPrice < 0) {
    throw new AppError("Անվավեր գին", 400);
  }

  const product = await findProductByIdOrSku(productId);
  const dealCode = code && String(code).trim()
    ? String(code).trim()
    : `deal-${product.sku}-${Date.now().toString(36).slice(-4)}`.slice(0, 64);

  const deal = await runInTransaction(async (t) => {
    const maxSort = await Deal.max("sortControl");
    const created = await Deal.create(
      {
        code: dealCode,
        productId: product.id,
        name: name && String(name).trim() ? String(name).trim() : product.name,
        producer: producer && String(producer).trim() ? String(producer).trim() : (product.producer || "Plus-Minus"),
        price: Math.round(parsedPrice),
        oldPrice: Math.round(parsedOldPrice),
        image: image ? String(image).trim() : "",
        endsAtOffsetHours: parsedHours,
        endsAt: endsAtDate,
        isActive: parseBool(body?.isActive) ?? true,
        sortControl: Number.isFinite(maxSort) ? maxSort + 1 : 1,
      },
      { transaction: t },
    );
    await created.reload({ include: [{ association: "files" }], transaction: t });
    if (files?.deal_img) {
      const img = await new Files(created, files.deal_img, { transaction: t }).replace("deal_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await created.createFile({ ...img.table, row_id: created.id }, { transaction: t });
    }
    await t.commit();
    return created;
  });

  await invalidateDealCaches();
  const reloaded = await Deal.findByPk(deal.id, { include: DEAL_INCLUDE });
  return serializeDeal(reloaded);
}

async function updateDeal(id, body = {}, files = null) {
  const deal = await runInTransaction(async (t) => {
    const row = await Deal.findByPk(id, {
      include: [{ association: "files" }],
      transaction: t,
    });
    if (!row) throw new AppError("Առաջարկը չի գտնվել", 404);

    const payload = {};
    if (body?.productId !== undefined && body.productId !== "") {
      const product = await findProductByIdOrSku(body.productId, t);
      payload.productId = product.id;
    }
    for (const key of ["code", "name", "producer", "image"]) {
      if (typeof body?.[key] === "string") payload[key] = body[key].trim();
    }
    if (body?.image === null) payload.image = "";
    if (body?.price !== undefined) {
      const p = Number(body.price);
      if (!Number.isFinite(p) || p < 0) throw new AppError("Անվավեր գին", 400);
      payload.price = Math.round(p);
    }
    if (body?.oldPrice !== undefined) {
      const op = Number(body.oldPrice);
      if (!Number.isFinite(op) || op < 0) throw new AppError("Անվավեր հին գին", 400);
      payload.oldPrice = Math.round(op);
    }
    if (body?.endsAt) {
      const parsedEnd = new Date(body.endsAt);
      if (Number.isNaN(parsedEnd.getTime())) throw new AppError("Անվավեր ավարտի ամսաթիվ", 400);
      payload.endsAt = parsedEnd;
      payload.endsAtOffsetHours = Math.max(1, Math.round((parsedEnd.getTime() - Date.now()) / 3600_000));
    } else if (body?.endsAtOffsetHours !== undefined) {
      const h = Number(body.endsAtOffsetHours);
      if (!Number.isFinite(h) || h < 1) throw new AppError("Անվավեր տևողություն", 400);
      payload.endsAtOffsetHours = h;
      payload.endsAt = new Date(Date.now() + h * 3600 * 1000);
    }
    const parsedActive = parseBool(body?.isActive);
    if (parsedActive !== undefined) {
      payload.isActive = parsedActive;
      if (
        parsedActive === true &&
        payload.endsAt === undefined &&
        row.endsAt &&
        new Date(row.endsAt) <= new Date()
      ) {
        const hours = Number(row.endsAtOffsetHours || 24);
        payload.endsAt = new Date(Date.now() + hours * 3600 * 1000);
      }
    }

    const shouldClearUploadedImage =
      !files?.deal_img &&
      (parseBool(body?.clearImage) === true ||
        (typeof body?.image === "string" && /^https?:\/\//i.test(body.image.trim())));
    if (shouldClearUploadedImage) {
      await File.destroy({
        where: { table_name: "deals", row_id: row.id, name_used: "deal_img" },
        individualHooks: true,
        transaction: t,
      });
    }

    if (files?.deal_img) {
      const img = await new Files(row, files.deal_img, { transaction: t }).replace("deal_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await row.createFile({ ...img.table, row_id: row.id }, { transaction: t });
    }

    await row.update(payload, { transaction: t });
    await t.commit();
    return row;
  });

  await invalidateDealCaches();
  const reloaded = await Deal.findByPk(deal.id, { include: DEAL_INCLUDE });
  return serializeDeal(reloaded);
}

async function deleteDeal(id) {
  const deal = await Deal.findByPk(id);
  if (!deal) throw new AppError("Առաջարկը չի գտնվել", 404);
  await runInTransaction(async (t) => {
    await File.destroy({
      where: { table_name: "deals", row_id: deal.id },
      individualHooks: true,
      transaction: t,
    });
    await deal.destroy({ transaction: t });
    await t.commit();
  });
  await invalidateDealCaches();
}

module.exports = {
  listDeals,
  createDeal,
  updateDeal,
  deleteDeal,
};
