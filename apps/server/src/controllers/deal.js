const DB = require("../models");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const cache = require("../utils/cache");
const Files = require("./File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const { serializeFiles } = require("../utils/fileDto");
const { filterCompatiblePackOptions } = require("../utils/packPrice");
const { canUseAdminPrivilege } = require("./auth");
const { resolveRegularPrice } = require("../utils/pricing");
const {
  DEALS_ALL_KEY,
  DEALS_TTL,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
} = require("../constants/cache");

const { Deal, Product, File } = DB.models;
const { Op } = DB.Sequelize;

async function invalidateDealCaches() {
  await Promise.all([
    cache.del(DEALS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    typeof cache.set === "function"
      ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
      : Promise.resolve(),
  ]);
}

function serializeDeal(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  // The linked product is the source of truth for price: a deal can only lower it,
  // so stale deal snapshots (e.g. 592 vs live 590) never diverge from the product page/cart.
  let dealPrice = Math.round(Number(plain.price));
  let dealOldPrice = Math.round(Number(plain.oldPrice));
  if (plain.product && plain.product.price !== undefined) {
    const regular = resolveRegularPrice(plain.product);
    if (Number.isFinite(regular.price) && (!Number.isFinite(dealPrice) || regular.price < dealPrice)) {
      dealPrice = regular.price;
    }
    if (regular.oldPrice !== null && regular.oldPrice > dealPrice) dealOldPrice = regular.oldPrice;
    else if (!(dealOldPrice > dealPrice)) dealOldPrice = dealPrice;
  }
  return {
    id: plain.code,
    dbId: plain.id,
    productId: plain.product?.sku || String(plain.productId),
    name: plain.name,
    producer: plain.producer,
    price: dealPrice,
    oldPrice: dealOldPrice,
    image: plain.image || "",
    files: serializeFiles(plain.files),
    endsAtOffsetHours: Number(plain.endsAtOffsetHours || 24),
    endsAt: plain.endsAt ? new Date(plain.endsAt).toISOString() : null,
    isActive: Boolean(plain.isActive),
    stock: plain.product ? Number(plain.product.stock ?? 0) : undefined,
    unit: plain.product?.unit || undefined,
    packOptions: Array.isArray(plain.product?.packOptions)
      ? filterCompatiblePackOptions(plain.product?.unit, plain.product?.packOptions)
      : undefined,
  };
}

function parseBool(val) {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return undefined;
}

let _inFlightDeals = null;

exports.getDeals = catchAsync(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === "true" && canUseAdminPrivilege(req);
  if (!includeInactive) {
    const cached = await cache.get(DEALS_ALL_KEY);
    if (cached) {
      const nowMs = Date.now();
      const activeCached = Array.isArray(cached)
        ? cached.filter((d) => !d.endsAt || new Date(d.endsAt).getTime() > nowMs)
        : cached;
      return res.status(200).json({
        status: "success",
        fromCache: true,
        time: `${Date.now() - req.time} ms`,
        deals: activeCached,
      });
    }
    if (_inFlightDeals) {
      const deals = await _inFlightDeals;
      return res.status(200).json({
        status: "success",
        fromCache: true,
        time: `${Date.now() - req.time} ms`,
        deals,
      });
    }
    _inFlightDeals = (async () => {
      try {
        const now = new Date();
        const rows = await Deal.findAll({
          where: {
            isActive: true,
            [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: now } }],
          },
          include: [
            {
              model: Product,
              as: "product",
              attributes: ["id", "sku", "slug", "stock", "unit", "packOptions", "price", "oldPrice", "discountEndsAt"],
            },
            { association: "files" },
          ],
          order: [
            ["sortControl", "ASC"],
            ["id", "ASC"],
          ],
        });
        const deals = rows.map(serializeDeal);
        await cache.set(DEALS_ALL_KEY, deals, DEALS_TTL);
        return deals;
      } finally {
        _inFlightDeals = null;
      }
    })();
    const deals = await _inFlightDeals;
    return res.status(200).json({
      status: "success",
      fromCache: false,
      time: `${Date.now() - req.time} ms`,
      deals,
    });
  }
  const rows = await Deal.findAll({
    where: {},
    include: [
      {
        model: Product,
        as: "product",
        attributes: ["id", "sku", "slug", "stock", "unit", "packOptions", "price", "oldPrice", "discountEndsAt"],
      },
      { association: "files" },
    ],
    order: [
      ["sortControl", "ASC"],
      ["id", "ASC"],
    ],
  });
  const deals = rows.map(serializeDeal);
  res.status(200).json({
    status: "success",
    fromCache: false,
    time: `${Date.now() - req.time} ms`,
    deals,
  });
});

