module.exports = (con, DataTypes) => {
  return con.define(
    "hero_slides",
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
      subtitle: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      badge: {
        type: DataTypes.STRING(150),
        allowNull: false,
        defaultValue: "",
      },
      bgColor: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "#EAE4DC",
      },
      image: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      category: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "",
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
