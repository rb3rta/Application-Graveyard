// Makes the version for sharing: `node scripts/release.mjs`. Leaves release/<version>/ with a zip that
// runs without installing, the source that goes with it (GPL) and their checksums.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const text = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const fail = (why) => {
  console.error(why);
  process.exit(1);
};

const { version, dependencies } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
if (!readFileSync(join(root, "src-tauri/Cargo.toml"), "utf8").includes(`\nversion = "${version}"`)) fail("package.json and Cargo.toml have different versions");
if (text("git", ["status", "--porcelain"]).trim()) fail("Commit first: the source has to match the program");
const out = join(root, "release", version);
if (existsSync(out)) fail(`${out} is already there: raise the version`);

// A target folder of its own: it can build while WAM runs, and paths in the program don't name this PC's user.
const target = join(root, "src-tauri/target/share");
execFileSync(process.execPath, [join(root, "node_modules/@tauri-apps/cli/tauri.js"), "build", "--no-bundle"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, CARGO_TARGET_DIR: target, CARGO_ENCODED_RUSTFLAGS: `--remap-path-prefix=${homedir()}=~` },
});
const program = join(target, "release/wam.exe");
const inside = readFileSync(program).toString("latin1").toLowerCase();
const home = homedir().toLowerCase();
if ([home, home.replaceAll("\\", "/"), home.replaceAll("\\", "\\\\")].some((h) => inside.includes(h))) fail("wam.exe names this PC's user folder");

/** The licences of everything built in, which their authors ask to be passed on. */
function thirdParty() {
  const meta = JSON.parse(text("cargo", ["metadata", "--format-version", "1", "--locked", "--filter-platform", "x86_64-pc-windows-msvc"], join(root, "src-tauri")));
  const used = new Set(meta.resolve.nodes.map((n) => n.id));
  const parts = [
    ...meta.packages.filter((p) => used.has(p.id) && p.name !== "wam").map((p) => ({ name: `${p.name} ${p.version}`, license: p.license ?? "see below", link: p.repository, dir: dirname(p.manifest_path) })),
    ...Object.keys(dependencies).map((name) => {
      const dir = join(root, "node_modules", name);
      const p = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      return { name: `${name} ${p.version}`, license: p.license, link: p.repository?.url, dir };
    }),
  ];
  return parts
    .map(({ name, license, link, dir }) => {
      const files = readdirSync(dir).filter((f) => /^(licen[sc]e|copying|copyright|notice|unlicense)/i.test(f) && statSync(join(dir, f)).isFile());
      return [`${"=".repeat(80)}\n${name} (${license})${link ? `\n${link}` : ""}`, ...files.map((f) => readFileSync(join(dir, f), "utf8").trim())].join("\n\n");
    })
    .join("\n\n");
}

const name = `WAM-${version}`;
const folder = join(target, name);
mkdirSync(folder, { recursive: true });
mkdirSync(out, { recursive: true });
copyFileSync(program, join(folder, "wam.exe"));
copyFileSync(join(root, "LICENSE"), join(folder, "LICENSE.txt"));
copyFileSync(join(root, "scripts/README-users.txt"), join(folder, "README.txt"));
writeFileSync(join(folder, "THIRD-PARTY.txt"), thirdParty());
execFileSync(join(process.env.SystemRoot, "System32/tar.exe"), ["-a", "-c", "-f", join(out, `${name}-portable.zip`), name], { cwd: target });
text("git", ["archive", "--format=zip", `--prefix=${name}-source/`, "-o", join(out, `${name}-source.zip`), "HEAD"]);

const files = readdirSync(out);
writeFileSync(join(out, "SHA256SUMS.txt"), files.map((f) => `${createHash("sha256").update(readFileSync(join(out, f))).digest("hex")}  ${f}\n`).join(""));
console.log(`\n${out}`);
for (const f of files) console.log(`  ${f}  ${(statSync(join(out, f)).size / 1024 ** 2).toFixed(1)} MB`);
