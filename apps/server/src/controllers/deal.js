const catchAsync = require("../utils/catchAsync");
const { canUseAdminPrivilege } = require("./auth");
const dealService = require("../services/deal.service");

exports.getDeals = catchAsync(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === "true" && canUseAdminPrivilege(req);
  const { deals, fromCache } = await dealService.listDeals({ includeInactive });
  res.status(200).json({
    status: "success",
    fromCache,
    time: `${Date.now() - req.time} ms`,
    deals,
  });
});

exports.createDeal = catchAsync(async (req, res) => {
  const deal = await dealService.createDeal(req.body || {}, req.files);
  res.status(201).json({ status: "success", deal });
});

exports.updateDeal = catchAsync(async (req, res) => {
  const deal = await dealService.updateDeal(req.params.id, req.body || {}, req.files);
  res.status(200).json({ status: "success", deal });
});

exports.deleteDeal = catchAsync(async (req, res) => {
  await dealService.deleteDeal(req.params.id);
  res.status(200).json({ status: "success" });
});
