module.exports = (sequelize, DataTypes) => {
  const AboutSetting = sequelize.define(
    "AboutSetting",
    {
      title: {
        type: DataTypes.STRING,
        defaultValue: "PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։",
      },
      description: {
        type: DataTypes.TEXT,
        defaultValue:
          "PlusMinus.am-ը ժամանակակից օնլայն առևտրային հարթակ է, որը ստեղծվել է մեկ պարզ նպատակով՝ դարձնել առօրյա գնումներն առավել մատչելի, արագ և հարմարավետ։\n\nՄեզ մոտ դուք կգտնեք առաջին անհրաժեշտության ապրանքների լայն տեսականի՝ շուկայականից զգալիորեն ցածր գներով։",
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
