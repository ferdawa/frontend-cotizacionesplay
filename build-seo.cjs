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
  const verification = process.env.GOOGLE_SITE_VERIFICATION || "s1aBjMXZiMdF6TH8hpeouxqjujB_9oKO4U6dKQBQ1yc";
  const beacon = process.env.CF_WEB_ANALYTICS_TOKEN ?? "749f0bd42ecd4ee5b6260a972920ec2e";
  if (verification && !/^[a-zA-Z0-9_-]+$/.test(verification)) throw Error("Verificación de Google inválida");
  if (beacon && !/^[a-f0-9]{32}$/i.test(beacon)) throw Error("Token público de Web Analytics inválido");
  if (verification && route==="/") head.push('<meta name="google-site-verification" content="'+verification+'">');
  if (beacon && tags.robots.startsWith("index,")) {
    head.push(`<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${beacon}"}'></script>`);
  }
  const file = route === "/" ? "build/index.html" : "build"+route+".html";
  fs.writeFileSync(file, template.replace("</head>",()=>head.join("")+"</head>"));
}
fs.mkdirSync("build/juego",{recursive:true});
writePage("/");
writePage("/catalogo");
writePage("/tiendas");
fs.mkdirSync("build/tienda",{recursive:true});
for(const id of Object.keys(require("./src/shops.json"))) writePage("/tienda/"+id);
writePage("/admin");
writePage("/favoritos");
for (const g of games) writePage(gamePath(g),g);
fs.writeFileSync("build/sitemap.xml",'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  [...urls].map(url=>"<url><loc>"+escape(url)+"</loc></url>").join("\n")+"\n</urlset>\n");
