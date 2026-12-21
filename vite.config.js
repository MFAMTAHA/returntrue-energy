import { createHash } from "node:crypto";
import { defineConfig, parseAst } from "vite";
import react from "@vitejs/plugin-react";

const PART_LIMIT = 85000;

function splitBundle() {
  return {
    name: "split-bundle",
    enforce: "post",
    generateBundle(options, bundle) {
      const entry = Object.values(bundle).find((f) => f.type === "chunk" && f.isEntry);
      if (!entry) return;
      const code = entry.code;
      const ast = parseAst(code);
      for (const stmt of ast.body) {
        if (stmt.type.startsWith("Import") || stmt.type.startsWith("Export")) {
          throw new Error("split-bundle: entry chunk must have no imports or exports");
        }
      }
      const prefix = "\"use strict\";\n";
      const parts = [];
      let partStart = 0;
      let prevEnd = 0;
      for (const stmt of ast.body) {
        const size = Buffer.byteLength(prefix) + Buffer.byteLength(code.slice(partStart, stmt.end));
        if (size > PART_LIMIT && prevEnd > partStart) {
          parts.push(prefix + code.slice(partStart, prevEnd));
          partStart = prevEnd;
        }
        prevEnd = stmt.end;
      }
      if (partStart < code.length) parts.push(prefix + code.slice(partStart));
      const names = parts.map((part, i) => {
        if (Buffer.byteLength(part) > 90000) {
          throw new Error("split-bundle: part " + (i + 1) + " exceeds 90000 bytes");
        }
        const hash = createHash("sha1").update(part).digest("hex").slice(0, 8);
        const fileName = "assets/app-" + (i + 1) + "-" + hash + ".js";
        this.emitFile({ type: "asset", fileName, source: part });
        return fileName;
      });
      delete bundle[entry.fileName];
      const html = bundle["index.html"];
      if (html && html.type === "asset") {
        const tags = names.map((n) => "<script defer src=\"/" + n + "\"></script>").join("\n");
        html.source = String(html.source)
          .replace(/<link rel="modulepreload"[^>]*>\n?/g, "")
          .replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, tags);
        if (!html.source.includes(tags)) throw new Error("split-bundle: entry script tag not replaced");
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), splitBundle()],
  build: { chunkSizeWarningLimit: 1000 },
});
