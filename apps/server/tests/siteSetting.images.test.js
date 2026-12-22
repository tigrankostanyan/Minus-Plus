"use strict";

const mockTx = {
  finished: undefined,
  commit: jest.fn(async () => {
    mockTx.finished = "commit";
  }),
  rollback: jest.fn(async () => {
    mockTx.finished = "rollback";
  }),
};

jest.mock("../src/utils/transaction", () => ({
  runInTransaction: jest.fn(async (work) => {
    const res = await work(mockTx);
    if (!mockTx.finished) await mockTx.rollback();
    return res;
  }),
}));

const mockCacheDel = jest.fn(async () => {});
jest.mock("../src/utils/cache", () => ({
  get: jest.fn(async () => null),
  set: jest.fn(async () => {}),
  del: (...args) => mockCacheDel(...args),
}));

const mockFindOne = jest.fn();
jest.mock("../src/models", () => ({
  models: {
    SiteSetting: {
      findOne: (...args) => mockFindOne(...args),
      create: jest.fn(),
    },
  },
}));

const siteSettingCtrl = require("../src/controllers/siteSetting");

function makeReqRes({ params = {}, body = {}, files = null } = {}) {
  const req = { params, body, files, time: Date.now() };
  const res = {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
  const next = jest.fn();
  return { req, res, next };
}

beforeEach(() => {
  mockTx.finished = undefined;
  jest.clearAllMocks();
});

describe("SiteSetting backend-served images", () => {
  test("getSiteSettings returns backend /images/... defaults and strictly matches each uploaded slot without cross-slot leaks", async () => {
    mockFindOne.mockResolvedValueOnce({
      get: () => ({
        id: 1,
        logo_url: null,
        notificationSettings: { secret: "x" },
        files: [
          { name_used: "delivery_van_img", name: "custom-van", ext: "webp" },
        ],
      }),
    });

    const { req, res, next } = makeReqRes();
    siteSettingCtrl.getSiteSettings(req, res, next);
    await new Promise((r) => setImmediate(r));

    expect(next).not.toHaveBeenCalled();
    expect(res.payload?.data?.siteImages).toEqual({
      logo: "/images/logo/plus-minus-logo.webp",
      deliveryVan: "/images/logo/custom-van.webp",
      deliveryPromo: "/images/site/delivery-promo.webp",
      shopBanner: "/images/site/shop-banner.webp",
      shopBannerMobile: "/images/site/shop-banner-mobile.webp",
      ogDefault: "/images/site/og-default.jpg",
      favicon: "/images/site/favicon.png",
    });
  });

  test("deleteSiteImage rejects invalid slot names with 400", async () => {
    const { req, res, next } = makeReqRes({ params: { nameUsed: "evil_slot" } });
    siteSettingCtrl.deleteSiteImage(req, res, next);
    await new Promise((r) => setImmediate(r));

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  test("deleteSiteImage destroys the matching uploaded slot and clears cache", async () => {
    const destroyVan = jest.fn(async () => {});
    const destroyLogo = jest.fn(async () => {});
    mockFindOne.mockResolvedValueOnce({
      id: 1,
      files: [
        { name_used: "logo_img", name: "logo-1", ext: "webp", destroy: destroyLogo },
        { name_used: "delivery_van_img", name: "van-1", ext: "webp", destroy: destroyVan },
      ],
    });

    const { req, res, next } = makeReqRes({ params: { nameUsed: "delivery_van_img" } });
    siteSettingCtrl.deleteSiteImage(req, res, next);
    await new Promise((r) => setImmediate(r));

    expect(next).not.toHaveBeenCalled();
    expect(destroyVan).toHaveBeenCalledTimes(1);
    expect(destroyLogo).not.toHaveBeenCalled();
    expect(mockCacheDel).toHaveBeenCalledWith("site-settings:data");
    expect(res.statusCode).toBe(204);
  });
});
