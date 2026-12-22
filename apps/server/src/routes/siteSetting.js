const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.siteSetting.getSiteSettings);

router.put(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.siteSetting.updateSiteSettings,
);

router.delete(
  "/logo",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.siteSetting.deleteSiteLogo,
);

router.delete(
  "/image/:nameUsed",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.siteSetting.deleteSiteImage,
);

router.get(
  "/notifications",
  authenticate,
  requireRole("admin"),
  ctrls.siteSetting.getNotificationSettings,
);

router.put(
  "/notifications",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.siteSetting.updateNotificationSettings,
);

router.post(
  "/notifications/test",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.siteSetting.testNotificationChannel,
);

module.exports = router;
