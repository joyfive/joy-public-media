import { execFileSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { buildCatalog } from "../lib/catalog.mjs";

const git = (...args) =>
  execFileSync("git", ["-C", process.argv[2] || "../joy-creator", ...args], {
    encoding: "utf8",
  }).trim();
const ref = git("rev-parse", "--verify", process.argv[3] || "origin/main");
const files = new Set(
  git("ls-tree", "-r", "--name-only", ref, "channels", "publications").split(
    "\n",
  ),
);
const read = (file) => (files.has(file) ? git("show", ref + ":" + file) : "");
const rows = buildCatalog(
  JSON.parse(readFileSync(".generated/media.json")),
  files,
  read,
);
const data = gzipSync(JSON.stringify({ ref, rows })).toString("base64");
if (data.length > 58000) throw Error("Snapshot too large for environment");
const old = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const key =
  old.match(/^MEDIA_ADMIN_KEY=(.+)$/m)?.[1] ||
  randomBytes(32).toString("base64url");
const rest = old
  .split("\n")
  .filter((l) => l && !/^MEDIA_(ADMIN_KEY|CATALOG)=/.test(l));
writeFileSync(
  ".env.local",
  [...rest, "MEDIA_ADMIN_KEY=" + key, "MEDIA_CATALOG=" + data, ""].join("\n"),
  { mode: 0o600 },
);
console.log(
  ref,
  data.length,
  "bytes",
  Object.values(rows).reduce((counts, r) => {
    counts[r.state] = (counts[r.state] || 0) + 1;
    return counts;
  }, {}),
);
