const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.auth.isLoggedIn, ctrls.heroSlide.getHeroSlides);
router.post(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.heroSlide.createHeroSlide,
);
router.put(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.heroSlide.updateHeroSlide,
);
router.patch(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.heroSlide.updateHeroSlide,
);
router.delete(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.heroSlide.deleteHeroSlide,
);

module.exports = router;
