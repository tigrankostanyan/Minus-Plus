const {
  USERS_ALL_KEY,
  USERS_TTL,
  MAX_ALL_USERS,
} = require("../constants/cache");
const cache = require("../utils/cache");
const redis = require("../utils/redisClient");
const AppError = require("../utils/appError");
const dbCon = require("../utils/db");
const Files = require("../controllers/File");
const { sessionKey, revokeAllUserSessions } = require("../lib/session");
const { notifyAdminForceLogout } = require("../lib/sse");
const { rollbackQuietly } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const repo = require("../repositories/userRepository");
const DB = require("../models");
const { Sequelize } = DB;
const { filterUserBody } = require("../utils/fieldFilter");
const { escapeLike } = require("../utils/sqlEscape");

function usersCacheKey(excludeRoles = []) {
  const suffix = excludeRoles.length ? [...excludeRoles].sort().join(",") : "all";
  return `${USERS_ALL_KEY}:${suffix}`;
}

async function invalidateUsersCache() {
  await Promise.all([
    cache.del(USERS_ALL_KEY),
    cache.del(`${USERS_ALL_KEY}:all`),
    cache.del(`${USERS_ALL_KEY}:admin`),
  ]);
}

async function getAll({ excludeRoles = [] } = {}) {
  const cacheKey = usersCacheKey(excludeRoles);
  const cached = await cache.get(cacheKey);
  if (cached) return { users: cached, fromCache: true };
  const where = excludeRoles.length
    ? { role: { [Sequelize.Op.notIn]: excludeRoles } }
    : {};
  const users = await repo.findAll({
    where,
    order: [
      ["sortControl", "ASC"],
      ["id", "ASC"],
    ],
    limit: MAX_ALL_USERS,
  });
  await cache.set(cacheKey, users, USERS_TTL);
  return { users, fromCache: false };
}

async function listPaged(
  page = 1,
  limit = 20,
  search = "",
  role = "all",
  excludeId = null,
) {
  const offset = (page - 1) * limit;
  const where = {};
  if (excludeId) {
    where.id = { [Sequelize.Op.ne]: excludeId };
  }
  if (role !== "all") {
    where.role = role;
  }
  if (search) {
    const safeSearch = escapeLike(search);
    where[Sequelize.Op.or] = [
      { name: { [Sequelize.Op.like]: `%${safeSearch}%` } },
      { email: { [Sequelize.Op.like]: `%${safeSearch}%` } },
    ];
  }
  const { count, rows } = await repo.findAndCountAll({
    where,
    limit,
    offset,
    order: [["createdAt", "DESC"]],
    attributes: [
      "id",
      "name",
      "email",
      "phone",
      "address",
      "deliveryDistrict",
      "role",
      "createdAt",
    ],
  });
  return { users: rows, total: count };
}

async function countByRole(role) {
  return repo.count({ where: { role } });
}

async function updateUser(id, body, files) {
  const user = await repo.findById(id);
  if (!user) throw new AppError("User not found.", 404);
  if (
    user.role === "admin" &&
    body.email !== undefined &&
    String(body.email).trim().toLowerCase() !== String(user.email || "").toLowerCase()
  ) {
    throw new AppError(
      "Ադմինի էլ․ հասցեն հնարավոր է փոխել միայն հաստատման կոդի միջոցով։",
      403,
      "EMAIL_CHANGE_VERIFICATION_REQUIRED",
    );
  }
  if (body.email && body.email !== user.email) {
    const existingUsers = await repo.findAll({ where: { email: body.email } });
    if (existingUsers.length > 0) {
      throw new AppError("Այս էլ․ հասցեն արդեն գրանցված է համակարգում։", 400);
    }
  }
  const prevRole = user.role;
  const prevEmail = user.email;
  const safeBody = filterUserBody(body, true);
  Object.assign(user, safeBody);
  await repo.save(user);
  if (user.role !== prevRole || user.email !== prevEmail) {
    await revokeAllUserSessions(user.id, "admin_action");
    notifyAdminForceLogout(user.id);
  }
  if (files?.user_img) {
    const img = await new Files(user, files.user_img).replace("user_img");
    throwIfUploadFailed(img);
    await user.createFile(img.table);
  }
  await invalidateUsersCache();
  return user;
}

async function updateMe(currentUserId, body, files) {
  const user = await repo.findById(currentUserId);
  if (!user) throw new AppError("User not found.", 404);
  if (
    user.role === "admin" &&
    body.email !== undefined &&
    String(body.email).trim().toLowerCase() !== String(user.email).toLowerCase()
  ) {
    throw new AppError(
      "Ադմինի էլ․ հասցեն հնարավոր է փոխել միայն հաստատման կոդի միջոցով։",
      403,
      "EMAIL_CHANGE_VERIFICATION_REQUIRED",
    );
  }
  if (body.email && body.email !== user.email) {
    const existingUsers = await repo.findAll({ where: { email: body.email } });
    if (existingUsers.length > 0) {
      throw new AppError("Այս էլ․ հասցեն արդեն գրանցված է համակարգում։", 400);
    }
  }
  const safeBody = filterUserBody(body, false);
  Object.assign(user, safeBody);
  await repo.save(user);
  if (files?.user_img) {
    const img = await new Files(user, files.user_img).replace("user_img");
    throwIfUploadFailed(img);
    await user.createFile(img.table);
  }
  await invalidateUsersCache();
  return user;
}

