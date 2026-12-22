const catchAsync = require("../utils/catchAsync");
const categoryService = require("../services/category.service");
const { canUseAdminPrivilege } = require("./auth");

exports.getCategories = catchAsync(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === "true" && canUseAdminPrivilege(req);
  const { categories, fromCache } = await categoryService.list({ includeInactive });
  res.status(200).json({
    status: "success",
    fromCache,
    time: `${Date.now() - req.time} ms`,
    categories,
  });
});

exports.getCategory = catchAsync(async (req, res) => {
  const includeInactive = canUseAdminPrivilege(req);
  const category = await categoryService.getByIdOrSlug(req.params.id, {
    includeInactive,
  });
  res.status(200).json({
    status: "success",
    time: `${Date.now() - req.time} ms`,
    category,
  });
});

exports.createCategory = catchAsync(async (req, res) => {
  const category = await categoryService.create(req.body, req.files);
  res.status(201).json({
    status: "success",
    category,
  });
});

exports.updateCategory = catchAsync(async (req, res) => {
  const category = await categoryService.update(req.params.id, req.body, req.files);
  res.status(200).json({
    status: "success",
    category,
  });
});

exports.deleteCategory = catchAsync(async (req, res) => {
  await categoryService.remove(req.params.id);
  res.status(200).json({ status: "success" });
});

exports.reorderCategories = catchAsync(async (req, res) => {
  await categoryService.reorder(req.body.ids);
  res.status(200).json({ status: "success" });
});
