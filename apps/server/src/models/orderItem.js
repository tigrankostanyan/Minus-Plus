module.exports = (con, DataTypes) => {
  return con.define(
    "order_items",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      orderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      productId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      productSku: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      productName: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      productImage: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      selectedPack: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      variantId: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      variantLabel: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      variantColor: {
        type: DataTypes.STRING(16),
        allowNull: true,
      },
      unitPrice: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      stockUnits: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      stockUnitsStatus: {
        type: DataTypes.STRING(16),
        allowNull: true,
      },
      stockUnitsEstimate: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      stockUnitsReviewReason: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      lineTotal: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      timestamps: true,
      indexes: [
        { fields: ["orderId"] },
        { fields: ["productId"] },
        { name: "idx_order_items_stock_status", fields: ["stockUnitsStatus"] },
      ],
    },
  );
};
