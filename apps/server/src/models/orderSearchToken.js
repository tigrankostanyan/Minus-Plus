module.exports = (con, DataTypes) => {
  return con.define(
    "order_search_tokens",
    {
      tokenHash: {
        type: DataTypes.SMALLINT.UNSIGNED,
        primaryKey: true,
        allowNull: false,
      },
      orderId: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
        references: {
          model: "orders",
          key: "id",
        },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
    },
    {
      timestamps: false,
      indexes: [
        {
          name: "idx_order_search_tokens_order_id",
          fields: ["orderId"],
        },
      ],
    },
  );
};
