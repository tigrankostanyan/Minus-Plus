"use strict";

const {
  filterCompatiblePackOptions,
  parsePackMeasure,
} = require("../../utils/packPrice");
const {
  STRESS_SKU_PREFIX,
  FLAVOR_MODIFIERS,
  ORIGINS,
  TAG_POOL,
  BADGES,
} = require("./constants");

// Deterministic PRNG for reproducible stress-test data generation.
function createRng(seed = 20261127) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function resolveActiveGroup(sub, groupIdx) {
  if (!Array.isArray(sub.groups) || sub.groups.length === 0) {
    return null;
  }
  const allGroupItems = [];
  for (const g of sub.groups) {
    for (const item of g.items) {
      allGroupItems.push({ group: g, item });
    }
  }
  return allGroupItems[groupIdx % allGroupItems.length];
}

function buildProductPayloads({
  toCreate,
  maxSeq,
  maxSort,
  tree,
  categoryMap,
  subcategoryMap,
  subImageKeys,
}) {
  const flatSubs = [];
  for (const cat of tree) {
    for (const sub of cat.subcategories) {
      flatSubs.push({ cat, sub });
    }
  }

  const rng = createRng(20261127 + maxSeq);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;

  const productPayloads = [];
  const productImageAssignments = [];

  for (let i = 0; i < toCreate; i++) {
    const globalIdx = maxSeq + i;
    const { cat, sub } = flatSubs[globalIdx % flatSubs.length];
    const seq = maxSeq + i + 1;
    const sku = `${STRESS_SKU_PREFIX}${String(seq).padStart(4, "0")}`;
    const slug = `${sub.slug}-${seq}`;

    const groupIdx = Math.floor(globalIdx / flatSubs.length);
    const activeGroup = resolveActiveGroup(sub, groupIdx);

    const groupBrands = activeGroup?.group.brands || sub.brands;
    const groupUnits = activeGroup?.group.units || sub.units;
    const groupPriceRange = activeGroup?.group.priceRange || sub.priceRange;

    const brand = groupBrands[(groupIdx + globalIdx) % groupBrands.length];
    const baseItem = activeGroup
      ? activeGroup.item
      : sub.items[groupIdx % sub.items.length];
    const unit =
      groupUnits[
        (globalIdx + Math.floor(rng() * groupUnits.length)) % groupUnits.length
      ];
    const mod = FLAVOR_MODIFIERS[Math.floor(rng() * FLAVOR_MODIFIERS.length)];

    const name = mod
      ? `«${brand}» ${baseItem} ${mod}, ${unit}`
      : `«${brand}» ${baseItem}, ${unit}`;

    const baseMeasureUnit = groupUnits[Math.floor(groupUnits.length / 2)];
    const baseMeasure = parsePackMeasure(baseMeasureUnit);
    const unitMeasure = parsePackMeasure(unit);
    const rawMidPrice = randInt(groupPriceRange[0], groupPriceRange[1]);
    const ratio =
      baseMeasure.value > 0 &&
      unitMeasure.value > 0 &&
      baseMeasure.unitGroup !== "other" &&
      baseMeasure.unitGroup === unitMeasure.unitGroup
        ? unitMeasure.value / baseMeasure.value
        : 1;
    const scaledPrice = Math.min(
      groupPriceRange[1],
      Math.max(groupPriceRange[0], rawMidPrice * ratio),
    );
    const price = Math.max(100, Math.round(scaledPrice / 10) * 10);
    const hasDiscount = rng() < 0.35;
    const discountPct = randInt(8, 28);
    const oldPrice = hasDiscount
      ? Math.round(price / (1 - discountPct / 100) / 10) * 10
      : null;

    // Distribute stock: ~4% out of stock, ~8% low stock, remainder normal.
    const stockRoll = rng();
    const stock =
      stockRoll < 0.04 ? 0 : stockRoll < 0.12 ? randInt(1, 5) : randInt(10, 140);

    const badge = hasDiscount
      ? { type: "sale", label: `-${discountPct}%` }
      : rng() < 0.18
        ? pick(BADGES)
        : null;

    const tags = [];
    for (const t of TAG_POOL) {
      if (rng() < 0.32) tags.push(t);
    }
    if (cat.slug === "organic" && !tags.includes("օրգանական")) {
      tags.push("օրգանական");
    }

    const packOptions = filterCompatiblePackOptions(unit, [unit, ...groupUnits])
      .slice(0, 3)
      .sort((a, b) => parsePackMeasure(a).value - parsePackMeasure(b).value);

    const origin =
      cat.slug === "dairy" || cat.slug === "bakery" || cat.slug === "organic"
        ? ORIGINS[randInt(0, 7)]
        : pick(ORIGINS);

    const catRow = categoryMap.get(cat.slug);
    const subRow = subcategoryMap.get(sub.slug);

    productPayloads.push({
      sku,
      slug,
      name,
      categoryId: catRow.id,
      subcategoryId: subRow.id,
      price,
      oldPrice,
      unit,
      producer: brand,
      stock,
      image: null,
      gallery: [],
      badge,
      description: `${name} — բարձրորակ ապրանք «${brand}» արտադրողից՝ «${cat.name} / ${sub.name}» բաժնից։ Ամենօրյա թարմ մատակարարում Plus-Minus առցանց սուպերմարկետում։`,
      specs: {
        weight: unit,
        origin,
        shelfLife: sub.shelfLife,
        storage: sub.storage,
        calories: `${randInt(25, 520)} կկալ / 100 գ`,
      },
      packOptions,
      tags,
      isPopular: rng() < 0.12,
      isFeatured: rng() < 0.1,
      isNew: rng() < 0.12,
      isTopSelling: rng() < 0.08,
      isTrending: rng() < 0.08,
      isActive: rng() > 0.02,
      sortControl: maxSort + i + 1,
    });

    const keys = subImageKeys.get(sub.slug);
    const primaryKey = keys[globalIdx % keys.length];
    const galleryKey = keys[(globalIdx + 1) % keys.length];
    productImageAssignments.push({ primaryKey, galleryKey, slug });
  }

  return { productPayloads, productImageAssignments };
}

module.exports = {
  createRng,
  buildProductPayloads,
};
