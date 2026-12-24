const AppError = require("../../utils/appError");
const { normalizeReorderIds } = require("../../utils/reorder");
const { runInTransaction } = require("../../utils/transaction");
const repo = require("../../repositories/productRepository");
const DB = require("../../models");
const { File, Deal } = DB.models;
const { invalidateProductCaches } = require("./cache");
const { parseStockValue } = require("./parsers");
const { serializeProduct } = require("./serializers");
const { resolveCategoryLookup } = require("./categoryLookup");
const { buildDbQuery } = require("./queryBuilder");

async function updateStock(idOrSlug, stock) {
  const product = await repo.findByIdentifier(idOrSlug);
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    throw new AppError(
      "Տարբերակներ ունեցող ապրանքի մնացորդը փոխեք ապրանքի խմբագրման պատուհանից",
      400,
    );
  }
  const nextStock = parseStockValue(stock);
  await product.update({ stock: nextStock });
  await invalidateProductCaches();
  const full = await repo.findById(product.id);
  return serializeProduct(full);
}

async function remove(idOrSlug) {
  const product = await repo.findByIdentifier(idOrSlug);
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);
  await runInTransaction(async (t) => {
    await File.destroy({
      where: { table_name: "products", row_id: product.id },
      individualHooks: true,
      transaction: t,
    });
    await repo.destroy(product, t);
    await t.commit();
  });
  await invalidateProductCaches();
  return true;
}

async function bulkRemove({ ids, all = false, filters = {} } = {}) {
  const { Op } = DB.Sequelize;
  let targetIds = [];
  if (all === true) {
    const lookup = await resolveCategoryLookup();
    let dealProductIds = null;
    if (filters?.tab === "deal") {
      const activeDeals = await Deal.findAll({
        where: {
          isActive: true,
          [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: new Date() } }],
        },
        attributes: ["productId"],
        raw: true,
      });
      dealProductIds = activeDeals.map((d) => d.productId);
    }
    const built = buildDbQuery(filters || {}, {
      includeInactive: true,
      lookup,
      forceLikeSearch: true,
      dealProductIds,
    });
    if (built.empty) {
      return { deletedCount: 0 };
    }
    const rows = await DB.models.Product.findAll({
      where: built.where,
      include: built.include,
      attributes: ["id"],
      subQuery: false,
      raw: true,
    });
    targetIds = Array.from(new Set(rows.map((r) => r.id)));
  } else {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError("Ընտրեք առնվազն մեկ ապրանք", 400);
    }
    targetIds = Array.from(
      new Set(
        ids
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0),
      ),
    );
  }

  if (targetIds.length === 0) {
    return { deletedCount: 0 };
  }

  const CHUNK_SIZE = 200;
  await runInTransaction(async (t) => {
    for (let i = 0; i < targetIds.length; i += CHUNK_SIZE) {
      const chunk = targetIds.slice(i, i + CHUNK_SIZE);
      await File.destroy({
        where: { table_name: "products", row_id: { [Op.in]: chunk } },
        individualHooks: true,
        transaction: t,
      });
      await DB.models.Product.destroy({
        where: { id: { [Op.in]: chunk } },
        transaction: t,
      });
    }
    await t.commit();
  });

  await invalidateProductCaches();
  return { deletedCount: targetIds.length };
}

async function reorder(ids) {
  const numericIds = await normalizeReorderIds(ids, () => repo.findAllIds(), {
    empty: "ids must be a non-empty array",
    invalid: "Invalid id in ids",
    duplicate: "ids must not contain duplicates",
    coverage: "ids must cover every existing item",
  });
  await runInTransaction(async (t) => {
    await repo.reorder(numericIds, t);
    await t.commit();
  });
  await invalidateProductCaches();
}

module.exports = {
  updateStock,
  remove,
  bulkRemove,
  reorder,
};
