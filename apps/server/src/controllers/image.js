const DB = require("../models");
const { File } = DB.models;
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const cache = require("../utils/cache");
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
  PROMO_BANNERS_ALL_KEY,
  HERO_SLIDES_ALL_KEY,
} = require("../constants/cache");

const TABLE_CACHE_KEYS = {
  products: [PRODUCTS_ALL_KEY, PRODUCTS_HOME_KEY, `${PRODUCTS_HOME_KEY}:card`, CATEGORIES_ALL_KEY],
  categories: [CATEGORIES_ALL_KEY, PRODUCTS_ALL_KEY, PRODUCTS_HOME_KEY, `${PRODUCTS_HOME_KEY}:card`],
  deals: [DEALS_ALL_KEY],
  promo_banners: [PROMO_BANNERS_ALL_KEY],
  hero_slides: [HERO_SLIDES_ALL_KEY],
  about: ["about-settings:data"],
  logo: ["site-settings:data"],
};

module.exports = {
  deleteImage: catchAsync(async (req, res, next) => {
    const file = await File.findOne({ where: { id: req.params.id } });
    if (!file) return next(new AppError("Image not found.", 404));
    const keys = TABLE_CACHE_KEYS[file.table_name] || [];
    await file.destroy();
    const ops = keys.map((k) => cache.del(k));
    if ((file.table_name === "products" || file.table_name === "categories") && typeof cache.set === "function") {
      ops.push(cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400));
    }
    if (ops.length > 0) {
      await Promise.all(ops);
    }
    res.status(200).json({
      message: "Image and associated files deleted successfully!",
    });
  }),
};
