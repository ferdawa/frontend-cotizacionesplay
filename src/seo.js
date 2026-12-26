const origin = "https://frontend-cotizacionesplay.mrlokendero.workers.dev";

function gamePath(game) {
  const slug = (game.name + "-" + game.platform).normalize("NFD")
    .replace(/[\u0300-\u036f']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return "/juego/" + slug;
}

function metadata(game, route) {
  const url = origin + (game ? gamePath(game) : route);
  const title = game ? game.name + " · " + game.platform + " | Cotizaciones Play" : "Cotizaciones Play";
  const description = "Compara precios de " + (game ? game.name + " para " + game.platform : "juegos de PS4 y PS5") +
    " en Chile. Revisa tiendas, formatos físicos y digitales, historial de precios y alertas.";
  let image = origin + "/play-512.png";
  try {
    const cover = new URL(game?.image || image, origin);
    if (cover.protocol === "https:") image = cover.href;
  } catch { /* Mantener el icono si la portada no es válida. */ }
  return {title,url,tags:{description,robots:game || route === "/" ? "index,follow" : "noindex,follow",
    "og:title":title,"og:url":url,"og:description":description,"og:image":image,
    "og:type":"website","og:locale":"es_CL","twitter:card":"summary_large_image"}};
}

function updateHead(game,route) {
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
module.exports = {gamePath,metadata,updateHead};
