module.exports = (con, DataTypes) => {
  return con.define(
    "newsletter_subscribers",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        validate: { isEmail: true },
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      timestamps: true,
      indexes: [
        { name: "email", unique: true, fields: ["email"] },
        { fields: ["isActive"] },
      ],
    },
  );
};
