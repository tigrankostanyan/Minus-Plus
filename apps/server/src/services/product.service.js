const { serializeProduct } = require("./product/serializers");
const { list } = require("./product/listQuery");
const {
  getHomeCatalog,
  getSitemapEntries,
  getByIdentifier,
  getByIdentifiers,
} = require("./product/catalog");
const { create, update } = require("./product/write");
const {
  updateStock,
  remove,
  bulkRemove,
  reorder,
} = require("./product/maintenance");

module.exports = {
  serializeProduct,
  list,
  getHomeCatalog,
  getSitemapEntries,
  getByIdentifier,
  getByIdentifiers,
  create,
  update,
  updateStock,
  remove,
  bulkRemove,
  reorder,
};
