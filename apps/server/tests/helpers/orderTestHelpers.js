"use strict";

const mockTx = {
  LOCK: { UPDATE: "UPDATE" },
  commit: jest.fn(async () => {}),
  rollback: jest.fn(async () => {}),
};

const mockRunInTransaction = jest.fn(async (work) => work(mockTx));
const mockCacheDel = jest.fn(async () => {});
const mockCacheGet = jest.fn(async () => null);
const mockCacheSet = jest.fn(async () => {});
const mockBroadcastAdminOrderEvent = jest.fn();

const mockOrderModel = {
  findOne: jest.fn(),
  findAll: jest.fn(),
  findByPk: jest.fn(),
  create: jest.fn(),
};
const mockOrderItemModel = {
  bulkCreate: jest.fn(async () => []),
  findAll: jest.fn(async () => []),
};
const mockProductModel = {
  findOne: jest.fn(),
  findAll: jest.fn(),
};
const mockDealModel = {
  findAll: jest.fn(async () => []),
};
const mockContactModel = {
  findOne: jest.fn(async () => ({ freeDeliveryThreshold: 10000, deliveryFee: 800 })),
};
const mockRepo = {
  findById: jest.fn(),
  findAndCountAll: jest.fn(),
  syncOrderSearchTokens: jest.fn(async () => {}),
  hasUnindexedOrders: jest.fn(async () => false),
  findSearchCandidateIds: jest.fn(async () => ({ ids: [], overflow: false })),
  fetchOrderSearchChunk: jest.fn(async () => []),
};

jest.mock("../../src/utils/transaction", () => ({
  runInTransaction: (...args) => mockRunInTransaction(...args),
}));
jest.mock("../../src/utils/cache", () => ({
  del: (...args) => mockCacheDel(...args),
  get: (...args) => mockCacheGet(...args),
  set: (...args) => mockCacheSet(...args),
}));
jest.mock("../../src/lib/sse", () => ({
  broadcastAdminOrderEvent: (...args) => mockBroadcastAdminOrderEvent(...args),
}));
jest.mock("../../src/repositories/orderRepository", () => mockRepo);
jest.mock("../../src/models", () => ({
  Sequelize: {
    Op: {
      or: Symbol("or"),
      and: Symbol("and"),
      gt: Symbol("gt"),
      lt: Symbol("lt"),
      like: Symbol("like"),
    },
  },
  models: {
    Order: mockOrderModel,
    OrderItem: mockOrderItemModel,
    Product: mockProductModel,
    Deal: mockDealModel,
    Contact: mockContactModel,
  },
}));

const orderService = require("../../src/services/order.service");

function makeProduct(overrides = {}) {
  return {
    id: 1,
    sku: "pm-1",
    name: "Լավաշ",
    price: 1000,
    unit: "1 հատ",
    packOptions: ["1 հատ"],
    stock: 10,
    isActive: true,
    image: null,
    update: jest.fn(async function (vals) {
      Object.assign(this, vals);
      return this;
    }),
    ...overrides,
  };
}

function makeOrder(status = "PENDING_APPROVAL", extra = {}) {
  return {
    id: 10,
    status,
    deliveryTimeframe: null,
    promoCode: null,
    statusHistory: [{ status, at: "2026-01-01T00:00:00.000Z" }],
    update: jest.fn(async function (vals) {
      Object.assign(this, vals);
      return this;
    }),
    ...extra,
  };
}

const baseOrderBody = {
  customerName: "Արամ Պետրոսյան",
  phone: "091234567",
  address: "Արթիկ, Աբովյան 1",
  deliveryDistrict: "Ք․ Արթիկ",
  payment: "cash",
  notes: "Զանգել դռան զանգը",
  items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
};

function resetOrderMocks() {
  jest.clearAllMocks();
  mockContactModel.findOne.mockResolvedValue({
    freeDeliveryThreshold: 10000,
    deliveryFee: 800,
    defaultDeliveryDistrict: "Ք․ Արթիկ",
    deliveryDistricts: [],
  });
  mockDealModel.findAll.mockResolvedValue([]);
  mockCacheGet.mockResolvedValue(null);
  mockRepo.syncOrderSearchTokens.mockResolvedValue(undefined);
  mockRepo.hasUnindexedOrders.mockResolvedValue(false);
  mockRepo.findSearchCandidateIds.mockResolvedValue({ ids: [], overflow: false });
  mockRepo.fetchOrderSearchChunk.mockResolvedValue([]);
}

module.exports = {
  orderService,
  makeProduct,
  makeOrder,
  baseOrderBody,
  resetOrderMocks,
  mocks: {
    mockTx,
    mockRunInTransaction,
    mockCacheDel,
    mockCacheGet,
    mockCacheSet,
    mockBroadcastAdminOrderEvent,
    mockOrderModel,
    mockOrderItemModel,
    mockProductModel,
    mockDealModel,
    mockContactModel,
    mockRepo,
  },
};
