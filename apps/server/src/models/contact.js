module.exports = (con, DataTypes) => {
  const Contact = con.define("contacts", {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        isEmail: true,
      },
    },
    address: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    companyName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    map_iframe: {
      type: DataTypes.TEXT,
      field: "mapsAddress",
      allowNull: false,
    },
    facebook: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    instagram: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    whatsapp: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    telegram: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    workingHours: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    freeDeliveryThreshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 10000,
    },
    deliveryFee: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 800,
    },
    defaultDeliveryDistrict: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Ք․ Արթիկ",
    },
    deliveryDistricts: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    date: {
      type: DataTypes.DATE,
      defaultValue: con.literal("CURRENT_TIMESTAMP"),
      allowNull: false,
    },
  });
  return Contact;
};
