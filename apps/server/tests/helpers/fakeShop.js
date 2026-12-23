"use strict";

/**
 * Isolated in-memory shop used by the scenario/e2e tests.
 * No MySQL, no Redis, no network: the real order services run against these fakes,
 * so real orders and stored data can never be touched.
 */

const Op = { or: Symbol("or"), and: Symbol("and"), gt: Symbol("gt"), lt: Symbol("lt"), like: Symbol("like") };

const state = {
  products: new Map(),
  deals: [],
  orders: [],
  items: [],
  contact: null,
  nextOrderId: 1,
  nextItemId: 1,
  txQueue: Promise.resolve(),
  txCount: 0,
};

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function resetShop() {
  state.products = new Map();
  state.deals = [];
  state.orders = [];
  state.items = [];
  state.nextOrderId = 1;
  state.nextItemId = 1;
  state.txQueue = Promise.resolve();
  state.txCount = 0;
  state.contact = {
    freeDeliveryThreshold: 10000,
    deliveryFee: 800,
    defaultDeliveryDistrict: "Ք․ Արթիկ",
    deliveryDistricts: ["Ք․ Արթիկ", "Ք․ Մարալիկ"],
  };
}

function wrapProduct(row) {
  const product = {
    ...row,
    async update(vals) {
      Object.assign(product, vals);
      Object.assign(state.products.get(product.id), clone(vals));
      return product;
    },
  };
  return product;
}

function addProduct(overrides = {}) {
  const id = overrides.id ?? state.products.size + 1;
  const row = {
    id,
    sku: `pm-${id}`,
    name: `Ապրանք ${id}`,
    price: 1000,
    oldPrice: null,
    discountEndsAt: null,
    unit: "1 հատ",
    packOptions: ["1 հատ"],
    stock: 10,
    isActive: true,
    image: null,
    variants: [],
    ...overrides,
  };
  state.products.set(id, row);
  return row;
}

function wrapOrder(row) {
  const order = {
    ...row,
    async update(vals) {
      Object.assign(order, vals);
      Object.assign(row, vals);
      return order;
    },
  };
  return order;
}

function matchesWhere(row, where = {}) {
  return Object.entries(where).every(([key, cond]) => {
    if (Array.isArray(cond)) return cond.includes(row[key]);
    return row[key] === cond;
  });
}

const ProductModel = {
  async findAll({ where = {} } = {}) {
    const rows = Array.from(state.products.values());
    const orCond = where[Op.or];
    const hit = orCond
      ? rows.filter((r) => orCond.some((c) => matchesWhere(r, c)))
      : rows.filter((r) => matchesWhere(r, where));
    return hit.sort((a, b) => a.id - b.id).map(wrapProduct);
  },
  async findOne() {
    return null;
  },
};

const DealModel = {
  async findAll({ where = {} } = {}) {
    return state.deals.filter(
      (d) =>
        (!where.productId || where.productId.includes(d.productId)) &&
        (where.isActive === undefined || d.isActive === where.isActive),
    );
  },
};

const OrderModel = {
  async create(data) {
    const row = { id: state.nextOrderId++, createdAt: new Date(), deletedAt: null, ...clone(data) };
    state.orders.push(row);
    return wrapOrder(row);
  },
  async findOne({ where = {} } = {}) {
    const row = state.orders.find((o) => matchesWhere(o, where));
    if (!row) return null;
    const order = wrapOrder(row);
    order.items = state.items.filter((i) => i.orderId === row.id);
    return order;
  },
  async findByPk(id) {
    const row = state.orders.find((o) => o.id === Number(id));
    return row ? wrapOrder(row) : null;
  },
};

const OrderItemModel = {
  async bulkCreate(rows) {
    const created = rows.map((r) => ({ id: state.nextItemId++, stockUnitsStatus: "verified", ...clone(r) }));
    state.items.push(...created);
    return created;
  },
  async findAll({ where = {} } = {}) {
    return state.items.filter((i) => matchesWhere(i, where));
  },
};

const ContactModel = {
  async findOne() {
    return state.contact;
  },
};

const modelsMock = {
  Sequelize: { Op },
  models: {
    Product: ProductModel,
    Deal: DealModel,
    Order: OrderModel,
    OrderItem: OrderItemModel,
    Contact: ContactModel,
  },
};

/**
 * Serialised transactions emulate InnoDB `SELECT ... FOR UPDATE` row locking
 * and roll product stock back when the unit of work throws.
 */
const transactionMock = {
  runInTransaction(work) {
    const run = async () => {
      state.txCount++;
      const snapshot = {
        products: clone(Array.from(state.products.entries())),
        orders: state.orders.length,
        items: state.items.length,
      };
      const tx = { LOCK: { UPDATE: "UPDATE" }, finished: false, commit: async () => {}, rollback: async () => {} };
      try {
        return await work(tx);
      } catch (err) {
        state.products = new Map(snapshot.products);
        state.orders.length = snapshot.orders;
        state.items.length = snapshot.items;
        throw err;
      }
    };
    const result = state.txQueue.then(run, run);
    state.txQueue = result.catch(() => {});
    return result;
  },
};

const repoMock = {
  async findById(id) {
    const row = state.orders.find((o) => o.id === Number(id));
    return row ? { ...row, items: state.items.filter((i) => i.orderId === row.id) } : null;
  },
  syncOrderSearchTokens: async () => {},
};

module.exports = {
  state,
  resetShop,
  addProduct,
  modelsMock,
  transactionMock,
  repoMock,
  Op,
};
