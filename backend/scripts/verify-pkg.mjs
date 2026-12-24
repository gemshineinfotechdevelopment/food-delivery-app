/**
 * Validates backend/package.json before installs/deploys so npm script names
 * (such as "test:e2e") or invalid package identifiers never sneak into
 * dependencies / devDependencies and break Vercel builds.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgPath = path.resolve(__dirname, "..", "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

const sections = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

// Valid npm package name pattern (scoped or unscoped, lowercase, URL-safe, no colons/spaces)
const VALID_NPM_NAME =
  /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;

const errors = [];

for (const section of sections) {
  const deps = pkg[section];
  if (!deps || typeof deps !== "object") continue;

  for (const [name, version] of Object.entries(deps)) {
    if (!VALID_NPM_NAME.test(name)) {
      errors.push(
        `Invalid package name "${name}" in ${section} (did an npm script get pasted into ${section}?).`,
      );
    }
    if (typeof version !== "string" || version.trim().length === 0) {
      errors.push(`Invalid version "${String(version)}" for "${name}" in ${section}.`);
    }
  }
}

if (errors.length > 0) {
  console.error("package.json validation failed:");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("package.json dependencies verified.");
