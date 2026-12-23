const fs = require("node:fs");
const { createHash } = require("node:crypto");
const manifest = require("./build/asset-manifest.json");
const worker = fs.readFileSync("src/offline-worker.js", "utf8");
const version = createHash("sha256").update(worker).update(JSON.stringify(manifest))
  .update(fs.readFileSync("build/index.html")).digest("hex").slice(0, 16);
const assets = ["/index.html", "/manifest.json", "/play-192.png", "/play-512.png",
  ...manifest.entrypoints.map(file => "/" + file)];
fs.writeFileSync("build/sw.js",
  "const version = " + JSON.stringify(version) + ";\nconst assets = " +
  JSON.stringify(assets) + ";\n" + worker);