async function reorder(userIds) {
  if (!Array.isArray(userIds) || userIds.length === 0) {
    throw new AppError("userIds must be a non-empty array", 400);
  }
  const ids = userIds.map((id) => Number(id));
  if (ids.some((id) => !Number.isInteger(id) || id < 1)) {
    throw new AppError("Invalid user id in userIds", 400);
  }
  if (new Set(ids).size !== ids.length) {
    throw new AppError("userIds must not contain duplicates", 400);
  }
  const existing = await repo.findAllIds();
  const existingIds = new Set(existing.map((row) => row.id));
  if (ids.some((id) => !existingIds.has(id))) {
    throw new AppError("userIds contains unknown user id", 400);
  }

  let finalIds = ids;
  if (ids.length < existing.length) {
    const sentSet = new Set(ids);
    const remaining = existing
      .map((r) => r.id)
      .filter((id) => !sentSet.has(id));
    finalIds = [...ids, ...remaining];
  }

  const t = await dbCon.con.transaction();
  try {
    await repo.reorder(finalIds, t);
    await t.commit();
    await invalidateUsersCache();
  } catch {
    await rollbackQuietly(t);
    throw new AppError("Reorder failed", 500);
  }
}

async function hardDeleteUsers(rawIds, { requireAllFound = false } = {}) {
  const uniqueIds = [
    ...new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ];
  if (uniqueIds.length === 0) {
    throw new AppError("Անհրաժեշտ է ընտրել առնվազն մեկ օգտվող։", 400);
  }

  const {
    User,
    OAuthSession,
    RefreshToken,
    Order,
    File,
  } = DB.models;

  const users = await User.scope("withDeleted").findAll({
    where: { id: uniqueIds },
    attributes: ["id", "role"],
  });

  if (requireAllFound && users.length === 0) {
    throw new AppError("User not found.", 404);
  }
  if (users.length === 0) {
    return { deletedIds: [], deletedCount: 0 };
  }

  if (users.some((u) => u.role === "admin")) {
    throw new AppError("Ադմինիստրատորի հաշիվը հնարավոր չէ հեռացնել։", 403);
  }

  const targetIds = users.map((u) => u.id);

  // Collect session hashes before deleting rows.
  const activeSessions = await OAuthSession.findAll({
    where: { userId: targetIds },
    attributes: ["sessionTokenHash", "previousTokenHash"],
  });

  const t = await dbCon.con.transaction();
  try {
    await OAuthSession.destroy({ where: { userId: targetIds }, transaction: t });
    await RefreshToken.destroy({ where: { userId: targetIds }, transaction: t });
    if (Order) {
      await Order.update({ userId: null }, { where: { userId: targetIds }, transaction: t });
    }
    await File.destroy({
      where: { row_id: targetIds, name_used: "user_img" },
      individualHooks: true,
      transaction: t,
    });
    await User.scope("withDeleted").destroy({
      where: { id: targetIds },
      transaction: t,
    });
    await t.commit();
  } catch (err) {
    await rollbackQuietly(t);
    throw err;
  }

  // Purge Redis session entries and immediately kick active browser sessions over SSE.
  for (const s of activeSessions) {
    if (s.sessionTokenHash) {
      await redis.del(sessionKey(s.sessionTokenHash)).catch(() => {});
    }
    if (s.previousTokenHash) {
      await redis.del(sessionKey(s.previousTokenHash)).catch(() => {});
    }
  }
  for (const uid of targetIds) {
    notifyAdminForceLogout(uid);
  }

  await invalidateUsersCache();
  return { deletedIds: targetIds, deletedCount: targetIds.length };
}

async function deleteUser(id) {
  await hardDeleteUsers([id], { requireAllFound: true });
  return true;
}

async function bulkDeleteUsers(userIds) {
  if (!Array.isArray(userIds) || userIds.length === 0) {
    throw new AppError("userIds must be a non-empty array", 400);
  }
  return hardDeleteUsers(userIds);
}

async function deleteAvatar(currentUserId) {
  const user = await repo.findById(currentUserId);
  if (!user) throw new AppError("User not found.", 404);
  const file = await repo.findAvatarFileForUser(user.id);
  if (!file) throw new AppError("Avatar not found.", 404);
  await repo.destroyFileById(file.id);
  await invalidateUsersCache();
  return user;
}

module.exports = {
  getAll,
  listPaged,
  countByRole,
  updateUser,
  updateMe,
  deleteUser,
  bulkDeleteUsers,
  reorder,
  deleteAvatar,
};
