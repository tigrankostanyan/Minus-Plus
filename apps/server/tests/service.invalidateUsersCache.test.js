"use strict";
// Tests that invalidateUsersCache clears all expected cache keys.

// --- mocks (must be before any require of the module under test) ---
jest.mock("../src/utils/redisClient", () => ({
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../src/utils/db", () => ({ con: { transaction: jest.fn() } }));
jest.mock("../src/repositories/userRepository");
jest.mock("../src/controllers/File");
jest.mock("../src/lib/session", () => ({ sessionKey: (h) => `sess:${h}` }));
jest.mock("../src/lib/sse", () => ({ notifyAdminForceLogout: jest.fn() }));
jest.mock("../src/utils/upload", () => ({ throwIfUploadFailed: jest.fn() }));
jest.mock("../src/models", () => ({ Sequelize: { Op: { notIn: Symbol(), ne: Symbol(), or: Symbol(), like: Symbol() } }, models: {} }));

const redis = require("../src/utils/redisClient");
const { USERS_ALL_KEY } = require("../src/constants/cache");

// We exercise invalidateUsersCache indirectly via the exported module so we
// verify the real implementation without relying on internal exports.
const userService = require("../src/services/user.service");

describe("invalidateUsersCache (via user.service)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("deletes USERS_ALL_KEY and known sub-keys on reorder", async () => {
    const repo = require("../src/repositories/userRepository");
    repo.findAllIds = jest.fn().mockResolvedValue([]);
    // reorder with an empty finalIds list triggers invalidateUsersCache after commit
    // But reorder validates non-empty, so we test deleteAvatar instead.
    repo.findById = jest.fn().mockResolvedValue({ id: 1 });
    repo.findAvatarFileForUser = jest.fn().mockResolvedValue(null);

    // deleteAvatar throws when file not found — still fires cache invalidation? No.
    // So test via updateUser path: provide minimal stubs.
    repo.findById.mockResolvedValue({
      id: 1,
      email: "a@a.am",
      role: "user",
      save: jest.fn().mockResolvedValue(undefined),
    });
    repo.save = jest.fn().mockResolvedValue(undefined);

    await userService.updateUser(1, { name: "X" }, {});

    // invalidateUsersCache must have called del 3 times
    expect(redis.del).toHaveBeenCalledWith(USERS_ALL_KEY);
    expect(redis.del).toHaveBeenCalledWith(`${USERS_ALL_KEY}:all`);
    expect(redis.del).toHaveBeenCalledWith(`${USERS_ALL_KEY}:admin`);
  });
});
