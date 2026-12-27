const fs = require("node:fs");
const sharp = require("sharp");

async function optimize() {
  const dir = "build/static/imagenes";
  for (const file of fs.readdirSync(dir)) {
    if (!/\.(png|webp|jpe?g)$/i.test(file)) continue;
    const source = dir + "/" + file;
    for (const width of [256,512]) {
      await sharp(source).rotate().resize({width,withoutEnlargement:true})
        .webp({quality:82}).toFile(source+"."+width+".webp");
    }
  }
}
optimize().catch(error=>{ console.error(error); process.exitCode=1; });
