const DB = require("../src/models");
const { buildDbQuery } = require("../src/services/product/queryBuilder");
const { buildQueryOrder } = require("../src/services/product/queryOrder");

describe("PM-03: product price filtering and sorting", () => {
  test("maxPrice <= 0 returns empty result", () => {
    expect(buildDbQuery({ maxPrice: 0 }).empty).toBe(true);
    expect(buildDbQuery({ maxPrice: -50 }).empty).toBe(true);
  });

  test("maxPrice > 0 excludes unpriced items (price <= 0) and accounts for expired discounts", () => {
    const built = buildDbQuery({ maxPrice: 100 });
    expect(built.empty).toBe(false);
    const andClauses = built.where[DB.Sequelize.Op.and];
    expect(Array.isArray(andClauses)).toBe(true);

    const priceClause = andClauses.find((c) => Array.isArray(c[DB.Sequelize.Op.or]));
    expect(priceClause).toBeDefined();
    const branches = priceClause[DB.Sequelize.Op.or];
    expect(branches).toHaveLength(2);
    // Branch 1: active selling price strictly > 0 and <= 100
    expect(branches[0].price).toEqual({
      [DB.Sequelize.Op.gt]: 0,
      [DB.Sequelize.Op.lte]: 100,
    });
    // Branch 2: expired discount falls back to oldPrice strictly > 0 and <= 100
    expect(branches[1].oldPrice).toEqual({
      [DB.Sequelize.Op.gt]: 0,
      [DB.Sequelize.Op.lte]: 100,
    });
  });

  test("deals tab requires selling price > 0", () => {
    const built = buildDbQuery({ tab: "deals" });
    const andClauses = built.where[DB.Sequelize.Op.and];
    expect(andClauses).toEqual(
      expect.arrayContaining([{ price: { [DB.Sequelize.Op.gt]: 0 } }]),
    );
  });

  test("price-asc and price-desc place unpriced items last using effective price SQL", () => {
    const asc = buildQueryOrder("price-asc", undefined, "");
    const desc = buildQueryOrder("price-desc", undefined, "");
    expect(asc[0][0].val).toContain("<= 0");
    expect(asc[0][1]).toBe("ASC");
    expect(asc[1][1]).toBe("ASC");
    expect(asc[1][0].val).toContain("discountEndsAt");

    expect(desc[0][0].val).toContain("<= 0");
    expect(desc[0][1]).toBe("ASC");
    expect(desc[1][1]).toBe("DESC");
    expect(desc[1][0].val).toContain("discountEndsAt");
  });
});
