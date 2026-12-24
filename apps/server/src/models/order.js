const pii = require("../lib/piiCrypto");
const { normalizeArmenianPhone } = require("../utils/phone");

function normalizePhoneForIndex(raw) {
  const str = String(raw ?? "").trim();
  if (!str) return "";
  const arm = normalizeArmenianPhone(str);
  return arm || str.replace(/\s+/g, "");
}

function decryptField(raw) {
  if (!raw || typeof raw !== "string") return raw;
  return pii.isEncrypted(raw) ? pii.decryptPii(raw) : raw;
}

function encryptField(val) {
  if (val === null || val === undefined || val === "") return val;
  const str = String(val);
  if (pii.isEncrypted(str)) return str;
  if (pii.isPiiEncryptionEnabled()) return pii.encryptPii(str);
  return str;
}

module.exports = (con, DataTypes) => {
  return con.define(
    "orders",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      orderNumber: {
        type: DataTypes.STRING(32),
        allowNull: false,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      customerName: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      phone: {
        type: DataTypes.STRING(255),
        allowNull: false,
        get() {
          return decryptField(this.getDataValue("phone"));
        },
        set(val) {
          const str = String(val ?? "").trim();
          const plain = pii.isEncrypted(str) ? decryptField(str) : str;
          const idx = pii.blindIndex(normalizePhoneForIndex(plain));
          if (idx) {
            this.setDataValue("phoneBlindIndex", idx);
          }
          this.setDataValue("phone", encryptField(str));
        },
      },
      phoneBlindIndex: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      searchTokenVersion: {
        type: DataTypes.TINYINT.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      address: {
        type: DataTypes.TEXT,
        allowNull: false,
        get() {
          return decryptField(this.getDataValue("address"));
        },
        set(val) {
          this.setDataValue("address", encryptField(val));
        },
      },
      deliveryDistrict: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "Ք․ Արթիկ",
      },
      locationLat: {
        type: DataTypes.DECIMAL(10, 7),
        allowNull: true,
      },
      locationLng: {
        type: DataTypes.DECIMAL(10, 7),
        allowNull: true,
      },
      locationAccuracy: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      locationMapsUrl: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      locationResolvedAddress: {
        type: DataTypes.TEXT,
        allowNull: true,
        get() {
          return decryptField(this.getDataValue("locationResolvedAddress"));
        },
        set(val) {
          this.setDataValue("locationResolvedAddress", encryptField(val));
        },
      },
      paymentMethod: {
        type: DataTypes.ENUM("cash", "idram", "telcell", "card"),
        allowNull: false,
        defaultValue: "cash",
      },
      paymentStatus: {
        type: DataTypes.ENUM("pending", "paid", "failed", "refunded"),
        allowNull: false,
        defaultValue: "pending",
      },
      promoCode: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      subtotal: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      discountAmount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      deliveryFee: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      deliveryDistanceKm: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true,
      },
      deliveryFeePerKm: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      deliveryDistanceSource: {
        type: DataTypes.STRING(16),
        allowNull: true,
        defaultValue: null,
      },
      total: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      itemCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM(
          "PENDING_APPROVAL",
          "CONFIRMED",
          "OUT_FOR_DELIVERY",
          "DELIVERED",
          "CANCELLED",
        ),
        allowNull: false,
        defaultValue: "PENDING_APPROVAL",
      },
      deliveryTimeframe: {
        type: DataTypes.STRING(120),
        allowNull: true,
        defaultValue: null,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      idempotencyKey: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      trackingToken: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      statusHistory: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      timestamps: true,
      defaultScope: {
        where: { deletedAt: null },
      },
      scopes: {
        withDeleted: {},
      },
      indexes: [
        { name: "orderNumber", unique: true, fields: ["orderNumber"] },
        { name: "idempotencyKey", unique: true, fields: ["idempotencyKey"] },
        { name: "trackingToken", unique: true, fields: ["trackingToken"] },
        { fields: ["userId"] },
        { fields: ["userId", "createdAt"] },
        { fields: ["phone"] },
        { fields: ["phoneBlindIndex"] },
        { fields: ["status"] },
        { fields: ["deliveryDistrict"] },
        { fields: ["createdAt"] },
        { fields: ["deletedAt"] },
        { name: "idx_orders_deleted_created_id", fields: ["deletedAt", "createdAt", "id"] },
        {
          name: "idx_orders_deleted_search_ver_id",
          fields: ["deletedAt", "searchTokenVersion", "id"],
        },
      ],
    },
  );
};
