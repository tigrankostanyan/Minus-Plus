// Read-only catalog audit: duplicate SKUs, broken product/category links, incomplete variants.
// Usage: node scripts/audit-catalog.mjs [--json]   (never writes to the database)
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const serverDir = path.resolve(process.cwd(), "apps/server");
require(path.join(serverDir, "node_modules/dotenv")).config({ path: path.join(serverDir, ".env") });
const DB = require(path.join(serverDir, "src/models"));
const { Product, Category, Subcategory, File } = DB.models;

const findings = [];
const add = (type, sku, field, detail) => findings.push({ type, sku, field, detail });

const products = await Product.findAll({ raw: true });
const categories = await Category.findAll({ raw: true });
const subs = await Subcategory.findAll({ raw: true });
const productImgRows = File
  ? await File.findAll({
      where: { table_name: "products", name_used: "product_img" },
      attributes: ["row_id"],
      raw: true,
    })
  : [];
const productImgIds = new Set(productImgRows.map((r) => Number(r.row_id)));
const catIds = new Set(categories.map((c) => c.id));
const subById = new Map(subs.map((s) => [s.id, s]));

const skuOwners = new Map();
const claim = (sku, owner) => {
  const key = String(sku || "").trim().toLowerCase();
  if (!key) return;
  skuOwners.set(key, [...(skuOwners.get(key) || []), owner]);
};

for (const p of products) {
  claim(p.sku, p.sku);
  if (!catIds.has(p.categoryId)) add("broken-category", p.sku, "categoryId", `category ${p.categoryId} missing`);
  if (p.subcategoryId) {
    const s = subById.get(p.subcategoryId);
    if (!s) add("broken-subcategory", p.sku, "subcategoryId", `subcategory ${p.subcategoryId} missing`);
    else if (s.categoryId !== p.categoryId) add("category-mismatch", p.sku, "subcategoryId", "subcategory belongs to another category");
  }
  if (!(Number(p.price) > 0)) add("unpriced", p.sku, "price", String(p.price));
  if (Number(p.stock) < 0) add("negative-stock", p.sku, "stock", String(p.stock));
  if (!p.image && !productImgIds.has(Number(p.id))) add("no-image", p.sku, "image", "safe placeholder will be shown");
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const unitsDiffer = new Set(variants.map((v) => (v.unit || p.unit)));
  for (const v of variants) {
    const where = `${p.sku}#${v.id}`;
    if (v.sku) claim(v.sku, where);
    if (!(Number(v.price) > 0) && (v.unit && v.unit !== p.unit)) add("variant-unpriced", p.sku, `variants.${v.id}.price`, `unit ${v.unit} differs from ${p.unit} but has no price`);
    if (!(Number(v.price) > 0) && unitsDiffer.size === 1 && /\d/.test(String(v.label)) && variants.length > 1 && !v.sku) {
      add("variant-missing-selling-fields", p.sku, `variants.${v.id}`, "size-like variant has no own sku/price; inherits the product price");
    }
    if (!(Number(v.stock) >= 0)) add("variant-bad-stock", p.sku, `variants.${v.id}.stock`, String(v.stock));
    if (!v.image && !(v.images || []).length && v.slideIndex === undefined) add("variant-no-image", p.sku, `variants.${v.id}.image`, "falls back to product image");
  }
}
for (const [sku, owners] of skuOwners) if (owners.length > 1) add("duplicate-sku", sku, "sku", owners.join(", "));

if (process.argv.includes("--json")) console.log(JSON.stringify(findings, null, 2));
else {
  const by = findings.reduce((m, f) => ((m[f.type] = (m[f.type] || 0) + 1), m), {});
  console.log(`Products: ${products.length}, findings: ${findings.length}`, by);
  for (const f of findings) console.log(`- [${f.type}] ${f.sku} ${f.field}: ${f.detail}`);
}
process.exit(0);
