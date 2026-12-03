const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.aboutSetting.getAboutSettings);

router.put(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.aboutSetting.updateAboutSettings,
);

router.delete(
  "/image",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.aboutSetting.deleteAboutImage,
);

module.exports = router;
