module.exports = (con, DataTypes) => {
  return con.define(
    "products",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      sku: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      slug: {
        type: DataTypes.STRING(160),
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      categoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      subcategoryId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      price: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      oldPrice: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      costPrice: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      discountEndsAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      unit: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      producer: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      stock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      image: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      gallery: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      badge: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      specs: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      packOptions: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      tags: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      variants: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      isPopular: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isFeatured: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isNew: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isTopSelling: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isTrending: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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
      deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      timestamps: true,
      defaultScope: {
        where: { deletedAt: null },
      },
      scopes: {
        withDeleted: {},
      },
      indexes: [
        { name: "sku", unique: true, fields: ["sku"] },
        { name: "slug", unique: true, fields: ["slug"] },
        { fields: ["categoryId"] },
        { fields: ["subcategoryId"] },
        { fields: ["isActive"] },
        { fields: ["isActive", "stock"] },
        { fields: ["isPopular"] },
        { fields: ["isFeatured"] },
        { fields: ["isNew"] },
        { fields: ["sortControl"] },
        { fields: ["deletedAt"] },
        { name: "idx_products_active_popular", fields: ["isActive", "deletedAt", "isPopular", "id"] },
        { name: "idx_products_active_cat_price", fields: ["isActive", "deletedAt", "categoryId", "price"] },
        { name: "idx_products_active_subcat", fields: ["isActive", "deletedAt", "subcategoryId"] },
        { name: "idx_products_active_price", fields: ["isActive", "deletedAt", "price"] },
        { name: "idx_products_cat_popular", fields: ["isActive", "deletedAt", "categoryId", "isPopular", "id"] },
        { name: "idx_products_subcat_popular", fields: ["isActive", "deletedAt", "subcategoryId", "isPopular", "id"] },
        { name: "idx_products_active_price_id", fields: ["isActive", "deletedAt", "price", "id"] },
        { name: "idx_products_active_featured", fields: ["isActive", "deletedAt", "isFeatured", "isPopular", "id"] },
        { name: "idx_products_active_new", fields: ["isActive", "deletedAt", "isNew", "isPopular", "id"] },
        { name: "idx_products_active_oldprice", fields: ["isActive", "deletedAt", "oldPrice", "price"] },
        { type: "FULLTEXT", name: "idx_products_ft_search", fields: ["name", "producer", "sku"] },
      ],
    },
  );
};
