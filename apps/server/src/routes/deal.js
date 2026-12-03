const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.auth.isLoggedIn, ctrls.deal.getDeals);
router.post(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.deal.createDeal,
);
router.patch(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.deal.updateDeal,
);
router.delete(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.deal.deleteDeal,
);

module.exports = router;
