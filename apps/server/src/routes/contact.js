const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");
const { contactLimiter } = require("../utils/limiter");

router
  .route("/")
  .get(ctrls.contact.getContacts)
  .patch(
    security.csrfProtection,
    authenticate,
    requireRole("admin"),
    ctrls.contact.updateContacts,
  );
router.post(
  "/message",
  security.csrfProtection,
  contactLimiter,
  ctrls.contact.createMessage,
);
router.post(
  "/subscribe",
  security.csrfProtection,
  contactLimiter,
  ctrls.contact.subscribe,
);
router.get(
  "/subscribers",
  authenticate,
  requireRole("admin"),
  ctrls.contact.getSubscribers,
);
router.get(
  "/message",
  authenticate,
  requireRole("admin"),
  ctrls.contact.getMessages,
);
router.delete(
  "/message/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.contact.deleteMessage,
);

module.exports = router;
