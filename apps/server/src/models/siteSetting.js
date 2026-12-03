module.exports = (sequelize, DataTypes) => {
  const SiteSetting = sequelize.define(
    "SiteSetting",
    {
      logo_url: { type: DataTypes.STRING, allowNull: true },
      notificationSettings: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      tableName: "site_settings",
      timestamps: true,
    }
  );

  return SiteSetting;
};
