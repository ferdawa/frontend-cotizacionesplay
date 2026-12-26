const fs = require("node:fs");
const {gamePath,metadata} = require("./src/seo");
const games = require("./catalog-seo.json");
const template = fs.readFileSync("build/index.html","utf8")
  .replace(/<title>.*?<\/title>/,"").replace(/<meta name="description"[^>]*>/,"");
const escape = s=>s.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const urls = new Set();

function writePage(route, game) {
  const {title,url,tags} = metadata(game,route);
  if (urls.has(url)) throw Error("Ruta duplicada "+url);
  if (tags.robots.startsWith("index,")) urls.add(url);
  const head = ['<title>'+escape(title)+'</title>', '<link rel="canonical" href="'+escape(url)+'">'];
  for (const [key,value] of Object.entries(tags)) {
    const attr = key.startsWith("og:") ? "property" : "name";
    head.push('<meta '+attr+'="'+key+'" content="'+escape(value)+'">');
  }
  const file = route === "/" ? "build/index.html" : "build"+route+".html";
  fs.writeFileSync(file, template.replace("</head>",()=>head.join("")+"</head>"));
}
fs.mkdirSync("build/juego",{recursive:true});
writePage("/");
writePage("/admin");
writePage("/favoritos");
for (const g of games) writePage(gamePath(g),g);
fs.writeFileSync("build/sitemap.xml",'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  [...urls].map(url=>"<url><loc>"+escape(url)+"</loc></url>").join("\n")+"\n</urlset>\n");