exports.createDeal = catchAsync(async (req, res) => {
  const { code, productId, name, producer, price, oldPrice, image, endsAtOffsetHours, endsAt } = req.body || {};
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
  const numericPid = Number(productId);
  const product = await Product.findOne({
    where: Number.isInteger(numericPid) ? { id: numericPid } : { sku: String(productId).trim() },
  });
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);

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
        isActive: parseBool(req.body?.isActive) ?? true,
        sortControl: Number.isFinite(maxSort) ? maxSort + 1 : 1,
      },
      { transaction: t },
    );
    await created.reload({ include: [{ association: "files" }], transaction: t });
    if (req.files?.deal_img) {
      const img = await new Files(created, req.files.deal_img, { transaction: t }).replace("deal_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await created.createFile({ ...img.table, row_id: created.id }, { transaction: t });
    }
    await t.commit();
    return created;
  });

  await invalidateDealCaches();
  const reloaded = await Deal.findByPk(deal.id, {
    include: [
      {
        model: Product,
        as: "product",
        attributes: ["id", "sku", "slug", "stock", "unit", "packOptions", "price", "oldPrice", "discountEndsAt"],
      },
      { association: "files" },
    ],
  });
  res.status(201).json({ status: "success", deal: serializeDeal(reloaded) });
});

exports.updateDeal = catchAsync(async (req, res) => {
  const deal = await runInTransaction(async (t) => {
    const row = await Deal.findByPk(req.params.id, {
      include: [{ association: "files" }],
      transaction: t,
    });
    if (!row) throw new AppError("Առաջարկը չի գտնվել", 404);

    const payload = {};
    if (req.body?.productId !== undefined && req.body.productId !== "") {
      const numericPid = Number(req.body.productId);
      const product = await Product.findOne({
        where: Number.isInteger(numericPid)
          ? { id: numericPid }
          : { sku: String(req.body.productId).trim() },
        transaction: t,
      });
      if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);
      payload.productId = product.id;
    }
    for (const key of ["code", "name", "producer", "image"]) {
      if (typeof req.body?.[key] === "string") payload[key] = req.body[key].trim();
    }
    if (req.body?.image === null) payload.image = "";
    if (req.body?.price !== undefined) {
      const p = Number(req.body.price);
      if (!Number.isFinite(p) || p < 0) throw new AppError("Անվավեր գին", 400);
      payload.price = Math.round(p);
    }
    if (req.body?.oldPrice !== undefined) {
      const op = Number(req.body.oldPrice);
      if (!Number.isFinite(op) || op < 0) throw new AppError("Անվավեր հին գին", 400);
      payload.oldPrice = Math.round(op);
    }
    if (req.body?.endsAt) {
      const parsedEnd = new Date(req.body.endsAt);
      if (Number.isNaN(parsedEnd.getTime())) throw new AppError("Անվավեր ավարտի ամսաթիվ", 400);
      payload.endsAt = parsedEnd;
      payload.endsAtOffsetHours = Math.max(1, Math.round((parsedEnd.getTime() - Date.now()) / 3600_000));
    } else if (req.body?.endsAtOffsetHours !== undefined) {
      const h = Number(req.body.endsAtOffsetHours);
      if (!Number.isFinite(h) || h < 1) throw new AppError("Անվավեր տևողություն", 400);
      payload.endsAtOffsetHours = h;
      payload.endsAt = new Date(Date.now() + h * 3600 * 1000);
    }
    const parsedActive = parseBool(req.body?.isActive);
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
      !req.files?.deal_img &&
      (parseBool(req.body?.clearImage) === true ||
        (typeof req.body?.image === "string" && /^https?:\/\//i.test(req.body.image.trim())));
    if (shouldClearUploadedImage) {
      await File.destroy({
        where: { table_name: "deals", row_id: row.id, name_used: "deal_img" },
        individualHooks: true,
        transaction: t,
      });
    }

    if (req.files?.deal_img) {
      const img = await new Files(row, req.files.deal_img, { transaction: t }).replace("deal_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await row.createFile({ ...img.table, row_id: row.id }, { transaction: t });
    }

    await row.update(payload, { transaction: t });
    await t.commit();
    return row;
  });

  await invalidateDealCaches();
  const reloaded = await Deal.findByPk(deal.id, {
    include: [
      {
        model: Product,
        as: "product",
        attributes: ["id", "sku", "slug", "stock", "unit", "packOptions", "price", "oldPrice", "discountEndsAt"],
      },
      { association: "files" },
    ],
  });
  res.status(200).json({ status: "success", deal: serializeDeal(reloaded) });
});

exports.deleteDeal = catchAsync(async (req, res) => {
  const deal = await Deal.findByPk(req.params.id);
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
  res.status(200).json({ status: "success" });
});
