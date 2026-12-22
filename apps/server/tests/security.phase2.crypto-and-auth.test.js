"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const { ARGON2_PARAMS, needsRehash, hashPassword, verifyPassword } = require("../src/utils/password");
const {
  encryptPii,
  decryptPii,
  blindIndex,
  isPiiEncryptionEnabled,
} = require("../src/lib/piiCrypto");

describe("Phase 2 security crypto, MFA & model encryption", () => {
  const origEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...origEnv };
    jest.restoreAllMocks();
  });

  test("Argon2id meets OWASP >=64MiB and time >=3 and flags weak hashes for rehash", async () => {
    expect(ARGON2_PARAMS.memoryCost).toBeGreaterThanOrEqual(65536);
    expect(ARGON2_PARAMS.timeCost).toBeGreaterThanOrEqual(3);
    expect(needsRehash("$argon2id$v=19$m=19456,t=2,p=1$salt$hash")).toBe(true);
    expect(needsRehash("$argon2id$v=19$m=65536,t=3,p=1$salt$hash")).toBe(false);

    const hash = await hashPassword("StrongPass#2026");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword("StrongPass#2026", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  test("piiCrypto encrypts/decrypts UTF-8 PII, detects tampering, and builds blind index", () => {
    process.env.PII_ENCRYPTION_KEY = "0123456789abcdef".repeat(4);
    expect(isPiiEncryptionEnabled()).toBe(true);

    const plain = "Արթիկ, Աբովյան 12 · 091234567";
    const cipher = encryptPii(plain);
    expect(cipher.startsWith("enc:v1:")).toBe(true);
    expect(cipher).not.toContain("091234567");
    expect(decryptPii(cipher)).toBe(plain);

    const parts = cipher.split(":");
    parts[3] = "0".repeat(32);
    expect(() => decryptPii(parts.join(":"))).toThrow();

    expect(decryptPii("091000000")).toBe("091000000");

    const idx1 = blindIndex("091234567");
    const idx2 = blindIndex(" 091234567 ");
    expect(idx1).toHaveLength(64);
    expect(idx1).toBe(idx2);
  });

  test("User.mfaSecret encrypts at rest when PII_ENCRYPTION_KEY is set and fails closed in production without key", () => {
    const DB = require("../src/models");
    const { User } = DB.models;

    process.env.PII_ENCRYPTION_KEY = "0123456789abcdef".repeat(4);
    const u = User.build({ name: "Admin", email: "a@example.com", password: "x" });
    u.mfaSecret = "JBSWY3DPEHPK3PXP";
    const storedRaw = u.getDataValue("mfaSecret");
    expect(storedRaw.startsWith("enc:v1:")).toBe(true);
    expect(storedRaw).not.toContain("JBSWY3DPEHPK3PXP");
    expect(u.mfaSecret).toBe("JBSWY3DPEHPK3PXP");

    delete process.env.PII_ENCRYPTION_KEY;
    process.env.NODE_ENV = "production";
    const uProd = User.build({ name: "Admin", email: "b@example.com", password: "x" });
    expect(() => {
      uProd.mfaSecret = "JBSWY3DPEHPK3PXP";
    }).toThrow(/PII_ENCRYPTION_KEY/);
  });

  test("verifyAndConsumeTotp blocks concurrent/duplicate TOTP replay atomically", async () => {
    const redis = require("../src/utils/redisClient");
    const totp = require("../src/utils/totp");
    const { verifyAndConsumeTotp } = require("../src/controllers/mfa");
    await redis.flushAll();

    const secret = totp.generateSecret();
    const code = totp.totp(secret);
    const fakeUser = { id: 999, mfaSecret: secret };

    const [r1, r2] = await Promise.all([
      verifyAndConsumeTotp(fakeUser, code),
      verifyAndConsumeTotp(fakeUser, code),
    ]);
    const validCount = [r1, r2].filter((r) => r.valid).length;
    const replayCount = [r1, r2].filter((r) => r.reason === "replayed").length;
    expect(validCount).toBe(1);
    expect(replayCount).toBe(1);
  });

  test("notify blocks CallMeBot in production and validates Telegram bot token format", async () => {
    const { sendWhatsAppMessage, sendTelegramMessage } = require("../src/utils/notify");
    process.env.NODE_ENV = "production";
    await expect(
      sendWhatsAppMessage("test", {
        provider: "callmebot",
        callmebotPhone: "+37491234567",
        callmebotApiKey: "secret",
      }),
    ).rejects.toThrow(/CallMeBot is disabled in production/);

    await expect(
      sendTelegramMessage("test", {
        botToken: "bad/token/../inject",
        chatId: "12345",
      }),
    ).rejects.toThrow(/Invalid Telegram bot token format/);
  });

  test("Order model encrypts phone/address/locationResolvedAddress at rest and computes consistent phoneBlindIndex", () => {
    const DB = require("../src/models");
    const { Order } = DB.models;

    process.env.PII_ENCRYPTION_KEY = "fedcba9876543210".repeat(4);

    const o1 = Order.build({
      orderNumber: "PM-100001",
      customerName: "Արամ Պետրոսյան",
      phone: "+374 91 23 45 67",
      address: "Արթիկ, Աբովյան 12",
      locationResolvedAddress: "Abovyan 12, Artik, Armenia",
    });
    const o2 = Order.build({
      orderNumber: "PM-100002",
      customerName: "Արամ Պետրոսյան",
      phone: "091234567",
      address: "Արթիկ, Աբովյան 12",
    });

    expect(o1.getDataValue("phone").startsWith("enc:v1:")).toBe(true);
    expect(o1.getDataValue("address").startsWith("enc:v1:")).toBe(true);
    expect(o1.getDataValue("locationResolvedAddress").startsWith("enc:v1:")).toBe(true);
    expect(o1.getDataValue("phone")).not.toContain("91 23 45 67");
    expect(o1.getDataValue("address")).not.toContain("Աբովյան");

    expect(o1.phone).toBe("+374 91 23 45 67");
    expect(o1.address).toBe("Արթիկ, Աբովյան 12");
    expect(o1.locationResolvedAddress).toBe("Abovyan 12, Artik, Armenia");

    expect(o1.phoneBlindIndex).toHaveLength(64);
    expect(o1.phoneBlindIndex).toBe(o2.phoneBlindIndex);

    // Random IV ensures identical addresses produce distinct ciphertexts
    expect(o1.getDataValue("address")).not.toBe(o2.getDataValue("address"));
  });
});
