const { USERS_TTL, MAX_ALL_USERS } = require("../constants/cache");
const cache = require("../utils/cache");
const AppError = require("../utils/appError");
const dbCon = require("../utils/db");
const { revokeAllUserSessions } = require("../lib/session");
const { notifyAdminForceLogout } = require("../lib/sse");
const { rollbackQuietly } = require("../utils/transaction");
const repo = require("../repositories/userRepository");
const DB = require("../models");
const { Sequelize } = DB;
const { filterUserBody } = require("../utils/fieldFilter");
const { escapeLike } = require("../utils/sqlEscape");
const {
  usersCacheKey,
  invalidateUsersCache,
  validateUserEmailChange,
  replaceUserAvatar,
  hardDeleteUsers,
} = require("./user.helpers");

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
  await validateUserEmailChange(user, body.email);
  const prevRole = user.role;
  const prevEmail = user.email;
  const safeBody = filterUserBody(body, true);
  Object.assign(user, safeBody);
  await repo.save(user);
  if (user.role !== prevRole || user.email !== prevEmail) {
    await revokeAllUserSessions(user.id, "admin_action");
    notifyAdminForceLogout(user.id);
  }
  await replaceUserAvatar(user, files);
  await invalidateUsersCache();
  return user;
}

async function updateMe(currentUserId, body, files) {
  const user = await repo.findById(currentUserId);
  if (!user) throw new AppError("User not found.", 404);
  await validateUserEmailChange(user, body.email);
  const safeBody = filterUserBody(body, false);
  Object.assign(user, safeBody);
  await repo.save(user);
  await replaceUserAvatar(user, files);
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
