const router = require("express").Router();
const ctrls = require("../controllers");
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");

router.get("/", ctrls.auth.isLoggedIn, ctrls.product.getProducts);
router.get("/home", ctrls.product.getHomeProducts);
router.get("/sitemap", ctrls.product.getSitemapProducts);
router.get("/by-ids", ctrls.product.getProductsByIds);
router.get("/:id", ctrls.product.getProduct);

router.post(
  "/",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.product.createProduct,
);
router.post(
  "/bulk-delete",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.product.bulkDeleteProducts,
);
router.patch(
  "/reorder",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.product.reorderProducts,
);
router.patch(
  "/:id/stock",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.product.updateProductStock,
);
router.patch(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.product.updateProduct,
);
router.delete(
  "/:id",
  security.csrfProtection,
  authenticate,
  requireRole("admin"),
  ctrls.product.deleteProduct,
);

module.exports = router;
