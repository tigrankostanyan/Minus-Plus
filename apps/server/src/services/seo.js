const SEO_DEFAULT = {
  title: "Plus-Minus — Առցանց Սուպերմարկետ Արթիկում",
  description:
    "Ամենօրյա թարմ մթերքներ, կաթնամթերք, միրգ, բանջարեղեն և հայկական բարիքներ արագ առաքմամբ Արթիկում և հարակից համայնքներում։",
  og_image: "/logo.png",
};
function cleanURL(req) {
  return `${req.protocol}://${req.get("host")}${req.path}`;
}
function buildSEO(req, overrides = {}) {
  const seo = {
    title: overrides.title ?? SEO_DEFAULT.title,
    description: overrides.description ?? SEO_DEFAULT.description,
    canonical: cleanURL(req),
    og_image: `${req.protocol}://${req.get("host")}${overrides.og_image ?? SEO_DEFAULT.og_image}`,
  };
  return seo;
}
module.exports = { buildSEO, SEO_DEFAULT };
