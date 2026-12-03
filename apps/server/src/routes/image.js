const { Router } = require("express");
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");
const router = Router();
router
  .route("/:id")
  .delete(
    security.csrfProtection,
    authenticate,
    requireRole("admin"),
    ctrls.image.deleteImage,
  );
module.exports = router;
