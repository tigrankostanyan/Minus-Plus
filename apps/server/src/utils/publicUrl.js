// Origin always comes from config, never the request Host header, to prevent link poisoning.
function publicUrl(pathname) {
  const origin = process.env.FRONTEND_URL || process.env.CLIENT_URL;
  if (!origin) {
    throw new Error(
      "FRONTEND_URL (or CLIENT_URL) must be configured to build absolute links",
    );
  }
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${origin.replace(/\/+$/, "")}${path}`;
}

module.exports = { publicUrl };
