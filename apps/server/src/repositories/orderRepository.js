const DB = require("../models");
const { Order, OrderItem, Product, User } = DB.models;
const {
  ORDER_SEARCH_ATTRIBUTES,
  syncOrderSearchTokens,
  hasUnindexedOrders,
} = require("./order/searchSql");
const {
  findSearchCandidateIds,
  fetchOrderSearchChunk,
} = require("./order/searchQuery");

const orderItemsInclude = {
  model: OrderItem,
  as: "items",
  separate: true,
  include: [
    {
      model: Product,
      as: "product",
      attributes: ["id", "image"],
      required: false,
      include: [
        {
          association: "files",
          attributes: ["id", "name", "ext", "name_used", "sort"],
          required: false,
        },
      ],
    },
  ],
};

const orderIncludes = [
  orderItemsInclude,
  {
    model: User,
    as: "user",
    attributes: ["id", "name", "email", "phone"],
    required: false,
  },
];

module.exports = {
  ORDER_SEARCH_ATTRIBUTES,
  findAndCountAll: async ({ where = {}, limit = 20, offset = 0 } = {}) =>
    Order.findAndCountAll({
      where,
      include: orderIncludes,
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
      limit,
      offset,
      distinct: true,
    }),
  findById: async (id) => Order.findByPk(id, { include: orderIncludes }),
  findByOrderNumber: async (orderNumber) =>
    Order.findOne({
      where: { orderNumber: String(orderNumber || "").trim().toUpperCase() },
      include: [orderItemsInclude],
    }),
  syncOrderSearchTokens,
  hasUnindexedOrders,
  findSearchCandidateIds,
  fetchOrderSearchChunk,
};
