module.exports = (sequelize, DataTypes) => {
  const AboutSetting = sequelize.define(
    "AboutSetting",
    {
      title: {
        type: DataTypes.STRING,
        defaultValue: "«Plus-Minus» Առցանց Սուպերմարկետ",
      },
      description: {
        type: DataTypes.TEXT,
        defaultValue:
          "Մենք համագործակցում ենք անմիջապես հայկական ֆերմերների և արտադրողների հետ՝ ամեն օր ապահովելով թարմ կաթնամթերք, միրգ, բանջարեղեն և օրգանական մթերքներ։",
      },
      image_url: {
        type: DataTypes.STRING,
      },
      content: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: "about_settings",
      timestamps: true,
    },
  );

  return AboutSetting;
};
