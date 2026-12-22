const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const sharp = require("sharp");

const PUBLIC_IMAGES_DIR = path.join(__dirname, "../../public/images");
const PUBLIC_FILES_DIR = path.join(__dirname, "../../public/files");

module.exports = class File {
  constructor(model, file, options = {}) {
    this.data = {};
    this.data.model = model;
    this.data.file = file;
    this.data.options = options;
    this.status = "error";
    this.message = {};
    this._setTableData();
  }
  async add(name_used, { excludeFileId = null } = {}) {
    this.table.name_used = name_used;
    const allowed = await this._checkAllowed({ excludeFileId });
    if (allowed.status == "error") {
      this.message = allowed.messages;
      return this._result();
    }
    if (allowed.media.name == "image") {
      this.data.file.watermark = allowed.limits.watermark || false;
      if (allowed.limits.dimensions) {
        const { width, height } = this.data.file.metadata;
        const dimensions = allowed.limits.dimensions;
        // Always convert to WebP for smaller files.
        const targetFormat = "webp";
        this.table.ext = targetFormat;
        const sizesToSave = ["large", "small", "thumb"].filter((s) => dimensions[s]);
        const results = await Promise.all(
          sizesToSave.map((size) =>
            this._saveImage(width, height, dimensions, size, false, targetFormat),
          ),
        );
        if (results.some((r) => !r)) return this._result();
      }
      else {
        // A rule without `dimensions` keeps the uploaded file as-is (e.g. logo).
        const saveImage = await this._saveImage(null, null, null, null, true);
        if (!saveImage) return this._result();
      }
    }
    else {
      const saveFile = await this._saveFile();
      if (!saveFile) return this._result();
    }
    this.status = "success";
    return this._result();
  }
  async replace(name_used) {
    if (!this.data?.model?.files) {
      this.message.files = `In "${this.table.table_name}" model "files" are not included.`;
      return this._result();
    }
    const modelFiles = this.data.model.files;
    const tx = this.data.options?.transaction;
    const oldFile = modelFiles.find((f) => f.name_used == name_used);
    // Validate and save the new file first so an invalid upload never destroys the existing asset.
    const added = await this.add(name_used, { excludeFileId: oldFile?.id ?? null });
    if (added.status !== "success") {
      return added;
    }
    if (oldFile) {
      await oldFile.destroy(tx ? { transaction: tx } : undefined);
      const index = modelFiles.indexOf(oldFile);
      if (index !== -1) modelFiles.splice(index, 1);
    }
    return added;
  }
  async _deleteImageFiles(fileData) {
    const imageSizes = ["thumb", "small", "large"];
    const baseFilePath = PUBLIC_IMAGES_DIR;
    try {
      // Validate fileData to prevent path traversal
      if (!fileData || !fileData.name || !fileData.ext) {
        console.error("Invalid fileData provided");
        return false;
      }
      // Sanitize filename (remove any path components)
      const safeName = fileData.name.replace(/[^a-zA-Z0-9_-]/g, "");
      const safeExt = fileData.ext.replace(/[^a-zA-Z0-9.]/g, "");
      const dotExt = safeExt.startsWith(".") ? safeExt : `.${safeExt}`;
      // Rules without `dimensions` (e.g. logo) store the file at the table
      // root instead of size subfolders.
      const baseNoSize = path.join(baseFilePath, this.table.table_name);
      const rootPath = path.join(baseNoSize, `${safeName}${dotExt}`);
      const hasSizeVariants = ["thumb", "small", "large"].some((size) =>
        fs.existsSync(path.join(baseNoSize, size, `${safeName}${dotExt}`)),
      );
      if (hasSizeVariants) {
        for (const size of imageSizes) {
          if (!["thumb", "small", "large"].includes(size)) continue;
          const filePath = path.join(
            baseFilePath,
            this.table.table_name,
            size,
            `${safeName}${dotExt}`,
          );
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
      } else if (fs.existsSync(rootPath)) {
        fs.unlinkSync(rootPath);
      }
      return true;
    } catch (err) {
      console.error("Error deleting image files:", err);
      return false;
    }
  }
  // Whitelist of allowed table names (prevent path traversal)
  _allowedTables = [
    "products",
    "categories",
    "hero_slides",
    "promo_banners",
    "deals",
    "users",
    "about",
    "logo",
  ];
  // Sequelize model class names that differ from the stored table_name.
  _tableNameAliases = {
    AboutSetting: "about",
    SiteSetting: "logo",
    HeroSlide: "hero_slides",
    PromoBanner: "promo_banners",
    Deal: "deals",
    Category: "categories",
    Product: "products",
  };
  _allowedExtensions = [
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".webp",
    ".pdf",
    ".zip",
  ];
  _setTableData() {
    this.table = {};
    const modelName = this.data.model.constructor.name;
    const rawTableName = this._tableNameAliases[modelName] || modelName;
    if (!this._allowedTables.includes(rawTableName)) {
      throw new Error(`Invalid table name: ${rawTableName}`);
    }
    this.table.table_name = rawTableName;
    this.table.row_id = this.data.model.id;
    this.table.name_original = this.data.file.name;
    // Use SHA256 instead of deprecated SHA1
    this.table.name = crypto
      .createHash("sha256")
      .update(`${this.table.name_original}-${Date.now()}-${Math.random()}`)
      .digest("hex");
    this.table.type = this.data.file.mimetype;
    this.table.col_name = this.data.options.col_name || null;
    this.table.title = this.data.options.title || null;
    const rawExt = this.data.file.name
      .slice(this.data.file.name.lastIndexOf("."))
      .toLowerCase();
    if (!this._allowedExtensions.includes(rawExt)) {
      const mimeToExt = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/gif": ".gif",
        "image/webp": ".webp",
        "application/pdf": ".pdf",
        "application/zip": ".zip",
      };
      this.table.ext = mimeToExt[this.table.type] || ".bin";
    } else {
      this.table.ext = rawExt;
    }
    this.table.sizes = [this.data.file.size];
  }
  async _checkAllowed({ excludeFileId = null } = {}) {
    const allowed = {};
    const media = this.data.file.mimetype.split("/")[0];
    const type = this.table.type.split("/")[1];
    const size = this.data.file.size;
    const count = (this.data.model.files || []).filter(
      (f) => f.name_used == this.table.name_used && f.id !== excludeFileId,
    ).length;
    allowed.limits = this._getAllowedLimits(
      this.table.table_name,
      this.table.name_used,
    );
    allowed.media = this._getAllowedMedia(media);
    allowed.status = "error";
    allowed.messages = {};
    if (!allowed.media) {
      allowed.messages.media = "Ֆայլի ձևաչափը չի աջակցվում։ Ընտրեք JPG, PNG, WebP կամ GIF նկար։";
    } else {
      if (allowed.media.size < size) {
        allowed.messages.size = `Ֆայլի չափը չափազանց մեծ է (առավելագույնը ${Math.round(allowed.media.size / 1048576)} ՄԲ)։`;
      }
    }
    if (allowed.limits.status != "success") {
      if (allowed.limits.reason == "table") {
        allowed.messages.table = "Ֆայլը հնարավոր չէ վերբեռնել այս բաժնում։";
      }
      if (allowed.limits.reason == "name") {
        allowed.messages.name = "Ֆայլը հնարավոր չէ վերբեռնել այս բաժնում։";
      }
    } else {
      if (allowed.limits.count <= count) {
        allowed.messages.count = "Ֆայլերի առավելագույն քանակը գերազանցված է։";
      }
      if (media != "image") {
        if (!allowed.limits.types.includes(type)) {
          allowed.messages.type = "Ֆայլի ձևաչափը չի աջակցվում։";
        }
      }
      else {
        try {
          await this._setMetadata();
          this.table.ext = this.data.file.metadata.format;
          this.table.sizes = {};
          if (!allowed.limits.types.includes(this.table.ext)) {
            allowed.messages.format = "Նկարի ձևաչափը չի աջակցվում։ Ընտրեք JPG, PNG, WebP կամ GIF նկար։";
          }
        } catch {
          allowed.messages.format = "Անվավեր կամ վնասված նկարի ֆայլ";
        }
      }
    }
    if (!Object.keys(allowed.messages).length) {
      allowed.status = "success";
      delete allowed.messages;
    }
    return allowed;
  }
  _getAllowedLimits(table, name) {
    const names = [
      {
        table: "products",
        files: [
          {
            name: "product_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
            dimensions: {
              large: [1080, 1080],
              small: [400, 400],
              thumb: [160, 160],
            },
          },
          {
            name: "product_gallery",
            count: 8,
            types: ["jpeg", "png", "gif", "webp"],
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
            types: ["jpeg", "png", "gif", "webp"],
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
            types: ["jpeg", "png", "gif", "webp"],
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
            types: ["jpeg", "png", "gif", "webp"],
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
            types: ["jpeg", "png", "gif", "webp"],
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
            types: ["jpeg", "png", "gif", "webp"],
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
            types: ["jpeg", "png", "gif", "webp"],
            dimensions: {
              large: [1080, 1080],
            },
          },
        ],
      },
      {
        table: "logo",
        files: [
          {
            name: "logo_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
          {
            name: "delivery_van_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
          {
            name: "delivery_promo_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
          {
            name: "shop_banner_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
          {
            name: "shop_banner_mobile_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
          {
            name: "og_image_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
          {
            name: "favicon_img",
            count: 1,
            types: ["jpeg", "png", "gif", "webp"],
          },
        ],
      },
    ];
    let tableData = names.find((n) => n.table == table);
    if (!tableData) {
      return {
        status: "error",
        reason: "table",
      };
    }
    let nameData = tableData.files.find((n) => n.name == name);
    if (!nameData) {
      return {
        status: "error",
        reason: "name",
      };
    }
    nameData.status = "success";
    return nameData;
  }
  _getAllowedMedia(media) {
    const mediaTypes = [
      {
        name: "image",
        types: ["jpeg", "png", "gif", "webp"],
        size: 25 * 1024 * 1024,
      },
    ];
    return mediaTypes.find((m) => m.name === media);
  }
  async _setMetadata() {
    const { format, width, height } = await sharp(this.data.file.data, {
      limitInputPixels: 40_000_000,
    }).metadata();
    this.data.file.metadata = {
      format,
      width,
      height,
    };
  }
  async _saveImage(
    width,
    height,
    dimensions,
    size,
    keepOriginal = false,
    forcedFormat = null,
  ) {
    let image = sharp(this.data.file.data, { limitInputPixels: 40_000_000 });
    // dynamic target format for smaller files
    const targetFormat =
      forcedFormat ||
      (["jpeg", "png", "webp"].includes(this.table.ext) ? this.table.ext : "webp");
    const quality =
      targetFormat === "png"
        ? 90
        : size === "thumb"
          ? 66
          : size === "small"
            ? 72
            : 82;
    const pathStart = size
      ? path.join(PUBLIC_IMAGES_DIR, this.table.table_name, size)
      : path.join(PUBLIC_IMAGES_DIR, this.table.table_name);
    if (!forcedFormat) {
      this.table.ext = targetFormat;
    }
    const pathFile = `${this.table.name}.${this.table.ext}`;
    const fullPath = path.join(pathStart, pathFile);
    if (!fs.existsSync(pathStart))
      fs.mkdirSync(pathStart, {
        recursive: true,
      });
    if (width && height && dimensions) {
      image = image.resize(dimensions[size][0], dimensions[size][1], {
        fit: "inside",
        withoutEnlargement: true,
      });
    } else if (!keepOriginal) {
      image = image.resize(800, 800, { fit: "inside", withoutEnlargement: true });
    }
    if (this.data.file.watermark) this._addWatermark(image);
    try {
      const imageNew = await image
        .toFormat(targetFormat, { quality })
        .toFile(fullPath);
      if (width && height && dimensions) {
        this.table.sizes[size] = {
          size: imageNew.size,
          width: imageNew.width,
          height: imageNew.height,
        };
      } else {
        this.table.sizes = {
          size: imageNew.size,
          width: imageNew.width,
          height: imageNew.height,
        };
      }
      return {
        status: "success",
      };
    } catch (err) {
      // Delete the file when the save fails.
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      this.message.file = "Image not saved... ⚠️";
      this.message.err = err;
      return false;
    }
  }
  async _saveFile() {
    let pathStart = PUBLIC_FILES_DIR;
    const pathFile = `${this.table.name}${this.table.ext}`;
    if (this.table.name_used === "summernote") {
      pathStart = path.join(PUBLIC_FILES_DIR, "summernote");
    }
    if (!fs.existsSync(pathStart)) {
      fs.mkdirSync(pathStart, {
        recursive: true,
      });
    }
    try {
      await this.data.file.mv(path.join(pathStart, pathFile));
      return {
        status: "success",
      };
    } catch (err) {
      this.message.file = "File not saved";
      this.message.err = err;
      return {
        status: "error",
        error: err,
      };
    }
  }
  _addWatermark(image) {
    if (image.options.width >= 600 && image.options.height >= 600) {
      let pathWatermrk = path.join(PUBLIC_IMAGES_DIR, "watermark_xl.png"),
        offsetX = image.options.width - 161 - 15,
        offsetY = image.options.height - 161 - 15;
      image.composite([
        {
          input: pathWatermrk,
          left: offsetX,
          top: offsetY,
        },
      ]);
    }
  }
  _result() {
    delete this.data;
    this.status == "error" ? delete this.table : delete this.message;
    return this;
  }
};
