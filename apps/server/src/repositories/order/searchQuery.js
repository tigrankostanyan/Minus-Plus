const DB = require("../../models");
const { Order } = DB.models;
const {
  ORDER_SEARCH_ATTRIBUTES,
  buildSqlFilterClause,
  normalizeTokenHashes,
  buildTokenExistsClause,
} = require("./searchSql");

async function findSearchCandidateIds({
  filters = {},
  textTokenHashes = [],
  phoneTokenHashes = [],
  phoneBlindIndex = null,
  maxCandidates = 2001,
} = {}) {
  const safeMax = Math.max(2, Math.floor(Number(maxCandidates) || 2001));
  const candidateSet = new Set();
  const { sql: extraSql, replacements: extraReplacements } = buildSqlFilterClause(filters, "o");

  const queryTokenIntersection = async (rawHashes) => {
    const hashes = normalizeTokenHashes(rawHashes);
    if (hashes.length === 0) return false;

    const remaining = safeMax - candidateSet.size;
    if (remaining <= 0) return true;

    const joins = [];
    const replacements = [];
    for (let i = 1; i < hashes.length; i++) {
      joins.push(
        `INNER JOIN \`order_search_tokens\` t${i} ON t${i}.\`orderId\` = t0.\`orderId\` AND t${i}.\`tokenHash\` = ?`,
      );
      replacements.push(hashes[i]);
    }
    replacements.push(hashes[0], ...extraReplacements);

    const [rows] = await DB.con.query(
      `SELECT t0.\`orderId\` AS id
       FROM \`order_search_tokens\` t0
       ${joins.join("\n       ")}
       INNER JOIN \`orders\` o ON o.\`id\` = t0.\`orderId\`
       WHERE t0.\`tokenHash\` = ?
         AND o.\`deletedAt\` IS NULL${extraSql}
       LIMIT ${remaining}`,
      { replacements },
    );

    for (const row of rows || []) {
      candidateSet.add(Number(row.id));
      if (candidateSet.size >= safeMax) return true;
    }
    return false;
  };

  if (await queryTokenIntersection(textTokenHashes)) {
    return { ids: [], overflow: true };
  }
  if (await queryTokenIntersection(phoneTokenHashes)) {
    return { ids: [], overflow: true };
  }

  if (typeof phoneBlindIndex === "string" && phoneBlindIndex) {
    const remaining = safeMax - candidateSet.size;
    if (remaining <= 0) return { ids: [], overflow: true };
    const [rows] = await DB.con.query(
      `SELECT o.\`id\` AS id
       FROM \`orders\` o
       WHERE o.\`deletedAt\` IS NULL
         AND o.\`phoneBlindIndex\` = ?${extraSql}
       LIMIT ${remaining}`,
      { replacements: [phoneBlindIndex, ...extraReplacements] },
    );
    for (const row of rows || []) {
      candidateSet.add(Number(row.id));
      if (candidateSet.size >= safeMax) return { ids: [], overflow: true };
    }
  }

  return { ids: Array.from(candidateSet), overflow: false };
}

async function fetchOrderSearchChunk({
  filters = {},
  candidateIds = null,
  onlyUnindexed = false,
  tokenFilter = null,
  cursor = null,
  limit = 500,
} = {}) {
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(Number(limit) || 500)));

  if (tokenFilter && typeof tokenFilter === "object") {
    const textExists = buildTokenExistsClause(tokenFilter.textTokenHashes, "tx");
    const phoneExists = buildTokenExistsClause(tokenFilter.phoneTokenHashes, "ph");
    const blindIdx =
      typeof tokenFilter.phoneBlindIndex === "string" && tokenFilter.phoneBlindIndex
        ? tokenFilter.phoneBlindIndex
        : null;

    if (textExists || phoneExists || blindIdx) {
      const { sql: extraSql, replacements: extraReplacements } = buildSqlFilterClause(
        filters,
        "o",
      );
      const orClauses = ["o.`searchTokenVersion` = 0"];
      const orReplacements = [];
      if (blindIdx) {
        orClauses.push("o.`phoneBlindIndex` = ?");
        orReplacements.push(blindIdx);
      }
      if (textExists) {
        orClauses.push(textExists.sql);
        orReplacements.push(...textExists.replacements);
      }
      if (phoneExists) {
        orClauses.push(phoneExists.sql);
        orReplacements.push(...phoneExists.replacements);
      }

      let cursorSql = "";
      const cursorReplacements = [];
      if (
        cursor &&
        cursor.id !== undefined &&
        (cursor.createdAtCursor || cursor.createdAt !== undefined)
      ) {
        const ts = cursor.createdAtCursor || cursor.createdAt;
        cursorSql = " AND (o.`createdAt` < ? OR (o.`createdAt` = ? AND o.`id` < ?))";
        cursorReplacements.push(ts, ts, cursor.id);
      }

      const [rows] = await DB.con.query(
        `SELECT o.\`id\`,
                o.\`orderNumber\`,
                o.\`customerName\`,
                o.\`phone\`,
                o.\`address\`,
                o.\`deliveryDistrict\`,
                o.\`locationResolvedAddress\`,
                o.\`createdAt\`,
                DATE_FORMAT(o.\`createdAt\`, '%Y-%m-%d %H:%i:%s') AS \`createdAtCursor\`
         FROM \`orders\` o
         WHERE o.\`deletedAt\` IS NULL${extraSql}${cursorSql}
           AND (${orClauses.join(" OR ")})
         ORDER BY o.\`createdAt\` DESC, o.\`id\` DESC
         LIMIT ?`,
        {
          replacements: [
            ...extraReplacements,
            ...cursorReplacements,
            ...orReplacements,
            safeLimit,
          ],
        },
      );
      return Array.isArray(rows) ? rows : [];
    }
  }

  const { Op } = DB.Sequelize;
  const where = { ...filters };
  if (Array.isArray(candidateIds)) {
    if (candidateIds.length === 0) return [];
    where.id = candidateIds;
  }
  if (onlyUnindexed) {
    where.searchTokenVersion = 0;
  }

  let finalWhere = where;
  if (cursor && cursor.createdAt !== undefined && cursor.id !== undefined) {
    finalWhere = {
      [Op.and]: [
        where,
        {
          [Op.or]: [
            { createdAt: { [Op.lt]: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { [Op.lt]: cursor.id } },
          ],
        },
      ],
    };
  }

  return Order.findAll({
    where: finalWhere,
    attributes: ORDER_SEARCH_ATTRIBUTES,
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ],
    limit: safeLimit,
    raw: true,
  });
}

module.exports = {
  findSearchCandidateIds,
  fetchOrderSearchChunk,
};
