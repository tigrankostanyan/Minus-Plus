module.exports = (con, DataTypes) => {
  const FaqCategory = con.define(
    "faq_categories",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      name: { type: DataTypes.STRING, allowNull: false },
    },
    {
      timestamps: true,
      indexes: [{ name: "name", unique: true, fields: ["name"] }],
    },
  );
  return FaqCategory;
};
