"use strict";

const path = require("path");

const PUBLIC_IMAGES_DIR = path.join(__dirname, "../../../public/images");
const PUBLIC_FILES_DIR = path.join(__dirname, "../../../public/files");

// Whitelist allowed table names to prevent path traversal in storage paths.
const ALLOWED_TABLES = [
  "products",
  "categories",
  "subcategories",
  "hero_slides",
  "promo_banners",
  "deals",
  "users",
  "about",
  "logo",
];

// Map Sequelize model class names that differ from the stored table_name.
const TABLE_NAME_ALIASES = {
  AboutSetting: "about",
  SiteSetting: "logo",
  HeroSlide: "hero_slides",
  PromoBanner: "promo_banners",
  Deal: "deals",
  Category: "categories",
  Subcategory: "subcategories",
  Product: "products",
};

const ALLOWED_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".pdf",
  ".zip",
];

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "application/zip": ".zip",
};

const IMAGE_TYPES = ["jpeg", "png", "gif", "webp"];

const ALLOWED_MEDIA_TYPES = [
  {
    name: "image",
    types: IMAGE_TYPES,
    size: 25 * 1024 * 1024,
  },
];

const TABLE_FILE_LIMITS = [
  {
    table: "products",
    files: [
      {
        name: "product_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [1080, 1080],
          small: [400, 400],
          thumb: [160, 160],
        },
      },
      {
        name: "product_gallery",
        count: 8,
        types: IMAGE_TYPES,
        dimensions: {
          large: [1080, 1080],
          small: [400, 400],
          thumb: [160, 160],
        },
      },
    ],
  },
  {
    table: "categories",
    files: [
      {
        name: "category_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [800, 800],
          small: [320, 320],
        },
      },
    ],
  },
  {
    table: "subcategories",
    files: [
      {
        name: "subcategory_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [800, 800],
          small: [320, 320],
        },
      },
    ],
  },
  {
    table: "hero_slides",
    files: [
      {
        name: "hero_slide_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [1920, 1080],
          small: [640, 640],
        },
      },
    ],
  },
  {
    table: "promo_banners",
    files: [
      {
        name: "promo_banner_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [1080, 1080],
          small: [480, 480],
        },
      },
    ],
  },
  {
    table: "deals",
    files: [
      {
        name: "deal_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [1080, 1080],
          small: [480, 480],
        },
      },
    ],
  },
  {
    table: "users",
    files: [
      {
        name: "user_img",
        count: 3,
        types: IMAGE_TYPES,
        dimensions: {
          large: [800, 800],
          small: [320, 320],
        },
      },
    ],
  },
  {
    table: "about",
    files: [
      {
        name: "about_img",
        count: 1,
        types: IMAGE_TYPES,
        dimensions: {
          large: [1080, 1080],
        },
      },
    ],
  },
  {
    table: "logo",
    files: [
      { name: "logo_img", count: 1, types: IMAGE_TYPES },
      { name: "delivery_van_img", count: 1, types: IMAGE_TYPES },
      { name: "delivery_promo_img", count: 1, types: IMAGE_TYPES },
      { name: "shop_banner_img", count: 1, types: IMAGE_TYPES },
      { name: "shop_banner_mobile_img", count: 1, types: IMAGE_TYPES },
      { name: "og_image_img", count: 1, types: IMAGE_TYPES },
      { name: "favicon_img", count: 1, types: IMAGE_TYPES },
    ],
  },
];

function getAllowedLimits(table, name) {
  const tableData = TABLE_FILE_LIMITS.find((n) => n.table == table);
  if (!tableData) {
    return { status: "error", reason: "table" };
  }
  const nameData = tableData.files.find((n) => n.name == name);
  if (!nameData) {
    return { status: "error", reason: "name" };
  }
  return { ...nameData, status: "success" };
}

function getAllowedMedia(media) {
  return ALLOWED_MEDIA_TYPES.find((m) => m.name === media);
}

function resolveExtension(fileName, mimeType) {
  const rawExt = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(rawExt)) {
    return MIME_TO_EXT[mimeType] || ".bin";
  }
  return rawExt;
}

module.exports = {
  PUBLIC_IMAGES_DIR,
  PUBLIC_FILES_DIR,
  ALLOWED_TABLES,
  TABLE_NAME_ALIASES,
  ALLOWED_EXTENSIONS,
  getAllowedLimits,
  getAllowedMedia,
  resolveExtension,
};
