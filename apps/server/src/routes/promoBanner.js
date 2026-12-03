const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.auth.isLoggedIn, ctrls.promoBanner.getPromoBanners);
router.post(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.promoBanner.createPromoBanner,
);
router.patch(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.promoBanner.updatePromoBanner,
);
router.delete(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.promoBanner.deletePromoBanner,
);

module.exports = router;
