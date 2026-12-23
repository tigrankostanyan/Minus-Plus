const DB = require("../models");
const { batchReorder } = require("../utils/batchReorder");
const { Category, Subcategory, Product } = DB.models;

module.exports = {
  findLookup: async () => {
    const [categories, subcategories] = await Promise.all([
      Category.findAll({
        attributes: ["id", "slug", "name"],
        order: [
          ["sortControl", "ASC"],
          ["id", "ASC"],
        ],
        raw: true,
      }),
      Subcategory.findAll({
        attributes: ["id", "categoryId", "parentId", "slug", "name"],
        order: [
          ["sortControl", "ASC"],
          ["id", "ASC"],
        ],
        raw: true,
      }),
    ]);
    return { categories: categories || [], subcategories: subcategories || [] };
  },
  findAll: async ({ includeInactive = false } = {}) => {
    const where = includeInactive ? {} : { isActive: true };
    return Category.findAll({
      where,
      include: [
        {
          model: Subcategory,
          as: "subcategories",
          separate: true,
          include: [{ association: "files" }],
          order: [
            ["sortControl", "ASC"],
            ["id", "ASC"],
          ],
        },
        {
          association: "files",
        },
      ],
      order: [
        ["sortControl", "ASC"],
        ["id", "ASC"],
      ],
    });
  },
  findProductCounts: async ({ includeInactive = false } = {}) => {
    const rows = await Product.findAll({
      where: includeInactive ? {} : { isActive: true },
      attributes: [
        "categoryId",
        "subcategoryId",
        [DB.Sequelize.fn("COUNT", DB.Sequelize.col("id")), "cnt"],
      ],
      group: ["categoryId", "subcategoryId"],
      raw: true,
    });
    const categoryCounts = new Map();
    const subcategoryCounts = new Map();
    for (const row of rows || []) {
      const count = Number(row.cnt || 0);
      if (row.categoryId != null) {
        categoryCounts.set(row.categoryId, (categoryCounts.get(row.categoryId) || 0) + count);
      }
      if (row.subcategoryId != null) {
        subcategoryCounts.set(
          row.subcategoryId,
          (subcategoryCounts.get(row.subcategoryId) || 0) + count,
        );
      }
    }
    return { categoryCounts, subcategoryCounts };
  },
  findById: async (id) =>
    Category.findByPk(id, {
      include: [
        { model: Subcategory, as: "subcategories", include: [{ association: "files" }] },
        { association: "files" },
      ],
    }),
  findBySlug: async (slug) =>
    Category.findOne({
      where: { slug },
      include: [
        { model: Subcategory, as: "subcategories", include: [{ association: "files" }] },
        { association: "files" },
      ],
    }),
  findMaxSortControl: async () => {
    const max = await Category.max("sortControl");
    return Number.isFinite(max) ? max : 0;
  },
  findAllIds: async () => Category.findAll({ attributes: ["id"] }),
  reorder: async (ids, t) => batchReorder(Category, ids, t),
  create: async (payload, t) => Category.create(payload, { transaction: t }),
  update: async (category, payload, t) => category.update(payload, { transaction: t }),
  destroy: async (category, t) => category.destroy({ transaction: t }),
};
