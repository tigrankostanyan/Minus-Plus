const { serializeFiles } = require("../../utils/fileDto");
const { filterCompatiblePackOptions } = require("../../utils/packPrice");

function resolveEffectivePricing(plain) {
  const rawPrice = Number(plain.price);
  const rawOldPrice =
    plain.oldPrice !== null && plain.oldPrice !== undefined ? Number(plain.oldPrice) : null;
  const discountEndsAtIso = plain.discountEndsAt
    ? new Date(plain.discountEndsAt).toISOString()
    : null;
  const discountExpired =
    Boolean(discountEndsAtIso) && new Date(discountEndsAtIso).getTime() <= Date.now();

  if (discountExpired && rawOldPrice !== null && rawOldPrice > rawPrice) {
    return {
      price: rawOldPrice,
      oldPrice: null,
      discountEndsAt: null,
    };
  }
  return {
    price: rawPrice,
    oldPrice: rawOldPrice,
    discountEndsAt: rawOldPrice !== null && rawOldPrice > rawPrice ? discountEndsAtIso : null,
  };
}

function buildProductFileUrl(file) {
  if (!file?.name || !file?.ext) return null;
  const cleanExt = String(file.ext).startsWith(".") ? String(file.ext).slice(1) : file.ext;
  return `/images/products/large/${file.name}.${cleanExt}`;
}

function serializeProduct(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const pricing = resolveEffectivePricing(plain);
  const activeDeal = Array.isArray(plain.deals)
    ? plain.deals.find(
        (d) => d.isActive && (!d.endsAt || new Date(d.endsAt).getTime() > Date.now()),
      )
    : null;
  return {
    id: plain.sku,
    dbId: plain.id,
    slug: plain.slug,
    name: plain.name,
    category: plain.category?.slug || "",
    categoryLabel: plain.category?.name || "",
    subcategory: plain.subcategory?.slug || "",
    subcategoryLabel: plain.subcategory?.name || "",
    price: pricing.price,
    ...(pricing.oldPrice !== null ? { oldPrice: pricing.oldPrice } : {}),
    ...(pricing.discountEndsAt ? { discountEndsAt: pricing.discountEndsAt } : {}),
    unit: plain.unit,
    producer: plain.producer,
    stock: Number(plain.stock || 0),
    image: plain.image || "",
    gallery: Array.isArray(plain.gallery) ? plain.gallery : [],
    files: serializeFiles(plain.files),
    ...(plain.badge ? { badge: plain.badge } : {}),
    description: plain.description || "",
    specs: plain.specs || {
      weight: plain.unit,
      origin: "Հայաստան",
      shelfLife: "",
      storage: "",
    },
    packOptions: filterCompatiblePackOptions(plain.unit, plain.packOptions),
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    isPopular: Boolean(plain.isPopular),
    isFeatured: Boolean(plain.isFeatured),
    isNew: Boolean(plain.isNew),
    isTopSelling: Boolean(plain.isTopSelling),
    isTrending: Boolean(plain.isTrending),
    isDealOfTheDay: Boolean(activeDeal),
    ...(activeDeal
      ? { dealEndsAtHours: Number(activeDeal.endsAtOffsetHours || 24) }
      : {}),
    ...(plain.updatedAt ? { updatedAt: new Date(plain.updatedAt).toISOString() } : {}),
    isActive: Boolean(plain.isActive),
  };
}

function serializeProductCard(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const files = serializeFiles(plain.files);
  const mainFile = files.find((f) => f.name_used === "product_img") || files[0];
  const mainUrl = buildProductFileUrl(mainFile) || plain.image || "";

  const rawGalleryFiles = files
    .filter((f) => f.name_used === "product_gallery")
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const gallerySource = rawGalleryFiles.length > 0 ? rawGalleryFiles : files;
  const fileGalleryUrls = gallerySource.map(buildProductFileUrl).filter(Boolean);
  const plainGallery = Array.isArray(plain.gallery) ? plain.gallery : [];
  const mergedGallery =
    fileGalleryUrls.length > 0
      ? mainUrl && !fileGalleryUrls.includes(mainUrl)
        ? [mainUrl, ...fileGalleryUrls]
        : fileGalleryUrls
      : plainGallery.length > 0
        ? plainGallery
        : mainUrl
          ? [mainUrl]
          : [];

  const pricing = resolveEffectivePricing(plain);
  return {
    id: plain.sku,
    dbId: plain.id,
    slug: plain.slug,
    name: plain.name,
    category: plain.category?.slug || "",
    categoryLabel: plain.category?.name || "",
    subcategory: plain.subcategory?.slug || "",
    subcategoryLabel: plain.subcategory?.name || "",
    price: pricing.price,
    ...(pricing.oldPrice !== null ? { oldPrice: pricing.oldPrice } : {}),
    ...(pricing.discountEndsAt ? { discountEndsAt: pricing.discountEndsAt } : {}),
    unit: plain.unit,
    producer: plain.producer,
    stock: Number(plain.stock || 0),
    image: mainUrl,
    gallery: mergedGallery,
    ...(plain.badge ? { badge: plain.badge } : {}),
    packOptions: filterCompatiblePackOptions(plain.unit, plain.packOptions),
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    isPopular: Boolean(plain.isPopular),
    isFeatured: Boolean(plain.isFeatured),
    isNew: Boolean(plain.isNew),
    isTopSelling: Boolean(plain.isTopSelling),
    isTrending: Boolean(plain.isTrending),
    isActive: Boolean(plain.isActive),
    ...(plain.updatedAt ? { updatedAt: new Date(plain.updatedAt).toISOString() } : {}),
  };
}

module.exports = {
  resolveEffectivePricing,
  buildProductFileUrl,
  serializeProduct,
  serializeProductCard,
};
