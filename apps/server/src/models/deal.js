module.exports = (con, DataTypes) => {
  return con.define(
    "deals",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      code: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      productId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      producer: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      price: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      oldPrice: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      image: {
        type: DataTypes.STRING(500),
        allowNull: false,
      },
      endsAtOffsetHours: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 24,
      },
      endsAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      sortControl: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      timestamps: true,
      indexes: [
        { name: "code", unique: true, fields: ["code"] },
        { fields: ["productId"] },
        { fields: ["isActive"] },
        { fields: ["sortControl"] },
      ],
    },
  );
};
