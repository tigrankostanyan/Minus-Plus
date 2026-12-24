const DB = require("../utils/db");
const connect = DB.con;
const Sequelize = DB.Sequelize;

DB.models = {
  User: require("./user")(connect, Sequelize.DataTypes),
  Category: require("./category")(connect, Sequelize.DataTypes),
  Subcategory: require("./subcategory")(connect, Sequelize.DataTypes),
  Product: require("./product")(connect, Sequelize.DataTypes),
  Deal: require("./deal")(connect, Sequelize.DataTypes),
  PromoBanner: require("./promoBanner")(connect, Sequelize.DataTypes),
  HeroSlide: require("./heroSlide")(connect, Sequelize.DataTypes),
  Order: require("./order")(connect, Sequelize.DataTypes),
  OrderItem: require("./orderItem")(connect, Sequelize.DataTypes),
  OrderSearchToken: require("./orderSearchToken")(connect, Sequelize.DataTypes),
  File: require("./file")(connect, Sequelize.DataTypes),
  Contact: require("./contact")(connect, Sequelize.DataTypes),
  ContactMessage: require("./contactMessage")(connect, Sequelize.DataTypes),
  NewsletterSubscriber: require("./newsletterSubscriber")(connect, Sequelize.DataTypes),
  Faq: require("./faq")(connect, Sequelize.DataTypes),
  FaqCategory: require("./faqCategory")(connect, Sequelize.DataTypes),
  AdminMenuItem: require("./adminMenuItem")(connect, Sequelize.DataTypes),
  AboutSetting: require("./aboutSetting")(connect, Sequelize.DataTypes),
  SiteSetting: require("./siteSetting")(connect, Sequelize.DataTypes),
  OAuthSession: require("./oauthSession")(connect, Sequelize.DataTypes),
  LoginAttempt: require("./loginAttempt")(connect, Sequelize.DataTypes),
  // Audit trail with no User association: userId is a hash, not a foreign key.
  SecurityEvent: require("./securityEvent")(connect, Sequelize.DataTypes),
  EmailChangeRequest: require("./emailChangeRequest")(connect, Sequelize.DataTypes),
  PasswordResetRequest: require("./passwordResetRequest")(connect, Sequelize.DataTypes),
};

// Categories & Subcategories
DB.models.Category.hasMany(DB.models.Subcategory, {
  foreignKey: "categoryId",
  as: "subcategories",
  onDelete: "CASCADE",
});
DB.models.Subcategory.belongsTo(DB.models.Category, {
  foreignKey: "categoryId",
  as: "category",
});
DB.models.Subcategory.hasMany(DB.models.Subcategory, {
  foreignKey: "parentId",
  as: "children",
  onDelete: "CASCADE",
});
DB.models.Subcategory.belongsTo(DB.models.Subcategory, {
  foreignKey: "parentId",
  as: "parent",
});

// Products
DB.models.Category.hasMany(DB.models.Product, {
  foreignKey: "categoryId",
  as: "products",
  onDelete: "RESTRICT",
});
DB.models.Product.belongsTo(DB.models.Category, {
  foreignKey: "categoryId",
  as: "category",
});
DB.models.Subcategory.hasMany(DB.models.Product, {
  foreignKey: "subcategoryId",
  as: "products",
  onDelete: "RESTRICT",
});
DB.models.Product.belongsTo(DB.models.Subcategory, {
  foreignKey: "subcategoryId",
  as: "subcategory",
});

// Deals
DB.models.Product.hasMany(DB.models.Deal, {
  foreignKey: "productId",
  as: "deals",
  onDelete: "CASCADE",
});
DB.models.Deal.belongsTo(DB.models.Product, {
  foreignKey: "productId",
  as: "product",
});

