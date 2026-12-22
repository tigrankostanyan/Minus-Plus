const catchAsync = require("../utils/catchAsync");
const { getDashboardAnalytics } = require("../services/adminDashboard.service");
const { getCustomers } = require("../services/adminCustomers.service");

exports.getDashboardAnalytics = catchAsync(async (req, res) => {
  const payload = await getDashboardAnalytics({ fresh: req.query?.fresh === "1" });
  res.status(200).json({
    status: "success",
    data: payload,
  });
});

exports.getCustomers = catchAsync(async (req, res) => {
  const result = await getCustomers({
    page: req.query.page,
    limit: req.query.limit,
    q: req.query.q,
  });
  res.status(200).json({
    status: "success",
    ...result,
  });
});
