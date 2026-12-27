import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({
  entryPoints: ["ui.tsx"],
  bundle: true,
  outdir: "dist",
  minify: true,
});
copyFileSync("index.html", "dist/index.html");
