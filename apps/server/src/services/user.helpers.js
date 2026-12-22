const { USERS_ALL_KEY } = require("../constants/cache");
const cache = require("../utils/cache");
const redis = require("../utils/redisClient");
const AppError = require("../utils/appError");
const dbCon = require("../utils/db");
const Files = require("../controllers/File");
const { sessionKey } = require("../lib/session");
const { notifyAdminForceLogout } = require("../lib/sse");
const { rollbackQuietly } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const repo = require("../repositories/userRepository");
const DB = require("../models");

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

async function validateUserEmailChange(user, email) {
  if (
    user.role === "admin" &&
    email !== undefined &&
    String(email).trim().toLowerCase() !== String(user.email || "").toLowerCase()
  ) {
    throw new AppError(
      "Ադմինի էլ․ հասցեն հնարավոր է փոխել միայն հաստատման կոդի միջոցով։",
      403,
      "EMAIL_CHANGE_VERIFICATION_REQUIRED",
    );
  }
  if (email && email !== user.email) {
    const existingUsers = await repo.findAll({ where: { email } });
    if (existingUsers.length > 0) {
      throw new AppError("Այս էլ․ հասցեն արդեն գրանցված է համակարգում։", 400);
    }
  }
}

async function replaceUserAvatar(user, files) {
  if (!files?.user_img) return;
  const img = await new Files(user, files.user_img).replace("user_img");
  throwIfUploadFailed(img);
  await user.createFile(img.table);
}

async function hardDeleteUsers(rawIds, { requireAllFound = false } = {}) {
  const uniqueIds = [
    ...new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ];
  if (uniqueIds.length === 0) {
    throw new AppError("Անհրաժեշտ է ընտրել առնվազն մեկ օգտվող։", 400);
  }

  const { User, OAuthSession, Order, File } = DB.models;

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

  // Capture session hashes before deletion so Redis keys can be purged after commit.
  const activeSessions = await OAuthSession.findAll({
    where: { userId: targetIds },
    attributes: ["sessionTokenHash", "previousTokenHash"],
  });

  const t = await dbCon.con.transaction();
  try {
    await OAuthSession.destroy({ where: { userId: targetIds }, transaction: t });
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

module.exports = {
  usersCacheKey,
  invalidateUsersCache,
  validateUserEmailChange,
  replaceUserAvatar,
  hardDeleteUsers,
};
