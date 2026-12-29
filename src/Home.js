import React,{useState} from "react";
import {ArrowRight,Gamepad2,Store,TrendingDown,CalendarDays} from "lucide-react";
import {gamePath} from "./seo";
import shops from "./shops.json";
import {evaluatePrice,Verification,freshness} from "./Intelligence";
import {launch} from "./Market";
import {isNew} from "./PriceWatch";

export const platforms=["PS5","PS4","Nintendo Switch","Nintendo Switch 2","Xbox Series X","Xbox One"];
const manual=new Set(["ripley","pcfactory","spdigital"]);
export function Home({route,games,saved,normalize,formatPrice,navigate,go,now,offline,GameCover}){
  const [section,setSection]=useState("Últimos precios");
  const [consoleName,setConsole]=useState("");
  const [expanded,setExpanded]=useState(false);
  const store=route.split("/")[2];
  const entries=games.map(game=>{
    const offers=normalize(game.prices);
    const best=offers.find(isNew);
    const drop=best && game.priceTrend?.previous>best.price ? game.priceTrend.previous-best.price:0;
    return {game,offers,best,drop,deal:evaluatePrice(game,best,now,offline),launch:launch(game,offers)};
  });
  const stores=Object.entries(shops).map(([id,name])=>({id,name,
    count:entries.filter(e=>e.offers.some(o=>o.store===id)).length})).sort((a,b)=>b.count-a.count);
  const directory=<div className="home-shops">{stores.map(s=><a key={s.id} href={"/tienda/"+s.id} onClick={navigate}>
    <Store size={18}/><b>{s.name}</b><small>{s.count} juegos · {manual.has(s.id)?"Enlaces manuales":"Búsqueda y enlaces"}</small>
  </a>)}</div>;
  const card=({game,best,deal,launch:release},rank=false,caption="")=><article key={game.id}>
    <a href={gamePath(game)} onClick={navigate}>
      <GameCover game={game} className="cp-cover"/>
      <div className="cp-info">
        <div className="cp-platform">{game.platform}</div>
        <h2>{game.name}</h2>
        {caption && <em>{caption}</em>}
        {rank && <em>{Math.round(deal.rate*100)}% bajo el promedio</em>}
        {release && <p>{release}</p>}
        <strong>{best?formatPrice(best.price):"Ver ficha"}</strong>
        {best && <><p>{shops[best.store]||best.seller} · {best.conditionLabel||(isNew(best)?"Nuevo":"Usado u otro")}</p>
          <Verification offer={best} now={now} offline={offline}/></>}
      </div>
    </a>
  </article>;
  if(route==="/tiendas")return <main><h1>Tiendas</h1>{directory}</main>;
  if(store){
    const list=entries.map(e=>({...e,best:e.offers.find(o=>o.store===store)})).filter(e=>e.best).sort((a,b)=>a.best.price-b.best.price);
    return <main>
      <a className="home-link" href="/tiendas" onClick={navigate}>← Todas las tiendas</a>
      <h1>{shops[store]||"Tienda no encontrada"}</h1>
      <p className="cp-note">{manual.has(store)?"Seguimiento por enlaces manuales":"Búsqueda automática y enlaces de producto"} · {list.length} juegos con precio · Menor precio primero</p>
      {!list.length && <p>Aún no hay ofertas físicas registradas en esta tienda.</p>}
      <div className="cp-grid">{list.map(e=>card(e))}</div>
    </main>;
  }
  const deals=entries.filter(e=>e.deal.ranked).sort((a,b)=>b.deal.rate-a.deal.rate||b.deal.saving-a.deal.saving);
  const recent=entries.slice().sort((a,b)=>(b.game.firstSeen||0)-(a.game.firstSeen||0));
  const upcoming=entries.filter(e=>e.launch).sort((a,b)=>(a.game.releaseDate||"9999").localeCompare(b.game.releaseDate||"9999"));
  const releases=[...upcoming,...entries.filter(e=>!e.launch && e.game.releaseDate).sort((a,b)=>b.game.releaseDate.localeCompare(a.game.releaseDate))];
  const priced=entries.filter(e=>e.best);
  const fresh=priced.filter(e=>freshness(e.best,now,offline).recent);
  const favorites=entries.filter(e=>saved?.favorites.includes(e.game.id));
  const score=e=>favorites.reduce((total,f)=>total+(f.game.platform===e.game.platform?1:0)+
    (e.game.genre && f.game.genre===e.game.genre?3:0)+(e.game.developer && f.game.developer===e.game.developer?2:0),0);
  const recommendations=priced.filter(e=>!favorites.includes(e) && score(e)>0).sort((a,b)=>score(b)-score(a)||a.best.price-b.best.price);
  const sections={
    "Últimos precios":priced.filter(e=>e.best.verifiedAt).sort((a,b)=>b.best.verifiedAt-a.best.verifiedAt),
    "Mayores bajas":fresh.filter(e=>e.drop).sort((a,b)=>b.drop-a.drop),
    "Mínimos históricos":fresh.filter(e=>e.best.price<=e.game.priceTrend?.historicalLow).sort((a,b)=>b.drop-a.drop),
    "Más vistos":entries.filter(e=>e.game.views>0).sort((a,b)=>b.game.views-a.game.views)
  };
  const captions={"Últimos precios":"Últimas verificaciones del mejor precio nuevo de cada juego.",
    "Mayores bajas":"Ahorro frente al precio nuevo anterior, con verificación en las últimas 24 horas.",
    "Mínimos históricos":"Precios nuevos que igualan o mejoran el mínimo registrado en Cotizaciones Play.",
    "Más vistos":"Consultas de fichas desde el último reinicio del servidor. Se excluyen las fichas sin actividad reciente."};
  const selection=consoleName||platforms.find(p=>priced.some(e=>e.game.platform===p));
  const byConsole=priced.filter(e=>e.game.platform===selection).sort((a,b)=>b.offers.length-a.offers.length||a.best.price-b.best.price);
  return <main className="home">
    <div className="home-heading"><h1>Juegos físicos en Chile</h1><button className="cp-blue" onClick={()=>go("")}>Ver {games.length} juegos <ArrowRight size={16}/></button></div>
    <div className="home-platforms">{platforms.map(p=>{
      const count=games.filter(g=>g.platform===p).length;
      return count>0 && <button key={p} onClick={()=>go(p)}><Gamepad2 size={22}/><b>{p}</b><small>{count}</small></button>;
    })}</div>
    <div className="home-split">
      <section><div className="home-heading"><h2><TrendingDown/>{deals.length?"Ofertas del día":"Juegos con precio"}</h2><button onClick={()=>go(deals.length?"today":"")}>Ver todos →</button></div>
        <div className="cp-grid">{(deals.length?deals:entries.filter(e=>e.best)).slice(0,4).map(e=>card(e,!!deals.length))}</div>
      </section>
      <section><div className="home-heading"><h2><CalendarDays/>Estrenos y preventas</h2></div>
        {!releases.length && <p>Sin fechas próximas confirmadas.</p>}
        {releases.slice(0,expanded?releases.length:5).map(e=><a className="home-release" key={e.game.id} href={gamePath(e.game)} onClick={navigate}>
          <GameCover game={e.game} className="cp-cover"/><span><b>{e.game.name}</b><small>{e.game.platform} · {e.launch||e.game.releaseDate?.split("-").reverse().join("/")}</small></span>
        </a>)}{releases.length>5 && <button className="home-link mr-4" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{expanded?"Ver menos":"Ver calendario"}</button>}
        {upcoming.length>0 && <button className="home-link" onClick={()=>go("pre")}>Ver próximos lanzamientos →</button>}
      </section>
    </div>
    <section>
      <div className="home-heading"><h2>Precios y tendencias</h2></div>
      <div className="home-tabs">{Object.keys(sections).map(s=><button key={s} aria-pressed={section===s} onClick={()=>setSection(s)}>{s}</button>)}</div>
      <p className="cp-note my-3" aria-live="polite">{captions[section]} {!sections[section].length && "Aún no hay datos para esta selección."}</p>
      <div className="cp-grid">{sections[section].slice(0,4).map(e=>card(e,false,section==="Mayores bajas"?"Bajó "+formatPrice(e.drop):section==="Mínimos históricos"?"En su mínimo":""))}</div>
    </section>
    {recommendations.length>0 && <section>
      <div className="home-heading"><h2>Según tus favoritos</h2><a href="/favoritos" onClick={navigate}>Ver favoritos →</a></div>
      <div className="cp-grid">{recommendations.slice(0,4).map(e=>card(e))}</div>
    </section>}
    {selection && priced.some(e=>e.game.platform!==selection) && <section>
      <div className="home-heading"><h2>Por consola</h2><button onClick={()=>go(selection)}>Ver catálogo →</button></div>
      <div className="home-tabs mb-4">{platforms.filter(p=>priced.some(e=>e.game.platform===p)).map(p=>
        <button key={p} aria-pressed={selection===p} onClick={()=>setConsole(p)}>{p}</button>)}</div>
      <div className="cp-grid">{byConsole.slice(0,4).map(e=>card(e))}</div>
    </section>}
    <div className="home-heading"><h2>Recién agregados</h2><button onClick={()=>go("recent")}>Ver más →</button></div>
    <div className="cp-grid">{recent.slice(0,4).map(e=>card(e))}</div>
    <div className="home-heading"><h2>Tiendas</h2><a href="/tiendas" onClick={navigate}>Ver directorio →</a></div>
    {directory}
  </main>;
}
