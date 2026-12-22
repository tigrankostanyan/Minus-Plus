const catchAsync = require("../utils/catchAsync");
const productService = require("../services/product.service");
const { canUseAdminPrivilege } = require("./auth");

exports.getProducts = catchAsync(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === "true" && canUseAdminPrivilege(req);
  const { products, total, page, limit, totalPages, fromCache } =
    await productService.list({
      ...req.query,
      includeInactive,
    });
  res.status(200).json({
    status: "success",
    fromCache,
    time: `${Date.now() - req.time} ms`,
    total,
    ...(page !== undefined ? { page, limit, totalPages } : {}),
    products,
  });
});

exports.getHomeProducts = catchAsync(async (req, res) => {
  const slim = req.query.fields === "card";
  const { products, fromCache } = await productService.getHomeCatalog({ slim });
  res.status(200).json({
    status: "success",
    fromCache,
    time: `${Date.now() - req.time} ms`,
    total: products.length,
    products,
  });
});

exports.getProductsByIds = catchAsync(async (req, res) => {
  const slim = req.query.fields === "card";
  const { products } = await productService.getByIdentifiers(req.query.ids ?? "", { slim });
  res.status(200).json({
    status: "success",
    time: `${Date.now() - req.time} ms`,
    total: products.length,
    products,
  });
});

exports.getSitemapProducts = catchAsync(async (req, res) => {
  const { entries, fromCache } = await productService.getSitemapEntries();
  res.status(200).json({
    status: "success",
    fromCache,
    total: entries.length,
    products: entries,
  });
});

exports.getProduct = catchAsync(async (req, res) => {
  const { product, related } =
    await productService.getByIdentifier(req.params.id);
  res.status(200).json({
    status: "success",
    time: `${Date.now() - req.time} ms`,
    product,
    related,
  });
});

exports.createProduct = catchAsync(async (req, res) => {
  const product = await productService.create(req.body, req.files);
  res.status(201).json({
    status: "success",
    product,
  });
});

exports.updateProduct = catchAsync(async (req, res) => {
  const product = await productService.update(req.params.id, req.body, req.files);
  res.status(200).json({
    status: "success",
    product,
  });
});

exports.updateProductStock = catchAsync(async (req, res) => {
  const product = await productService.updateStock(req.params.id, req.body.stock);
  res.status(200).json({
    status: "success",
    product,
  });
});

exports.deleteProduct = catchAsync(async (req, res) => {
  await productService.remove(req.params.id);
  res.status(200).json({ status: "success" });
});

exports.bulkDeleteProducts = catchAsync(async (req, res) => {
  const result = await productService.bulkRemove(req.body || {});
  res.status(200).json({ status: "success", ...result });
});

exports.reorderProducts = catchAsync(async (req, res) => {
  await productService.reorder(req.body.ids);
  res.status(200).json({ status: "success" });
});
