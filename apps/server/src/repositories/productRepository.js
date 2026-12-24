const DB = require("../models");
const { batchReorder } = require("../utils/batchReorder");
const { Product, Category, Subcategory, Deal } = DB.models;

const CARD_PRODUCT_ATTRIBUTES = [
  "id",
  "sku",
  "slug",
  "name",
  "categoryId",
  "subcategoryId",
  "price",
  "oldPrice",
  "discountEndsAt",
  "unit",
  "producer",
  "stock",
  "badge",
  "image",
  "gallery",
  "packOptions",
  "tags",
  "variants",
  "isPopular",
  "isFeatured",
  "isNew",
  "isTopSelling",
  "isTrending",
  "isActive",
  "updatedAt",
];

const slimProductIncludes = [
  {
    model: Category,
    as: "category",
    attributes: ["id", "slug", "name"],
  },
  {
    model: Subcategory,
    as: "subcategory",
    attributes: ["id", "slug", "name"],
  },
  {
    association: "files",
    separate: true,
    attributes: ["id", "name", "ext", "name_used", "sort", "row_id", "table_name"],
  },
];

const productIncludes = [
  {
    model: Category,
    as: "category",
    attributes: ["id", "slug", "name"],
  },
  {
    model: Subcategory,
    as: "subcategory",
    attributes: ["id", "slug", "name"],
  },
  {
    association: "files",
  },
  {
    model: Deal,
    as: "deals",
    separate: true,
    attributes: ["id", "isActive", "endsAtOffsetHours", "endsAt"],
  },
];

module.exports = {
  findAll: async ({ where = {}, order = [] } = {}) =>
    Product.findAll({
      where,
      include: productIncludes,
      order: order.length
        ? order
        : [
            ["sortControl", "ASC"],
            ["id", "ASC"],
          ],
    }),
  findAndCountAll: async ({ where = {}, order = [], limit, offset } = {}) =>
    Product.findAndCountAll({
      where,
      include: productIncludes,
      order: order.length
        ? order
        : [
            ["sortControl", "ASC"],
            ["id", "ASC"],
          ],
      limit,
      offset,
      distinct: true,
    }),
  findPageIds: async ({ where = {}, include = [], order = [], limit = 24, offset = 0 } = {}) => {
    const [rows, count] = await Promise.all([
      Product.findAll({
        where,
        include,
        attributes: ["id"],
        order: order.length
          ? order
          : [
              ["isPopular", "DESC"],
              ["id", "DESC"],
            ],
        limit,
        offset,
        subQuery: false,
        raw: true,
      }),
      Product.count({
        where,
        include,
        distinct: include.length > 0,
      }),
    ]);
    return { rows, count };
  },
  findTopIds: async ({ where = {}, include = [], order = [], limit = 10 } = {}) =>
    Product.findAll({
      where,
      include,
      attributes: ["id"],
      order: order.length
        ? order
        : [
            ["isPopular", "DESC"],
            ["id", "DESC"],
          ],
      limit,
      subQuery: false,
      raw: true,
    }),
  findRelatedIds: async (categoryId, excludeId, limit = 5) => {
    const { Op } = DB.Sequelize;
    return Product.findAll({
      where: {
        categoryId,
        isActive: true,
        id: { [Op.ne]: excludeId },
      },
      attributes: ["id"],
      order: [
        ["isPopular", "DESC"],
        ["id", "DESC"],
      ],
      limit,
      raw: true,
    });
  },
  findSitemapEntries: async () =>
    Product.findAll({
      where: { isActive: true },
      attributes: ["sku", "slug", "updatedAt"],
      order: [["id", "ASC"]],
      raw: true,
    }),
  findByIdsWithIncludes: async (ids = [], { slim = false } = {}) => {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    const { Op } = DB.Sequelize;
    return Product.findAll({
      where: { id: { [Op.in]: ids } },
      ...(slim ? { attributes: CARD_PRODUCT_ATTRIBUTES } : {}),
      include: slim ? slimProductIncludes : productIncludes,
    });
  },
  findSearchCandidateIds: async ({ includeInactive = false, ftExpr, matchedCatIds = [], matchedSubIds = [] }) => {
    const { Op } = DB.Sequelize;
    const SEARCH_CANDIDATE_LIMIT = 5000;
    const baseWhere = includeInactive ? {} : { isActive: true };
    const catOr = [];
    if (matchedCatIds.length > 0) catOr.push({ categoryId: { [Op.in]: matchedCatIds } });
    if (matchedSubIds.length > 0) catOr.push({ subcategoryId: { [Op.in]: matchedSubIds } });

    const [ftRows, catRows] = await Promise.all([
      Product.findAll({
        where: { ...baseWhere, [Op.and]: [ftExpr] },
        attributes: ["id"],
        limit: SEARCH_CANDIDATE_LIMIT,
        raw: true,
      }),
      catOr.length > 0
        ? Product.findAll({
            where: { ...baseWhere, [Op.or]: catOr },
            attributes: ["id"],
            limit: SEARCH_CANDIDATE_LIMIT,
            raw: true,
          })
        : Promise.resolve([]),
    ]);

    const idSet = new Set();
    for (const r of ftRows || []) idSet.add(r.id);
    for (const r of catRows || []) idSet.add(r.id);
    return Array.from(idSet);
  },
  findById: async (id) =>
    Product.findByPk(id, { include: productIncludes }),
  findByIdForUpdate: async (id, t) =>
    Product.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE }),
  findByIdentifier: async (idOrSlug) => {
    const str = String(idOrSlug || "").trim();
    if (!str) return null;
    const bySlug = await Product.findOne({ where: { slug: str }, include: productIncludes });
    if (bySlug) return bySlug;
    const bySku = await Product.findOne({ where: { sku: str }, include: productIncludes });
    if (bySku) return bySku;
    const numeric = Number(str);
    if (Number.isInteger(numeric) && numeric > 0) {
      return Product.findByPk(numeric, { include: productIncludes });
    }
    return null;
  },
  findByIdentifiers: async (identifiers = []) => {
    const cleaned = Array.from(
      new Set(
        identifiers
          .map((item) => String(item || "").trim())
          .filter((item) => item.length > 0 && item.length <= 64),
      ),
    );
    if (cleaned.length === 0) return [];

    const numericIds = cleaned
      .filter((item) => /^\d+$/.test(item))
      .map((item) => Number(item))
      .filter((num) => Number.isSafeInteger(num) && num > 0);

    const { Op } = DB.Sequelize;
    const orClauses = [{ sku: { [Op.in]: cleaned } }];
    if (numericIds.length > 0) {
      orClauses.push({ id: { [Op.in]: numericIds } });
    }

    return Product.findAll({
      where: {
        isActive: true,
        [Op.or]: orClauses,
      },
      include: productIncludes,
    });
  },
  findMaxSortControl: async () => {
    const max = await Product.max("sortControl");
    return Number.isFinite(max) ? max : 0;
  },
  findAllIds: async () => Product.findAll({ attributes: ["id"] }),
  reorder: async (ids, t) => batchReorder(Product, ids, t),
  create: async (payload, t) => Product.create(payload, { transaction: t }),
  update: async (product, payload, t) => product.update(payload, { transaction: t }),
  destroy: async (product, t) => product.destroy({ transaction: t }),
};
