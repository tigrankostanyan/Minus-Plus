"use strict";

function isProductionEnv() {
  return process.env.NODE_ENV === "production";
}

function normalizeSqlType(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/,\s+/g, ",")
    .replace(/\bint\(\d+\)/g, "int")
    .replace(/\btinyint\(\d+\)/g, "tinyint")
    .replace(/\bsmallint\(\d+\)/g, "smallint")
    .replace(/\binteger\b/g, "int")
    .trim();
}

function mapSequelizeTypeToMySql(attr, con) {
  let raw = "";
  if (attr?.type?.toSql) {
    try {
      raw = attr.type.toSql({ escape: (v) => con.escape(v) });
    } catch {
      raw = String(attr.type);
    }
  } else {
    raw = String(attr?.type || "");
  }
  return normalizeSqlType(raw.replace(/CHARACTER SET\s+\S+/gi, "").replace(/COLLATE\s+\S+/gi, ""));
}

async function syncDatabaseOnBoot(DB, opts = {}) {
  if (opts.force === true) {
    throw new Error("Refusing to run sequelize.sync({ force: true })");
  }

  const shouldSyncOnBoot = process.env.DB_SYNC_ON_BOOT !== "false";
  if (!shouldSyncOnBoot) {
    await DB.con.authenticate();
    return { mode: "authenticate" };
  }

  await DB.ensureDatabaseExists();

  if (isProductionEnv()) {
    // Production boot is strictly non-destructive (CREATE TABLE IF NOT EXISTS only).
    // Structural changes on existing production tables must go through `npm run db:sync:prod`.
    await DB.con.sync({ force: false });
    return { mode: "sync_create_only" };
  }

  const useAlter = process.env.DB_SYNC_ALTER !== "false";
  if (useAlter) {
    await DB.con.sync({ alter: true, force: false });
    return { mode: "sync_alter" };
  }

  await DB.con.sync({ force: false });
  return { mode: "sync_create_only" };
}

async function loadExistingSchema(con) {
  const [tableRows] = await con.query(
    `SELECT TABLE_NAME AS tableName
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
  );
  const existingTables = new Set(tableRows.map((r) => r.tableName));

  const [colRows] = await con.query(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName,
            COLUMN_TYPE AS columnType, IS_NULLABLE AS isNullable
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()`,
  );
  const columnsByTable = new Map();
  for (const row of colRows) {
    if (!columnsByTable.has(row.tableName)) columnsByTable.set(row.tableName, new Map());
    columnsByTable.get(row.tableName).set(row.columnName, {
      type: normalizeSqlType(row.columnType),
      allowNull: row.isNullable === "YES",
    });
  }

  const [idxRows] = await con.query(
    `SELECT TABLE_NAME AS tableName, INDEX_NAME AS indexName,
            NON_UNIQUE AS nonUnique, INDEX_TYPE AS indexType,
            GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX SEPARATOR ',') AS cols
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND INDEX_NAME != 'PRIMARY'
     GROUP BY TABLE_NAME, INDEX_NAME, NON_UNIQUE, INDEX_TYPE`,
  );
  const indexesByTable = new Map();
  for (const row of idxRows) {
    if (!indexesByTable.has(row.tableName)) indexesByTable.set(row.tableName, new Map());
    indexesByTable.get(row.tableName).set(row.indexName, {
      unique: Number(row.nonUnique) === 0,
      type: String(row.indexType || "").toUpperCase(),
      cols: row.cols,
    });
  }

  return { existingTables, columnsByTable, indexesByTable };
}

function getModelIndexSpecs(model) {
  const tableName = model.getTableName();
  const specs = [];
  for (const idx of model.options?.indexes || []) {
    const fields = (idx.fields || []).map((f) =>
      typeof f === "string" ? f : f.name || f.attribute || String(f),
    );
    const cols = fields.join(",");
    const defaultName = `${tableName}_${fields.join("_")}`
      .replace(/([a-z])([A-Z])/g, "$1_$2")
      .toLowerCase();
    specs.push({
      name: idx.name || defaultName,
      unique: Boolean(idx.unique),
      type: String(idx.type || "BTREE").toUpperCase(),
      cols,
    });
  }
  return specs;
}

async function inspectSchemaDiff(DB) {
  const { existingTables, columnsByTable, indexesByTable } = await loadExistingSchema(DB.con);
  const managedTables = new Set();
  const plan = {
    missingTables: [],
    missingColumns: [],
    extraColumns: [],
    columnChanges: [],
    missingIndexes: [],
    unmanagedTables: [],
  };

  for (const model of Object.values(DB.models)) {
    const tableName = String(model.getTableName());
    managedTables.add(tableName);

    if (!existingTables.has(tableName)) {
      plan.missingTables.push(tableName);
      continue;
    }

    const dbCols = columnsByTable.get(tableName) || new Map();
    const modelCols = new Map();
    for (const [attrName, attr] of Object.entries(model.rawAttributes)) {
      const colName = attr.field || attrName;
      modelCols.set(colName, attr);
      const dbCol = dbCols.get(colName);
      if (!dbCol) {
        plan.missingColumns.push({ table: tableName, column: colName, type: mapSequelizeTypeToMySql(attr, DB.con) });
        continue;
      }
      const expectedAllowNull = attr.allowNull !== false && !attr.primaryKey;
      const expectedType = mapSequelizeTypeToMySql(attr, DB.con);
      if (dbCol.allowNull !== expectedAllowNull) {
        plan.columnChanges.push({
          table: tableName,
          column: colName,
          change: "nullability",
          current: dbCol.allowNull ? "NULL" : "NOT NULL",
          expected: expectedAllowNull ? "NULL" : "NOT NULL",
          destructive: dbCol.allowNull && !expectedAllowNull,
        });
      }
      if (expectedType && dbCol.type !== expectedType) {
        plan.columnChanges.push({
          table: tableName,
          column: colName,
          change: "type",
          current: dbCol.type,
          expected: expectedType,
        });
      }
    }

    for (const colName of dbCols.keys()) {
      if (!modelCols.has(colName)) {
        plan.extraColumns.push({ table: tableName, column: colName });
      }
    }

    const dbIndexes = indexesByTable.get(tableName) || new Map();
    const existingColSigs = new Set(
      Array.from(dbIndexes.values()).map((i) => `${i.unique ? "U" : "N"}|${i.type}|${i.cols}`),
    );
    for (const spec of getModelIndexSpecs(model)) {
      const sig = `${spec.unique ? "U" : "N"}|${spec.type}|${spec.cols}`;
      if (!dbIndexes.has(spec.name) && !existingColSigs.has(sig)) {
        plan.missingIndexes.push({ table: tableName, ...spec });
      }
    }
  }

  for (const tableName of existingTables) {
    if (!managedTables.has(tableName)) {
      plan.unmanagedTables.push(tableName);
    }
  }

  const hasChanges =
    plan.missingTables.length > 0 ||
    plan.missingColumns.length > 0 ||
    plan.columnChanges.length > 0 ||
    plan.missingIndexes.length > 0;

  return { ...plan, hasChanges };
}

module.exports = {
  syncDatabaseOnBoot,
  inspectSchemaDiff,
};
