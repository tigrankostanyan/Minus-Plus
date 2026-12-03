module.exports = (con, DataTypes) => {
  return con.define(
    "categories",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      slug: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      shortName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      bgClass: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "bg-emerald-50",
      },
      iconName: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "Package",
      },
      accentColor: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "#3BB77E",
      },
      sortControl: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      timestamps: true,
      indexes: [{ fields: ["sortControl"] }, { fields: ["isActive"] }],
    },
  );
};
