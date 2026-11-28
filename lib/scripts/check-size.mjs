/**
 * Fails if the package, without its lazily loaded data, grows past the
 * size budget. The measure: the npm tarball with `dist/map-assets/` (the
 * detailed borders, water and per-country files that load only on demand)
 * left out, packed with `tar -czf` (gzip level 6). That is what every app
 * downloads before it zooms in.
 *
 * Run after `yarn build`: node scripts/check-size.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The budget, in bytes: the 2.4.0 package (144.3 kB) plus 50 kB, as amended
 * on 2026-11-03 and recorded in the constitution (Quality Gates).
 */
const limit = 194_300;

const libRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const work = mkdtempSync(path.join(tmpdir(), "worldmap-size-"));
try {
  const [{ filename }] = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", work], {
      cwd: libRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
  );
  execFileSync("tar", ["-xzf", path.join(work, filename), "-C", work]);
  rmSync(path.join(work, "package/dist/map-assets"), {
    recursive: true,
    force: true,
  });
  const measured = path.join(work, "measured.tgz");
  execFileSync("tar", ["-czf", measured, "-C", work, "package"]);
  const size = statSync(measured).size;
  const message = `Package without lazy data: ${size} bytes (limit ${limit}).`;
  if (size > limit) {
    console.error(`${message} Too large.`);
    process.exit(1);
  }
  console.log(message);
} finally {
  rmSync(work, { recursive: true, force: true });
}
