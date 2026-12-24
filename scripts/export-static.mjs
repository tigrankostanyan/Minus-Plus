#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const webClientDir = path.join(rootDir, "apps", "web", "dist", "client");
const zipPath = path.join(rootDir, "apps", "web", "dist", "public_html.zip");

const HTACCESS_CONTENT = `Options -Indexes

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "DENY"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(self), payment=()"

  <FilesMatch "^index\\.html$">
    Header set Cache-Control "no-cache, no-store, must-revalidate"
  </FilesMatch>

  <If "%{REQUEST_URI} =~ m#^/(assets|sounds)/#">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </If>
</IfModule>

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /

  # Keep backend API, media, and SEO routes untouched
  RewriteRule ^(api|images|sitemap\\.xml|robots\\.txt)(/|$) - [L]

  # Serve existing static files and directories directly
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]

  # SPA fallback
  RewriteRule ^ /index.html [L]
</IfModule>
`;

function collectStats(dir) {
  let files = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = collectStats(full);
      files += sub.files;
      bytes += sub.bytes;
    } else {
      files += 1;
      bytes += fs.statSync(full).size;
    }
  }
  return { files, bytes };
}

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

console.log("[export:static] Building static SPA (apps/web)...");
execFileSync("npm", ["--prefix", "apps/web", "run", "build:static"], {
  cwd: rootDir,
  stdio: "inherit",
});

const indexHtmlPath = path.join(webClientDir, "index.html");
if (!fs.existsSync(indexHtmlPath)) {
  console.error(`[export:static] Missing expected SPA shell: ${indexHtmlPath}`);
  process.exit(1);
}

fs.writeFileSync(path.join(webClientDir, ".htaccess"), HTACCESS_CONTENT, "utf8");

if (fs.existsSync(zipPath)) {
  fs.rmSync(zipPath, { force: true });
}
execFileSync("zip", ["-rq", zipPath, "."], {
  cwd: webClientDir,
  stdio: "inherit",
});

const publicStats = collectStats(webClientDir);
const zipBytes = fs.statSync(zipPath).size;

console.log("\n[export:static] Export complete:");
console.log(`  static client   : ${webClientDir} (${publicStats.files} files, ${formatMb(publicStats.bytes)})`);
console.log(`  upload archive  : ${zipPath} (${formatMb(zipBytes)})`);
