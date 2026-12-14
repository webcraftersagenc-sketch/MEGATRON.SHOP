// Generates the RS256 key pair Convex Auth needs and sets JWT_PRIVATE_KEY, JWKS and SITE_URL
// on the CURRENT Convex deployment (the one `npx convex dev` is linked to).
// Usage: node scripts/generate-auth-keys.mjs [siteUrl]     e.g. http://localhost:5173
//        add --prod to set them on the PRODUCTION deployment (siteUrl = your live https URL)
//        add --print to only print the values instead of setting them.
import { exportJWK, exportPKCS8, generateKeyPair } from "jose";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const convexCli = fileURLToPath(new URL("../node_modules/convex/bin/main.js", import.meta.url));

const args = process.argv.slice(2);
const printOnly = args.includes("--print");
const prod = args.includes("--prod");
const siteUrl = args.find((a) => !a.startsWith("--")) ?? "http://localhost:5173";
if (prod && !siteUrl.startsWith("https://")) {
  console.error("For --prod, pass your live https site URL, e.g. npm run setup:auth-keys -- https://megatron.shop --prod");
  process.exit(1);
}

const keys = await generateKeyPair("RS256", { extractable: true });
const privateKey = await exportPKCS8(keys.privateKey);
const publicKey = await exportJWK(keys.publicKey);
const jwks = JSON.stringify({ keys: [{ use: "sig", ...publicKey }] });
const vars = {
  JWT_PRIVATE_KEY: privateKey.trimEnd().replace(/\n/g, " "),
  JWKS: jwks,
  SITE_URL: siteUrl,
};

if (printOnly) {
  for (const [k, v] of Object.entries(vars)) console.log(`${k}="${v}"\n`);
  process.exit(0);
}
for (const [k, v] of Object.entries(vars)) {
  // call the local Convex CLI through node directly (no shell → values with quotes/spaces are safe)
  execFileSync(process.execPath, [convexCli, "env", "set", ...(prod ? ["--prod"] : []), k, "--", v], { stdio: "inherit" });
}
console.log(`\n✔ Auth environment variables set on your ${prod ? "PRODUCTION" : "development"} Convex deployment.`);
