const fs = require("fs");
const path = require("path");

const PUBLIC_IMAGES_DIR = path.resolve(__dirname, "../../public/images");
const PUBLIC_FILES_DIR = path.resolve(__dirname, "../../public/files");

function isInsideDir(baseDir, targetPath) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return Boolean(rel) && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function unlinkPathsSafely(candidates) {
  for (const { baseDir, filePath } of candidates) {
    if (!isInsideDir(baseDir, filePath)) continue;
    fs.promises.unlink(filePath).catch((err) => {
      if (err && err.code !== "ENOENT") {
        console.error("[file] unlink failed:", err.message);
      }
    });
  }
}

module.exports = (con, DataTypes) => {
  const File = con.define(
    "files",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      table_name: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      row_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      col_name: {
        type: DataTypes.STRING(50),
      },
      title: {
        type: DataTypes.STRING,
      },
      name_original: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      name_used: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      ext: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      type: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      sizes: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      date: {
        type: DataTypes.DATE,
        defaultValue: con.literal("CURRENT_TIMESTAMP"),
        allowNull: false,
      },
      sort: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
    },
    {
      indexes: [
        { fields: ["table_name", "row_id"] },
        { fields: ["name_used", "row_id"] },
      ],
      hooks: {
        beforeDestroy: async (file, options) => {
          const safeTable = String(file.table_name || "").replace(/[^a-zA-Z0-9_-]/g, "");
          const safeName = String(file.name || "").replace(/[^a-zA-Z0-9_-]/g, "");
          const cleanExt = String(file.ext || "").replace(/^\./, "").replace(/[^a-zA-Z0-9]/g, "");
          if (!safeName || !cleanExt) return;

          // Keep disk assets intact when another File row shares the same physical image.
          if (file.id != null) {
            const { Op } = con.Sequelize;
            const otherRefs = await File.count({
              where: {
                table_name: file.table_name,
                name: file.name,
                ext: file.ext,
                id: { [Op.ne]: file.id },
              },
              transaction: options?.transaction,
            });
            if (otherRefs > 0) return;
          }

          const pathFile = `${safeName}.${cleanExt}`;
          const targets = [];

          if (file.type && file.type.startsWith("image")) {
            if (!safeTable) return;
            if (file.name_used === "summernote") {
              targets.push({
                baseDir: PUBLIC_FILES_DIR,
                filePath: path.join(PUBLIC_FILES_DIR, "summernote", pathFile),
              });
            } else if (file.name_used === "gallery") {
              const galleryDir = path.join(PUBLIC_IMAGES_DIR, safeTable, "gallery");
              targets.push(
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(galleryDir, "large", pathFile) },
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(galleryDir, "small", pathFile) },
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(galleryDir, pathFile) },
              );
            } else {
              const tableDir = path.join(PUBLIC_IMAGES_DIR, safeTable);
              targets.push(
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(tableDir, "large", pathFile) },
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(tableDir, "small", pathFile) },
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(tableDir, "thumb", pathFile) },
                { baseDir: PUBLIC_IMAGES_DIR, filePath: path.join(tableDir, pathFile) },
              );
            }
          } else {
            targets.push({
              baseDir: PUBLIC_FILES_DIR,
              filePath: path.join(PUBLIC_FILES_DIR, pathFile),
            });
          }

          // Defer disk deletion until DB transaction commits so rollbacks never lose files.
          if (options?.transaction && typeof options.transaction.afterCommit === "function") {
            options.transaction.afterCommit(() => unlinkPathsSafely(targets));
          } else {
            unlinkPathsSafely(targets);
          }
        },
      },
    },
  );
  File.prototype.removeFromPath = async (p) => {
    const full = path.resolve(p);
    if (!isInsideDir(PUBLIC_IMAGES_DIR, full) && !isInsideDir(PUBLIC_FILES_DIR, full)) {
      return;
    }
    await fs.promises.unlink(full).catch((err) => {
      if (err && err.code !== "ENOENT") throw err;
    });
  };
  return File;
};