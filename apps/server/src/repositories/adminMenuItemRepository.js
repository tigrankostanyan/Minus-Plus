const DB = require("../models");
const { batchReorder } = require("../utils/batchReorder");
const { AdminMenuItem } = DB.models;

module.exports = {
  findAll: async () =>
    AdminMenuItem.findAll({
      order: [["sortControl", "ASC"]],
    }),

  findMaxSortControl: async () => {
    const row = await AdminMenuItem.findOne({
      attributes: [
        [DB.Sequelize.fn("MAX", DB.Sequelize.col("sortControl")), "max"],
      ],
      raw: true,
    });
    return row && typeof row.max === "number" ? row.max : 0;
  },

  findAllIds: async () => AdminMenuItem.findAll({ attributes: ["id"] }),

  reorder: async (ids, t) => batchReorder(AdminMenuItem, ids, t),

  create: async (payload) => AdminMenuItem.create(payload),

  bulkCreate: async (items) => AdminMenuItem.bulkCreate(items),
};