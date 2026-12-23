/**
 * Copies the API layer, the types and the learner i18n namespaces from cinx-web, which
 * stays the source. Files listed in LOCAL are written for React Native and never copied.
 * Run with --check to report drift without writing.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from "node:fs";
import { resolve, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = resolve(root, process.env.CINX_WEB_DIR ?? "../cinx-web", "src/shared");
const out = resolve(root, "src/shared");
const check = process.argv.includes("--check");
// Keep a CozX-only rollout independent from unrelated web changes.
const assistantOnly = process.argv.includes("--assistant");
const assistantFiles = new Set(["api/assistant-stream.ts", "api/sse.ts", "types/assistant.ts", "api/errors.ts", "api/endpoints/assistant-api.ts",
  "i18n/en/assistant.json", "i18n/vi/assistant.json"]);

const HEADER = "// Copied from cinx-web by scripts/sync-shared.mjs. Edit it there, then run `pnpm sync:shared`.\n";

// browser-shaped in cinx-web: the app has its own
const LOCAL = new Set(["api/idempotency.ts", "config/env.ts"]);
// Studio and coding labs stay on the web; types/custom.ts leans on the web's mock catalog
const SKIP = [
  /^api\/endpoints\/(editor|instructor|instructor-courses|lab)-api\.ts$/,
  /^types\/(lab|lab-environment|lab-project|custom)\.ts$/,
  /^i18n\/(vi|en)\/(studio|instructors)\.json$/,
];

// re-exports of a skipped file are cut from the barrel that names them
const DROP_LINE = /^export \* from "\.\/(custom|lab|lab-environment|lab-project)";\n/gm;

function walk(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    // forward slashes, so the filters and the manifest match on Windows too
    return entry.isDirectory() ? walk(full, base) : [relative(base, full).replaceAll("\\", "/")];
  });
}

const sources = [
  ...walk(join(web, "api")).map((f) => `api/${f}`),
  "lib/upload-policy.ts",
  ...walk(join(web, "types")).map((f) => `types/${f}`),
  ...walk(join(web, "i18n/vi")).map((f) => `i18n/vi/${f}`),
  ...walk(join(web, "i18n/en")).map((f) => `i18n/en/${f}`),
].filter((f) => !LOCAL.has(f) && !SKIP.some((re) => re.test(f)) && !/\.test\.tsx?$/.test(f));

const manifestPath = join(out, ".synced.json");
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : [];
const drift = [];

for (const file of sources) {
  if (assistantOnly && !assistantFiles.has(file)) continue;
  const body = readFileSync(join(web, file), "utf8").replaceAll("\r\n", "\n");
  const wanted = file.endsWith(".json") ? body : HEADER + body.replace(DROP_LINE, "");
  const target = join(out, file);
  const current = existsSync(target) ? readFileSync(target, "utf8") : undefined;
  if (current?.replaceAll("\r\n", "\n") === wanted) continue;
  drift.push(file);
  if (!check) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, wanted);
  }
}

// a file dropped from cinx-web leaves no orphan here
for (const file of previous.filter((f) => !assistantOnly && !sources.includes(f))) {
  drift.push(`${file} (removed in cinx-web)`);
  if (!check) rmSync(join(out, file), { force: true });
}

if (check) {
  if (drift.length) {
    console.error(`out of date (${drift.length}):\n  ${drift.join("\n  ")}\nrun \`pnpm sync:shared\``);
    process.exit(1);
  }
  console.log(`${assistantOnly ? assistantFiles.size : sources.length} shared files match cinx-web`);
} else {
  if (!assistantOnly) writeFileSync(manifestPath, JSON.stringify(sources, null, 2) + "\n");
  console.log(`synced ${assistantOnly ? assistantFiles.size : sources.length} files, ${drift.length} changed`);
}
