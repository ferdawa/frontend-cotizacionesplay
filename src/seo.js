const shops = require("./shops.json");
function physical(o) {
  return o && o.store!=="psstore" && !o.fx && !o.originalUSD && o.format!=="digital" &&
    !/\b(digital(?:es)?|descargable|cuenta|primaria|secundaria|c[oó]digo|download|voucher|key[- ]?card|game.key|tarjeta.llave|solo descarga|descarga obligatoria|dlc|gift card|licencia|steam key)\b/i.test(o.name||"");
}
const origin = "https://frontend-cotizacionesplay.mrlokendero.workers.dev";

function gamePath(game) {
  const slug = (game.name + "-" + game.platform).normalize("NFD")
    .replace(/[\u0300-\u036f']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return "/juego/" + slug;
}

function metadata(game, route="/") {
  const url = origin + (game ? gamePath(game) : route);
  const store = route.startsWith("/tienda/") ? shops[route.slice(8)] : null;
  const heading=store || ({"/catalogo":"Videojuegos","/tiendas":"Tiendas"})[route];
  const title = heading ? heading+" | Cotizaciones Play" : game ? game.name + " · " + game.platform + " | Cotizaciones Play" : "Cotizaciones Play";
  const description = "Compara precios de " + (game ? game.name + " para " + game.platform : "juegos físicos de PlayStation, Nintendo Switch y Xbox"+(store?" en "+store:"")) +
    " en Chile. Revisa tiendas, ediciones físicas, historial de precios y alertas.";
  let image = origin + "/play-512.png";
  try {
    const cover = new URL(game?.image || image, origin);
    if (cover.protocol === "https:") image = cover.href;
  } catch { /* Mantener el icono si la portada no es válida. */ }
  return {title,url,tags:{description,robots:game || heading || route === "/" ? "index,follow" : "noindex,follow",
    "og:title":title,"og:url":url,"og:description":description,"og:image":image,
    "og:type":"website","og:locale":"es_CL","twitter:card":"summary_large_image"}};
}

function product(game) {
  const {url,description,tags} = metadata(game);
  const prices = (game.prices || []).filter(physical).flatMap(row=>row.results || [row])
    .filter(o=>physical(o) && Number.isSafeInteger(o.price) && o.price>0 && !o.fx && !o.originalUSD &&
      (!o.currency || o.currency==="CLP") && /^https?:\/\//i.test(o.url || ""))
    .map(o=>o.price);
  const result = {
    "@context":"https://schema.org", "@type":"Product",
    name:game.name+" ("+game.platform+")",url,description,image:tags["og:image"]
  };
  if (prices.length) result.offers = {"@type":"AggregateOffer",priceCurrency:"CLP",
      lowPrice:Math.min(...prices),highPrice:Math.max(...prices),offerCount:prices.length,url};
  return result;
}

function updateHead(game,route,offline=false) {
  const previous = document.getElementById("game-schema");
  if (previous) previous.remove();
  if (game && !offline) {
    const schema = document.createElement("script");
    schema.id = "game-schema";
    schema.type = "application/ld+json";
    schema.textContent = JSON.stringify(product(game));
    document.head.appendChild(schema);
  }
  const {title,url,tags} = metadata(game,route);
  document.title = title;
  const canonical = document.querySelector('link[rel="canonical"]') || document.createElement("link");
  canonical.rel = "canonical";
  canonical.href = url;
  document.head.appendChild(canonical);
  for (const [key,value] of Object.entries(tags)) {
    const attr = key.startsWith("og:") ? "property" : "name";
    const tag = document.querySelector("meta["+attr+'="'+key+'"]') || document.createElement("meta");
    tag.setAttribute(attr,key);
    tag.content = value;
    document.head.appendChild(tag);
  }
}
module.exports = {physical,shops,origin,product,gamePath,metadata,updateHead};
