"use strict";

const crypto = require("crypto");
const {
  ALLOWED_TABLES,
  TABLE_NAME_ALIASES,
  ALLOWED_EXTENSIONS,
  getAllowedLimits,
  getAllowedMedia,
  resolveExtension,
} = require("../services/file/fileRules");
const {
  readImageMetadata,
  addWatermark,
  saveImageVariant,
  saveRawFile,
  deleteImageFiles,
} = require("../services/file/fileStorage.service");

module.exports = class File {
  _allowedTables = ALLOWED_TABLES;
  _tableNameAliases = TABLE_NAME_ALIASES;
  _allowedExtensions = ALLOWED_EXTENSIONS;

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
        // Convert sized image variants to WebP for smaller payloads.
        const targetFormat = "webp";
        this.table.ext = targetFormat;
        const sizesToSave = ["large", "small", "thumb"].filter(
          (s) => dimensions[s],
        );
        const results = await Promise.all(
          sizesToSave.map((size) =>
            this._saveImage(width, height, dimensions, size, false, targetFormat),
          ),
        );
        if (results.some((r) => !r)) return this._result();
      } else {
        // Rules without `dimensions` preserve the uploaded image as-is (e.g. logo).
        const saveImage = await this._saveImage(null, null, null, null, true);
        if (!saveImage) return this._result();
      }
    } else {
      const saveFile = await this._saveFile();
      if (!saveFile) return this._result();
    }
    this.status = "success";
    return this._result();
  }

  async replace(name_used, { targetFileId = null } = {}) {
    if (!this.data?.model?.files) {
      this.message.files = `In "${this.table.table_name}" model "files" are not included.`;
      return this._result();
    }
    const modelFiles = this.data.model.files;
    const tx = this.data.options?.transaction;
    const oldFile =
      targetFileId !== null && targetFileId !== undefined
        ? modelFiles.find(
            (f) => f.name_used == name_used && Number(f.id) === Number(targetFileId),
          )
        : modelFiles.find((f) => f.name_used == name_used);
    const replacedSort = oldFile && Number.isInteger(Number(oldFile.sort)) ? Number(oldFile.sort) : null;
    // Validate and save the new file before destroying the existing asset.
    const added = await this.add(name_used, {
      excludeFileId: oldFile?.id ?? null,
    });
    if (added.status !== "success") {
      return added;
    }
    if (oldFile) {
      await oldFile.destroy(tx ? { transaction: tx } : undefined);
      const index = modelFiles.indexOf(oldFile);
      if (index !== -1) modelFiles.splice(index, 1);
    }
    added.replacedSort = replacedSort;
    return added;
  }

  async _deleteImageFiles(fileData) {
    return deleteImageFiles(this.table.table_name, fileData);
  }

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
    this.table.name = crypto
      .createHash("sha256")
      .update(`${this.table.name_original}-${Date.now()}-${Math.random()}`)
      .digest("hex");
    this.table.type = this.data.file.mimetype;
    this.table.col_name = this.data.options.col_name || null;
    this.table.title = this.data.options.title || null;
    this.table.ext = resolveExtension(this.data.file.name, this.table.type);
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
      allowed.messages.media =
        "Ֆայլի ձևաչափը չի աջակցվում։ Ընտրեք JPG, PNG, WebP կամ GIF նկար։";
    } else if (allowed.media.size < size) {
      allowed.messages.size = `Ֆայլի չափը չափազանց մեծ է (առավելագույնը ${Math.round(allowed.media.size / 1048576)} ՄԲ)։`;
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
      } else {
        try {
          await this._setMetadata();
          this.table.ext = this.data.file.metadata.format;
          this.table.sizes = {};
          if (!allowed.limits.types.includes(this.table.ext)) {
            allowed.messages.format =
              "Նկարի ձևաչափը չի աջակցվում։ Ընտրեք JPG, PNG, WebP կամ GIF նկար։";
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
    return getAllowedLimits(table, name);
  }

  _getAllowedMedia(media) {
    return getAllowedMedia(media);
  }

  async _setMetadata() {
    this.data.file.metadata = await readImageMetadata(this.data.file.data);
  }

  async _saveImage(
    width,
    height,
    dimensions,
    size,
    keepOriginal = false,
    forcedFormat = null,
  ) {
    return saveImageVariant({
      fileBuffer: this.data.file.data,
      watermark: this.data.file.watermark,
      table: this.table,
      message: this.message,
      width,
      height,
      dimensions,
      size,
      keepOriginal,
      forcedFormat,
    });
  }

  async _saveFile() {
    return saveRawFile(this.data.file, this.table, this.message);
  }

  _addWatermark(image) {
    addWatermark(image);
  }

  _result() {
    delete this.data;
    this.status == "error" ? delete this.table : delete this.message;
    return this;
  }
};
