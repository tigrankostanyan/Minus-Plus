"use strict";

const DB = require("../models");

const DEFAULT_CHUNK_SIZE = 500;

/**
 * Updates `sortControl` (1..N) in batched CASE WHEN UPDATE queries instead of
 * N sequential UPDATE statements. Only positive integer IDs are accepted.
 */
async function batchReorder(Model, ids, transaction, { column = "sortControl", chunkSize = DEFAULT_CHUNK_SIZE } = {}) {
  if (!Array.isArray(ids) || ids.length === 0) return;

  const { Op } = DB.Sequelize;
  const entries = [];
  for (let i = 0; i < ids.length; i++) {
    const id = Number(ids[i]);
    if (!Number.isInteger(id) || id <= 0) continue;
    entries.push({ id, pos: i + 1 });
  }
  if (entries.length === 0) return;

  for (let start = 0; start < entries.length; start += chunkSize) {
    const chunk = entries.slice(start, start + chunkSize);
    const whenClauses = chunk.map((e) => `WHEN ${e.id} THEN ${e.pos}`).join(" ");
    const chunkIds = chunk.map((e) => e.id);
    await Model.update(
      { [column]: DB.Sequelize.literal(`CASE id ${whenClauses} END`) },
      {
        where: { id: { [Op.in]: chunkIds } },
        transaction,
        hooks: false,
      },
    );
  }
}

module.exports = { batchReorder };
