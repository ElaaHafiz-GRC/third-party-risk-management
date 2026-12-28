import { build } from "esbuild";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
await build({
  entryPoints: ["ui.tsx"],
  bundle: true,
  outdir: "dist",
  minify: true,
  legalComments: "inline",
});
copyFileSync("index.html", "dist/index.html");
execFileSync(process.env.PYTHON || "python", ["snapshot.py"], {
  stdio: "inherit",
});
const read = (f) => readFileSync(f, "utf8");
// A closed, permanently mounted guide must never lock document scrolling.
const style = read("dist/ui.css");
if (
  /:has\(\s*dialog\s*\)/i.test(style) ||
  !style.includes("body:has(dialog[open])")
) {
  throw new Error("Unsafe modal scroll lock in production CSS");
}
const seed = read("dist/snapshot.json").replaceAll("<", "\\u003c");
const app = read("dist/ui.js").replace(/<\/script/gi, "<\\/script");
mkdirSync("docs", { recursive: true });
writeFileSync(
  "docs/index.html",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Northstar case study</title><style>${style}</style></head><body><div id="root"></div><script type="application/json" id="snapshot">${seed}</script><script>${app}</script></body></html>`,
);
