const router = require("express").Router();
const ctrls = require("../controllers");
const { authenticate, requireRole } = require("../middleware/authenticate");
const { adminIpAllowlist } = require("../middleware/adminIpAllowlist");

router.use(adminIpAllowlist);

router.get(
  "/",
  authenticate,
  requireRole("admin"),
  ctrls.admin_analytics.getDashboardAnalytics,
);

router.get(
  "/customers",
  authenticate,
  requireRole("admin"),
  ctrls.admin_analytics.getCustomers,
);

module.exports = router;
