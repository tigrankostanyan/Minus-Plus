const { serializeFiles } = require("../../utils/fileDto");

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

function resolveProductGalleryUrls(plain, files) {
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
  return { mainUrl, mergedGallery };
}

function serializeVariantSelling(v) {
  const out = {};
  if (typeof v.sku === "string" && v.sku.trim()) out.sku = v.sku.trim();
  if (typeof v.name === "string" && v.name.trim()) out.name = v.name.trim();
  if (typeof v.unit === "string" && v.unit.trim()) out.unit = v.unit.trim();
  if (typeof v.description === "string" && v.description.trim()) out.description = v.description;
  const costPrice = Number(v.costPrice);
  if (Number.isFinite(costPrice) && costPrice > 0) out.costPrice = Math.round(costPrice);
  const price = Number(v.price);
  if (Number.isFinite(price) && price > 0) {
    const pricing = resolveEffectivePricing({
      price,
      oldPrice: v.oldPrice,
      discountEndsAt: v.discountEndsAt,
    });
    out.price = pricing.price;
    if (pricing.oldPrice !== null) out.oldPrice = pricing.oldPrice;
    if (pricing.discountEndsAt) out.discountEndsAt = pricing.discountEndsAt;
  }
  return out;
}

function serializeVariants(rawVariants, mergedGallery, mainUrl) {
  if (!Array.isArray(rawVariants) || rawVariants.length === 0) return [];
  return rawVariants
    .filter((v) => v && typeof v === "object" && v.label && v.color)
    .map((v, idx) => {
      const rawIndices = Array.isArray(v.slideIndices)
        ? v.slideIndices.filter((n) => Number.isInteger(n) && n >= 0)
        : Number.isInteger(v.slideIndex) && v.slideIndex >= 0
          ? [v.slideIndex]
          : [];
      const slideIdx = rawIndices.length > 0 ? rawIndices[0] : undefined;
      const resolvedFromSlides = rawIndices
        .map((i) => mergedGallery[i])
        .filter(Boolean);
      const fallbackImages = Array.isArray(v.images)
        ? v.images.filter((u) => typeof u === "string" && u)
        : [];
      const primaryImage =
        resolvedFromSlides[0] || fallbackImages[0] || v.image || mainUrl || "";
      const images =
        resolvedFromSlides.length > 0
          ? resolvedFromSlides
          : fallbackImages.length > 0
            ? fallbackImages
            : primaryImage
              ? [primaryImage]
              : [];
      return {
        id: String(v.id || `v-${idx + 1}`),
        label: String(v.label),
        color: String(v.color),
        stock: Math.max(0, Math.trunc(Number(v.stock) || 0)),
        ...serializeVariantSelling(v),
        ...(slideIdx !== undefined ? { slideIndex: slideIdx } : {}),
        ...(rawIndices.length > 0 ? { slideIndices: rawIndices } : {}),
        image: primaryImage,
        images,
      };
    });
}

function serializeProduct(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const pricing = resolveEffectivePricing(plain);
  const files = serializeFiles(plain.files);
  const { mainUrl, mergedGallery } = resolveProductGalleryUrls(plain, files);
  const variants = serializeVariants(plain.variants, mergedGallery, mainUrl);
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
    ...(plain.costPrice !== null && plain.costPrice !== undefined && Number(plain.costPrice) > 0
      ? { costPrice: Math.round(Number(plain.costPrice)) }
      : {}),
    ...(pricing.discountEndsAt ? { discountEndsAt: pricing.discountEndsAt } : {}),
    unit: plain.unit,
    producer: plain.producer,
    stock: Number(plain.stock || 0),
    image: plain.image || "",
    gallery: Array.isArray(plain.gallery) ? plain.gallery : [],
    files,
    ...(plain.badge ? { badge: plain.badge } : {}),
    description: plain.description || "",
    specs: plain.specs || {
      weight: plain.unit,
      origin: "Հայաստան",
      shelfLife: "",
      storage: "",
    },
    packOptions: Array.isArray(plain.packOptions) ? plain.packOptions : [],
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    variants,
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
  const { mainUrl, mergedGallery } = resolveProductGalleryUrls(plain, files);
  const variants = serializeVariants(plain.variants, mergedGallery, mainUrl);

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
    ...(plain.costPrice !== null && plain.costPrice !== undefined && Number(plain.costPrice) > 0
      ? { costPrice: Math.round(Number(plain.costPrice)) }
      : {}),
    ...(pricing.discountEndsAt ? { discountEndsAt: pricing.discountEndsAt } : {}),
    unit: plain.unit,
    producer: plain.producer,
    stock: Number(plain.stock || 0),
    image: mainUrl,
    gallery: mergedGallery,
    ...(plain.badge ? { badge: plain.badge } : {}),
    packOptions: Array.isArray(plain.packOptions) ? plain.packOptions : [],
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    variants,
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
