module.exports = (con, DataTypes) => {
  return con.define(
    "promo_banners",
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
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      ctaLabel: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "Գնել հիմա",
      },
      category: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      bgColor: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "#F0ECE3",
      },
      image: {
        type: DataTypes.STRING(500),
        allowNull: false,
      },
      placement: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "promo_row",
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
        { fields: ["isActive"] },
        { fields: ["sortControl"] },
      ],
    },
  );
};