// Orders & OrderItems
DB.models.User.hasMany(DB.models.Order, {
  foreignKey: "userId",
  as: "orders",
  onDelete: "SET NULL",
});
DB.models.Order.belongsTo(DB.models.User, {
  foreignKey: "userId",
  as: "user",
});
DB.models.Order.hasMany(DB.models.OrderItem, {
  foreignKey: "orderId",
  as: "items",
  onDelete: "CASCADE",
});
DB.models.OrderItem.belongsTo(DB.models.Order, {
  foreignKey: "orderId",
  as: "order",
});
DB.models.Product.hasMany(DB.models.OrderItem, {
  foreignKey: "productId",
  as: "orderItems",
  onDelete: "SET NULL",
});
DB.models.OrderItem.belongsTo(DB.models.Product, {
  foreignKey: "productId",
  as: "product",
});
DB.models.Order.hasMany(DB.models.OrderSearchToken, {
  foreignKey: "orderId",
  as: "searchTokens",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
DB.models.OrderSearchToken.belongsTo(DB.models.Order, {
  foreignKey: "orderId",
  as: "order",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});

// Polymorphic File associations
DB.models.User.hasMany(DB.models.File, {
  foreignKey: "row_id",
  sourceKey: "id",
  as: "files",
  constraints: false,
  scope: { name_used: "user_img" },
});
DB.models.File.belongsTo(DB.models.User, {
  foreignKey: "row_id",
  targetKey: "id",
  as: "user",
  constraints: false,
  scope: { name_used: "user_img" },
});

DB.models.Product.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "products" },
});
DB.models.File.belongsTo(DB.models.Product, {
  foreignKey: "row_id",
  as: "product",
  constraints: false,
});

DB.models.Category.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "categories" },
});
DB.models.File.belongsTo(DB.models.Category, {
  foreignKey: "row_id",
  as: "category",
  constraints: false,
});

DB.models.Subcategory.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "subcategories" },
});
DB.models.File.belongsTo(DB.models.Subcategory, {
  foreignKey: "row_id",
  as: "subcategory",
  constraints: false,
});

DB.models.HeroSlide.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "hero_slides" },
});
DB.models.File.belongsTo(DB.models.HeroSlide, {
  foreignKey: "row_id",
  as: "heroSlide",
  constraints: false,
});

DB.models.PromoBanner.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "promo_banners" },
});
DB.models.File.belongsTo(DB.models.PromoBanner, {
  foreignKey: "row_id",
  as: "promoBanner",
  constraints: false,
});

DB.models.Deal.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "deals" },
});
DB.models.File.belongsTo(DB.models.Deal, {
  foreignKey: "row_id",
  as: "deal",
  constraints: false,
});

DB.models.AboutSetting.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "about" },
});
DB.models.File.belongsTo(DB.models.AboutSetting, {
  foreignKey: "row_id",
  as: "about",
  constraints: false,
});

DB.models.SiteSetting.hasMany(DB.models.File, {
  foreignKey: "row_id",
  as: "files",
  constraints: false,
  scope: { table_name: "logo" },
});
DB.models.File.belongsTo(DB.models.SiteSetting, {
  foreignKey: "row_id",
  as: "siteSetting",
  constraints: false,
});

// Auth sessions
DB.models.User.hasMany(DB.models.OAuthSession, {
  foreignKey: "userId",
  as: "oauthSessions",
  onDelete: "CASCADE",
});
DB.models.OAuthSession.belongsTo(DB.models.User, {
  foreignKey: "userId",
  as: "user",
});
DB.models.User.hasMany(DB.models.EmailChangeRequest, {
  foreignKey: "userId",
  as: "emailChangeRequests",
  onDelete: "CASCADE",
});
DB.models.EmailChangeRequest.belongsTo(DB.models.User, {
  foreignKey: "userId",
  as: "user",
});
DB.models.User.hasMany(DB.models.PasswordResetRequest, {
  foreignKey: "userId",
  as: "passwordResetRequests",
  onDelete: "CASCADE",
});
DB.models.PasswordResetRequest.belongsTo(DB.models.User, {
  foreignKey: "userId",
  as: "user",
});

module.exports = DB;
