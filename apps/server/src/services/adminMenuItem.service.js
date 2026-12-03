const AppError = require("../utils/appError");
const dbCon = require("../utils/db");
const repo = require("../repositories/adminMenuItemRepository");
const { normalizeReorderIds } = require("../utils/reorder");
const { rollbackQuietly } = require("../utils/transaction");

const DEFAULT_MENU_TAB_KEYS = [
  "dashboard",
  "orders",
  "products",
  "categories",
  "deals",
  "promo-banners",
  "hero-slides",
  "customers",
  "site-content",
  "faq",
];

async function list() {
  const existing = await repo.findAll();
  const present = new Set(existing.map((item) => item.tabKey));
  const missing = DEFAULT_MENU_TAB_KEYS.filter((key) => !present.has(key));
  if (missing.length === 0) return existing;
  const maxSort = await repo.findMaxSortControl();
  await repo.bulkCreate(
    missing.map((tabKey, idx) => ({
      tabKey,
      sortControl: maxSort + idx + 1,
    })),
  );
  return repo.findAll();
}

async function reorder(ids) {
  const numericIds = await normalizeReorderIds(ids, () => repo.findAllIds(), {
    empty: "ids must be a non-empty array",
    invalid: "Invalid id in ids",
    duplicate: "ids must not contain duplicates",
    coverage: "ids must cover every existing item",
  });
  const t = await dbCon.con.transaction();
  try {
    await repo.reorder(numericIds, t);
    await t.commit();
  } catch {
    await rollbackQuietly(t);
    throw new AppError("Reorder failed", 500);
  }
}

module.exports = { list, reorder };