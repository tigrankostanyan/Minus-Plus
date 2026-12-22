const { normalizeArmenianPhone } = require("../../utils/phone");
const {
  blindIndex,
  isEncrypted,
  decryptPii,
  extractQuerySearchTokens,
} = require("../../lib/piiCrypto");
const repo = require("../../repositories/orderRepository");
const DB = require("../../models");
const { Order } = DB.models;
const { Op } = DB.Sequelize;
const {
  MAX_SEARCH_CANDIDATES,
  SEARCH_CANDIDATE_CHUNK_SIZE,
  SEARCH_STREAM_CHUNK_SIZE,
  SEARCH_ROW_ATTRIBUTES,
} = require("./constants");

function readSearchableField(row, field) {
  const val = row?.[field];
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (!str) return "";
  return isEncrypted(str) ? decryptPii(str) : str;
}

function buildEncryptedOrderSearchMatcher(q) {
  const needle = q.normalize("NFC").toLowerCase();
  const phoneDigitsNeedle = q.replace(/\D/g, "");
  const normalizedPhoneNeedle = normalizeArmenianPhone(q);
  // phoneBlindIndex only applies to phone-like queries so short text still falls back to streaming.
  const isPhoneLike = /^[+\d\s()-]+$/.test(q) && phoneDigitsNeedle.length >= 8;
  const phoneIdx = isPhoneLike ? blindIndex(normalizedPhoneNeedle || q.replace(/\s+/g, "")) : null;
  const { textTokenHashes, phoneTokenHashes } = extractQuerySearchTokens(q);

  const matches = (row) => {
    // Check plaintext columns first to avoid unnecessary decryption.
    const orderNum = String(row?.orderNumber || "").normalize("NFC").toLowerCase();
    if (orderNum.includes(needle)) return true;
    const custName = String(row?.customerName || "").normalize("NFC").toLowerCase();
    if (custName.includes(needle)) return true;
    const dist = String(row?.deliveryDistrict || "").normalize("NFC").toLowerCase();
    if (dist.includes(needle)) return true;

    const rawPhone = readSearchableField(row, "phone");
    if (rawPhone) {
      if (rawPhone.normalize("NFC").toLowerCase().includes(needle)) return true;
      if (normalizedPhoneNeedle || phoneDigitsNeedle.length >= 3) {
        const phoneDigits = rawPhone.replace(/\D/g, "");
        const normalizedRowPhone = normalizeArmenianPhone(rawPhone);
        if (
          (normalizedPhoneNeedle && normalizedRowPhone === normalizedPhoneNeedle) ||
          (phoneDigitsNeedle.length >= 3 &&
            (phoneDigits.includes(phoneDigitsNeedle) ||
              (normalizedRowPhone && normalizedRowPhone.includes(phoneDigitsNeedle))))
        ) {
          return true;
        }
      }
    }

    const addr = readSearchableField(row, "address");
    if (addr && addr.normalize("NFC").toLowerCase().includes(needle)) return true;

    const resolvedAddr = readSearchableField(row, "locationResolvedAddress");
    if (resolvedAddr && resolvedAddr.normalize("NFC").toLowerCase().includes(needle)) {
      return true;
    }

    return false;
  };

  return { matches, phoneIdx, textTokenHashes, phoneTokenHashes };
}

async function fetchFallbackSearchChunk(where, cursor, limit) {
  let finalWhere = where;
  if (
    cursor &&
    cursor.createdAt !== undefined &&
    cursor.id !== undefined &&
    Op.and &&
    Op.lt
  ) {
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
    attributes: SEARCH_ROW_ATTRIBUTES,
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ],
    limit,
    raw: true,
  });
}

