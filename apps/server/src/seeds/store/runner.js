"use strict";

const fs = require("fs");
const path = require("path");
const DB = require("../../models");
const cache = require("../../utils/cache");
const { seedAdmin } = require("../seedAdmin");
const {
  PRODUCTS_ALL_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
  PROMO_BANNERS_ALL_KEY,
  HERO_SLIDES_ALL_KEY,
  CONTACTS_KEY,
} = require("../../constants/cache");
const { CATEGORIES_DATA } = require("./categoriesData");
const { PRODUCTS_DAIRY_PRODUCE } = require("./productsDairyProduce");
const { PRODUCTS_BAKERY_PANTRY } = require("./productsBakeryPantry");
const { PRODUCTS_SPECIALTY } = require("./productsSpecialty");
const {
  DEALS_DATA,
  PROMO_BANNERS_DATA,
  HERO_SLIDES_DATA,
  DELIVERY_DISTRICTS,
} = require("./marketingData");

const PRODUCTS_DATA = [
  ...PRODUCTS_DAIRY_PRODUCE,
  ...PRODUCTS_BAKERY_PANTRY,
  ...PRODUCTS_SPECIALTY,
];

async function ensureDefaultSiteLogo(SiteSetting) {
  const [setting] = await SiteSetting.findOrCreate({
    where: { id: 1 },
    defaults: { id: 1 },
  });
  await setting.reload({ include: [{ association: "files" }] });

  const hasLogo = (setting.files || []).some((f) => f.name_used === "logo_img");
  if (hasLogo || setting.logo_url) return;

  const logoDir = path.resolve(__dirname, "../../../public/images/logo");
  const targetPath = path.join(logoDir, "plus-minus-logo.webp");
  if (!fs.existsSync(targetPath)) return;

  const stat = fs.statSync(targetPath);
  await setting.createFile({
    table_name: "logo",
    row_id: setting.id,
    name_original: "logo.webp",
    name_used: "logo_img",
    name: "plus-minus-logo",
    ext: "webp",
    type: "image/webp",
    sizes: { size: stat.size, width: 240, height: 120 },
  });
}

async function seedCategoriesAndSubcategories(Category, Subcategory) {
  const categoryMap = new Map();
  const subcategoryMap = new Map();

  for (let i = 0; i < CATEGORIES_DATA.length; i++) {
    const c = CATEGORIES_DATA[i];
    const [cat, created] = await Category.findOrCreate({
      where: { slug: c.slug },
      defaults: {
        slug: c.slug,
        name: c.name,
        shortName: c.shortName,
        bgClass: c.bgClass,
        iconName: c.iconName,
        accentColor: c.accentColor,
        sortControl: i + 1,
        isActive: true,
      },
    });
    if (!created) {
      await cat.update({
        name: c.name,
        shortName: c.shortName,
        bgClass: c.bgClass,
        iconName: c.iconName,
        accentColor: c.accentColor,
        sortControl: i + 1,
      });
    }
    categoryMap.set(c.slug, cat);

    for (let j = 0; j < c.subcategories.length; j++) {
      const s = c.subcategories[j];
      const [sub, subCreated] = await Subcategory.findOrCreate({
        where: { slug: s.slug },
        defaults: {
          categoryId: cat.id,
          slug: s.slug,
          name: s.name,
          sortControl: j + 1,
        },
      });
      if (!subCreated) {
        await sub.update({
          categoryId: cat.id,
          name: s.name,
          sortControl: j + 1,
        });
      }
      subcategoryMap.set(s.slug, sub);
    }
  }

  return { categoryMap, subcategoryMap };
}

async function seedProducts(Product, categoryMap, subcategoryMap) {
  const productMap = new Map();

  for (let i = 0; i < PRODUCTS_DATA.length; i++) {
    const p = PRODUCTS_DATA[i];
    const cat = categoryMap.get(p.categorySlug);
    const sub = subcategoryMap.get(p.subcategorySlug);
    const payload = {
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      categoryId: cat.id,
      subcategoryId: sub.id,
      price: p.price,
      oldPrice: p.oldPrice,
      unit: p.unit,
      producer: p.producer,
      stock: p.stock,
      image: p.image,
      gallery: p.gallery,
      badge: p.badge,
      description: p.description,
      specs: p.specs,
      packOptions: p.packOptions,
      tags: p.tags,
      isPopular: Boolean(p.isPopular),
      isFeatured: Boolean(p.isFeatured),
      isNew: Boolean(p.isNew),
      isTopSelling: Boolean(p.isTopSelling),
      isTrending: Boolean(p.isTrending),
      isActive: true,
      sortControl: i + 1,
    };

    const [product, created] = await Product.findOrCreate({
      where: { sku: p.sku },
      defaults: payload,
    });
    if (!created && process.env.SEED_OVERWRITE_LIVE === "true") {
      await product.update(payload);
    }
    productMap.set(p.sku, product);
  }

  return productMap;
}

