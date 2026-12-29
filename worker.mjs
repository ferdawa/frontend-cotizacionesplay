import seo from "./src/seo.js";

const endpoint = "https://backend-cotizacionesplay-fklg.onrender.com/api/games";

export function sitemap(games) {
  if (!Array.isArray(games) || !games.length) throw Error("Catálogo vacío");
  const urls = new Set(["/","/catalogo","/tiendas",...Object.keys(seo.shops).map(id=>"/tienda/"+id)].map(route=>seo.origin+route));
  for (const game of games) {
    if (!game.name || !game.platform) throw Error("Ficha incompleta");
    urls.add(seo.origin + seo.gamePath(game));
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...urls].map(url=>"<url><loc>"+url+"</loc></url>").join("\n")+"\n</urlset>\n";
}

export default {
  async fetch(request, env, ctx) {
    if(new URL(request.url).pathname==="/api/account"){
      const origin=new URL(request.url).origin;
      const h=request.headers;
      if(request.method!=="POST" || h.get("Origin")!==origin || h.get("X-CP-Account")!=="1" ||
         !h.get("Content-Type")?.startsWith("application/json"))return new Response(null,{status:403});
      // Forward only our session and nonce. Never cache credentials or private responses.
      const cookie=(h.get("Cookie")||"").split(/;\s*/).filter(v=>/^__Host-cp(-google)?=[\w-]{43}$/.test(v)).join("; ");
      const unavailable=()=>Response.json({error:"Servicio de cuentas no disponible."},
        {status:502,headers:{"Cache-Control":"private, no-store"}});
      try{
        const upstream=await fetch(new URL("/api/account",endpoint).href,{
          method:"POST",redirect:"manual",headers:{"Content-Type":"application/json","X-CP-Account":"1",
            "Origin":origin,...(cookie && {"Cookie":cookie}),"Cache-Control":"no-store"},body:request.body
        });
        if(upstream.status>=300 && upstream.status<400)return unavailable();
        return upstream;
      }catch{return unavailable();}
    }
    if (new URL(request.url).pathname !== "/sitemap.xml" || !["GET","HEAD"].includes(request.method))
      return env.ASSETS.fetch(request);
    const cache = caches.default;
    const key = new Request(seo.origin+"/sitemap.xml?v=physical200");
    let response = await cache.match(key);
    if (!response) {
      try {
        const api = await fetch(endpoint,{signal:AbortSignal.timeout(8000)});
        if (!api.ok) throw Error("API no disponible");
        const xml = sitemap((await api.json()).data);
        response = new Response(xml,{headers:{
          "Content-Type":"application/xml; charset=utf-8",
          "Cache-Control":"public, max-age=900",
          "X-Catalog-Source":"live"
        }});
        ctx.waitUntil(cache.put(key,response.clone()));
      } catch {
        return env.ASSETS.fetch(request);
      }
    }
    return request.method==="HEAD" ? new Response(null,{headers:response.headers}) : response;
  }
};
