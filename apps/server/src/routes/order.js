const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { orderLimiter } = require("../utils/limiter");
const { authenticate, requireRole } = require("../middleware/authenticate");
const { adminIpAllowlist } = require("../middleware/adminIpAllowlist");
const { checkoutGuard } = require("../middleware/checkoutGuard");
const { registerAdminOrderClient } = require("../lib/sse");

router.post("/", security.csrfProtection, orderLimiter, checkoutGuard, ctrls.order.createOrder);
router.get("/delivery-quote", ctrls.order.getDeliveryQuote);

router.get(
  "/stream",
  adminIpAllowlist,
  authenticate,
  requireRole("admin"),
  (req, res) => {
    registerAdminOrderClient(req.user.id, res, req);
  },
);
router.get(
  "/stock-reviews",
  adminIpAllowlist,
  authenticate,
  requireRole("admin"),
  ctrls.order.getStockReviewItems,
);
router.patch(
  "/stock-reviews/:itemId",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.order.resolveStockReviewItem,
);
router.get("/", adminIpAllowlist, authenticate, requireRole("admin"), ctrls.order.getOrders);
router.get("/:id", adminIpAllowlist, authenticate, requireRole("admin"), ctrls.order.getOrder);
router.patch(
  "/:id/status",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.order.updateOrderStatus,
);
router.delete(
  "/:id",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.order.deleteOrder,
);

module.exports = router;