async function seedMarketingEntities(Deal, PromoBanner, HeroSlide, productMap) {
  for (let i = 0; i < DEALS_DATA.length; i++) {
    const d = DEALS_DATA[i];
    const product = productMap.get(d.productSku);
    const payload = {
      code: d.code,
      productId: product.id,
      name: d.name,
      producer: d.producer,
      price: d.price,
      oldPrice: d.oldPrice,
      image: d.image,
      endsAtOffsetHours: d.endsAtOffsetHours,
      isActive: true,
      sortControl: i + 1,
    };
    const [deal, created] = await Deal.findOrCreate({
      where: { code: d.code },
      defaults: payload,
    });
    if (!created) await deal.update(payload);
  }

  for (let i = 0; i < PROMO_BANNERS_DATA.length; i++) {
    const b = PROMO_BANNERS_DATA[i];
    const payload = { ...b, isActive: true, sortControl: i + 1 };
    const [banner, created] = await PromoBanner.findOrCreate({
      where: { code: b.code },
      defaults: payload,
    });
    if (!created) await banner.update(payload);
  }

  for (let i = 0; i < HERO_SLIDES_DATA.length; i++) {
    const h = HERO_SLIDES_DATA[i];
    const payload = { ...h, isActive: true, sortControl: i + 1 };
    const [slide, created] = await HeroSlide.findOrCreate({
      where: { code: h.code },
      defaults: payload,
    });
    if (!created) await slide.update(payload);
  }
}

async function seedStore() {
  const {
    Category,
    Subcategory,
    Product,
    Deal,
    PromoBanner,
    HeroSlide,
    Contact,
    AboutSetting,
    SiteSetting,
  } = DB.models;

  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && process.env.ALLOW_PROD_SEED_ALTER !== "true") {
    await DB.con.authenticate();
    console.log("Database connection verified (alter skipped in production).");
  } else {
    await DB.con.sync({ alter: true });
    console.log("Database schema synchronized.");
  }

  const { categoryMap, subcategoryMap } = await seedCategoriesAndSubcategories(
    Category,
    Subcategory,
  );
  const productMap = await seedProducts(Product, categoryMap, subcategoryMap);
  await seedMarketingEntities(Deal, PromoBanner, HeroSlide, productMap);

  const existingContact = await Contact.findOne();
  if (!existingContact) {
    await Contact.create({
      email: "info@plusminus.am",
      address: "Ազատության հրպ. 1, Ք․ Արթիկ",
      phone: "+37410500888",
      companyName: "«Plus-Minus» Առցանց Սուպերմարկետ",
      map_iframe: "https://maps.google.com/?q=Artik,Armenia",
      workingHours: { daily: "09:00 - 23:00" },
      freeDeliveryThreshold: 10000,
      deliveryFee: 800,
      defaultDeliveryDistrict: "Ք․ Արթիկ",
      deliveryDistricts: DELIVERY_DISTRICTS,
    });
  }

  await AboutSetting.findOrCreate({ where: { id: 1 }, defaults: { id: 1 } });
  await ensureDefaultSiteLogo(SiteSetting);
  await seedAdmin();

  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
    cache.del(PROMO_BANNERS_ALL_KEY),
    cache.del(HERO_SLIDES_ALL_KEY),
    cache.del(CONTACTS_KEY),
    cache.del("site-settings:data"),
  ]).catch(() => {});

  console.log(
    `Seeded Plus-Minus store: ${CATEGORIES_DATA.length} categories, ${PRODUCTS_DATA.length} products, ${DEALS_DATA.length} deals, ${PROMO_BANNERS_DATA.length} promo banners, ${HERO_SLIDES_DATA.length} hero slides.`,
  );
}

module.exports = { seedStore };
