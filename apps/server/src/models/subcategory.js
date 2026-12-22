module.exports = (con, DataTypes) => {
  return con.define(
    "subcategories",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      categoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      parentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      slug: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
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
        { name: "slug", unique: true, fields: ["slug"] },
        { fields: ["categoryId"] },
        { fields: ["parentId"] },
        { fields: ["sortControl"] },
      ],
    },
  );
};