async function scanEncryptedOrders({ where, matcher, offset, limit }) {
  let total = 0;
  const pageIds = [];
  const collectMatch = (row) => {
    if (!matcher.matches(row)) return;
    if (total >= offset && pageIds.length < limit) {
      pageIds.push(row.id);
    }
    total += 1;
  };

  const hasRepoSearch =
    typeof repo.findSearchCandidateIds === "function" &&
    typeof repo.fetchOrderSearchChunk === "function";
  const canUseIndexedTier =
    hasRepoSearch &&
    (matcher.textTokenHashes.length > 0 ||
      matcher.phoneTokenHashes.length > 0 ||
      Boolean(matcher.phoneIdx));

  if (canUseIndexedTier) {
    let { ids: candidateIds, overflow } = await repo.findSearchCandidateIds({
      filters: where,
      textTokenHashes: matcher.textTokenHashes,
      phoneTokenHashes: matcher.phoneTokenHashes,
      phoneBlindIndex: matcher.phoneIdx,
      maxCandidates: MAX_SEARCH_CANDIDATES + 1,
    });

    if (!overflow && typeof repo.hasUnindexedOrders === "function" && (await repo.hasUnindexedOrders(where))) {
      const merged = new Set(candidateIds);
      let unindexedCursor = null;
      while (!overflow) {
        const chunk = await repo.fetchOrderSearchChunk({
          filters: where,
          onlyUnindexed: true,
          cursor: unindexedCursor,
          limit: SEARCH_STREAM_CHUNK_SIZE,
        });
        if (!Array.isArray(chunk) || chunk.length === 0) break;
        for (const row of chunk) {
          if (matcher.matches(row)) {
            merged.add(Number(row.id));
            if (merged.size > MAX_SEARCH_CANDIDATES) {
              overflow = true;
              break;
            }
          }
        }
        if (chunk.length < SEARCH_STREAM_CHUNK_SIZE) break;
        const last = chunk[chunk.length - 1];
        if (
          unindexedCursor &&
          unindexedCursor.id === last.id &&
          unindexedCursor.createdAt === last.createdAt
        ) {
          break;
        }
        unindexedCursor = { createdAt: last.createdAt, id: last.id };
      }
      if (!overflow) {
        candidateIds = Array.from(merged);
      }
    }

    if (!overflow) {
      if (candidateIds.length === 0) {
        return { total: 0, pageIds: [] };
      }
      let cursor = null;
      while (true) {
        const chunk = await repo.fetchOrderSearchChunk({
          filters: where,
          candidateIds,
          cursor,
          limit: SEARCH_CANDIDATE_CHUNK_SIZE,
        });
        if (!Array.isArray(chunk) || chunk.length === 0) break;
        for (const row of chunk) {
          collectMatch(row);
        }
        if (chunk.length < SEARCH_CANDIDATE_CHUNK_SIZE) break;
        const last = chunk[chunk.length - 1];
        if (cursor && cursor.id === last.id && cursor.createdAt === last.createdAt) {
          break;
        }
        cursor = { createdAt: last.createdAt, id: last.id };
      }
      return { total, pageIds };
    }
  }

  // Bounded keyset-chunked streaming fallback so all orders are never loaded at once.
  const tokenFilter =
    matcher.textTokenHashes.length > 0 ||
    matcher.phoneTokenHashes.length > 0 ||
    matcher.phoneIdx
      ? {
          textTokenHashes: matcher.textTokenHashes,
          phoneTokenHashes: matcher.phoneTokenHashes,
          phoneBlindIndex: matcher.phoneIdx,
        }
      : null;

  let cursor = null;
  while (true) {
    const chunk =
      typeof repo.fetchOrderSearchChunk === "function"
        ? await repo.fetchOrderSearchChunk({
            filters: where,
            tokenFilter,
            cursor,
            limit: SEARCH_STREAM_CHUNK_SIZE,
          })
        : await fetchFallbackSearchChunk(where, cursor, SEARCH_STREAM_CHUNK_SIZE);
    if (!Array.isArray(chunk) || chunk.length === 0) break;
    for (const row of chunk) {
      collectMatch(row);
    }
    if (chunk.length < SEARCH_STREAM_CHUNK_SIZE) break;
    const last = chunk[chunk.length - 1];
    if (cursor && cursor.id === last.id) {
      break;
    }
    cursor = {
      createdAt: last.createdAt,
      createdAtCursor: last.createdAtCursor,
      id: last.id,
    };
  }

  return { total, pageIds };
}

module.exports = {
  buildEncryptedOrderSearchMatcher,
  scanEncryptedOrders,
};
