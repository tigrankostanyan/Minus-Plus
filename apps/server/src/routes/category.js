const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.auth.isLoggedIn, ctrls.category.getCategories);
router.get("/:id", ctrls.auth.isLoggedIn, ctrls.category.getCategory);

router.post(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.category.createCategory,
);
router.patch(
  "/reorder",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.category.reorderCategories,
);
router.patch(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.category.updateCategory,
);
router.delete(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.category.deleteCategory,
);

module.exports = router;
