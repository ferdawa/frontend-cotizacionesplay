import { Home, platforms } from "./Home";
import labels from "./shops.json";
import { CompareBar, evaluatePrice, freshness, Verification } from "./Intelligence";
import { gamePath } from "./seo";
import { NoticeControls } from "./Notifications";
import { Comparison, launch, sections } from "./Market";
import { rating, isNew } from "./PriceWatch";
import React, { useState, useEffect, useRef } from "react";
import { Heart, Search, Gamepad2, ChevronLeft, ChevronRight, Sun, Moon, Bell, Menu, LayoutGrid, List, SlidersHorizontal, X, History, Settings, UserRound, ArrowRight } from "lucide-react";

const favoritesKey = "cotizacionesplay.favoritos";
function readFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(favoritesKey));
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

function searchable(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
}

export { gamePath };
export function summarizeGame(game, offers) {
  const best = offers[0];
  const condition = isNew(best) ? null : best?.conditionLabel ||
    ({ used: "Usado", refurbished: "Reacondicionado" })[best?.condition];
  const price = best?.price;
  const digital = best?.format === "digital";
  const trend = condition || digital ? null : game.priceTrend;
  const discount = trend?.previous > price
    ? Math.round(100 * (1 - price / trend.previous)) : 0;
  const stores = new Set(offers.map(offer => offer.store || offer.seller).filter(Boolean));
  return {
    pre: launch(game, offers), digital, estimate: !!best?.fx,
    other: offers.find(o => (o.format === "digital") !== digital),
    sale: discount > 0,
    low: Boolean(price && trend?.historicalLow && price <= trend.historicalLow),
    game, price, condition, discount, stores: stores.size,
    minimum: price <= trend?.minimum,
    previous: trend?.previous,
  };
}

export function useFavorites() {
  const [favorites, setFavorites] = useState(readFavorites);
  const [storageError, setStorageError] = useState(false);

  function toggleFavorite(id) {
    const next = favorites.includes(id)
      ? favorites.filter(value => value !== id) : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  return { favorites, toggleFavorite, storageError };
}


export const shop = key => labels[key] || key;
export const editionOf = g => g.edition || g.name.match(/(Deluxe Edition|Complete Edition|Remastered)/i)?.[0] || "Estándar";
const local = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem("cp." + k)) ?? fallback; } catch { return fallback; }
};
function remember(k, v) {
  try { localStorage.setItem("cp." + k, JSON.stringify(v)); } catch { /* Session only */ }
}

export function matchesText(game, query) {
  const term = searchable(query);
  return [game.name, ...(game.aliases || [])].some(value => {
    const text = searchable(value);
    if (text.includes(term)) return true;
    if (term.length < 4 || term.length > 100) return false;
    // One insertion, deletion, replacement or adjacent transposition in a title.
    for (let start = 0; start <= text.length - term.length + 1; start++) {
      const part = text.slice(start, start + term.length + 1);
      let i = 0;
      while (i < term.length && part[i] === term[i]) i++;
      if (part.slice(i).startsWith(term.slice(i + 1)) ||
          part.slice(i + 1).startsWith(term.slice(i + 1)) ||
          part.slice(i + 1).startsWith(term.slice(i)) ||
          (term[i] === part[i + 1] && term[i + 1] === part[i] && part.slice(i + 2).startsWith(term.slice(i + 2)))) return true;
    }
    return false;
  });
}

function Header({ account, games, query, setQuery, navigate, go, active, saved, normalize, formatPrice, visible }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [index, setIndex] = useState(-1);
  const [recent, setRecent] = useState(() => local("recent", []));
  const [light, setLight] = useState(() => local("light", false));
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    remember("light", light);
  }, [light]);
  const choices = query.trim() ? games.filter(g => matchesText(g, query)).slice(0, 6) :
    recent.map(id => games.find(g => g.id === id)).filter(Boolean);
  function choose(g) {
    const next = [g.id, ...recent.filter(id => id !== g.id)].slice(0, 5);
    remember("recent", next);
    setRecent(next); setOpen(false); setIndex(-1); setQuery("");
    navigate(null, gamePath(g));
  }
  function select(value) { go(value); setMenu(false); setOpen(false); }
  const count = games.filter(g => saved.favorites.includes(g.id)).length;
  return <header className="cp-top">
    <div className="cp-width cp-row">
      <button className="cp-mobile" aria-expanded={menu} aria-label="Menú" onClick={() => setMenu(!menu)}><Menu/></button>
      <button className="cp-brand" onClick={() => select("home")}><Gamepad2 size={34}/><span>Cotizaciones<b>Play</b></span></button>
      <form className="cp-search" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
        onSubmit={e => { e.preventDefault(); if (open && choices[index]) choose(choices[index]); else { setOpen(false); if (!visible) go("search"); } }}>
        <input type="search" aria-label="Buscar juego" autoComplete="off" placeholder="¿Qué juego estás buscando?"
          value={query} onFocus={() => setOpen(true)} onChange={e => { setQuery(e.target.value); setOpen(true); setIndex(-1); }}
          onKeyDown={e => {
            if (e.key === "Escape") setOpen(false);
            if (choices.length && ["ArrowDown","ArrowUp"].includes(e.key)) {
              e.preventDefault(); setOpen(true); setIndex((index + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
            }
          }}/>
        <button className="cp-submit" aria-label="Buscar"><Search size={20}/></button>
        {open && choices.length > 0 && <div className="cp-suggest">
          {!query && <div><History size={15}/> Recientes <button type="button" onClick={() => { setRecent([]); remember("recent", []); }}>Borrar</button></div>}
          {choices.map((g,i) => {
            const best = normalize(g.prices)[0];
            return <button key={g.id} type="button" className={index === i ? "picked" : ""} onClick={() => choose(g)}>
              {g.image && <img src={g.image} alt=""/>}<span>{g.name}<small>{g.platform}</small></span>
              <b>{best ? (best.fx ? "≈ " : "") + formatPrice(best.price) : "Sin precio"}</b>
            </button>;
          })}
        </div>}
      </form>
      <div className="cp-icons">
        <button aria-label={"Favoritos (" + count + ")"} title="Favoritos" aria-pressed={active === "favorites"} onClick={() => select(active === "favorites" ? "" : "favorites")}><Heart/>{count > 0 && <sup>{count}</sup>}</button>
        <button aria-label="Mis alertas" title="Mis alertas" onClick={() => select("alerts")}><Bell/></button>
        {account && <button className={account.user?"cp-signed":""} aria-label="Mi cuenta" title="Mi cuenta" onClick={account.show}><UserRound/></button>}
        <button title={light ? "Modo oscuro" : "Modo claro"} aria-label={light ? "Modo oscuro" : "Modo claro"} onClick={() => setLight(!light)}>{light ? <Moon/> : <Sun/>}</button>
        <a aria-label="Administración" title="Administración" href="/admin" onClick={navigate}><Settings/></a>
      </div>
    </div>
    <nav className={menu ? "cp-links opened" : "cp-links"} aria-label="Categorías">
      {[["home","Inicio"],["","Videojuegos"],["today","Ofertas del día"],["stores","Tiendas"],...sections.map(s => [s.id,s.title])].map(([id,text]) =>
        <button key={id} aria-pressed={active === id} onClick={() => select(id)}>{text}</button>)}
    </nav>
  </header>;
}

function Facet({ title, options, values, change, expanded = false }) {
  const [open, setOpen] = useState(expanded);
  if (!options.length) return null;
  return <section className="cp-facet">
    <button aria-expanded={open} onClick={() => setOpen(!open)}>{title} {values.length > 0 && " (" + values.length + ")"}<ChevronRight size={16}/></button>
    {open && <div>{options.map(([key,label]) => <label key={key}><input type="checkbox" checked={values.includes(key)}
      onChange={() => change(values.includes(key) ? values.filter(v => v !== key) : [...values,key])}/>{label}</label>)}</div>}
  </section>;
}

const empty = { platform: [], format: [], store: [], state: [], genre: [], developer: [], year: [], edition: [], minimum: "", maximum: "", stock: "", deals: false };
const includes = (arr, key) => !arr.length || arr.includes(key);
const yearOf = game => game.releaseDate?.slice(0,4);
const numeric = value => value.replace(/\D/g,"").slice(0,9);

export default function Catalog({ route, now, offline, watch, visible, onlyFavorites, games, saved, navigate, normalize, formatPrice, GameCover }) {
  const [query,setQuery] = useState("");
  const [filters,setFilters] = useState(empty);
  const [category,setCategory] = useState("");
  const [order,setOrder] = useState("");
  const [list,setList] = useState(() => local("list", false));
  const [size,setSize] = useState(20);
  const [page,setPage] = useState(0);
  const [opened,setOpened] = useState(false);
  const [ids,setIds] = useState([]);
  const chosen = ids.map(id=>games.find(g=>g.id===id)).filter(Boolean);
  const toggle = id=>setIds(prev=>prev.includes(id)?prev.filter(item=>item!==id):[...prev,id].slice(0,4));
  const daily = category==="today";
  const drawer = useRef(null);
  const change = (field,value) => { setFilters(old => ({ ...old, [field]: value })); setPage(0); };
  function go(key) {
    if (key !== "search") setQuery("");
    setFilters({ ...empty, platform: platforms.includes(key) ? [key] : [] });
    setCategory(["low","sale","pre","alerts","min","today"].includes(key) ? key : "");
    setOrder(key==="recent"?"recent":""); setPage(0);
    const path = key==="home"?"/":key==="stores"?"/tiendas":key === "favorites" ? "/favoritos" : "/catalogo";
    if (window.location.pathname !== path || window.location.hash) navigate(null, path);
  }
  const active = route==="/"?"home":route.startsWith("/tienda")?"stores":onlyFavorites ? "favorites" : category || filters.platform[0] || filters.format[0] || "";
  const header = <Header account={watch.account} {...{games, query, navigate, go, active, saved, normalize, formatPrice, visible}}
    setQuery={value => { setQuery(value); setPage(0); }}/>;
  if (route==="/" || route==="/tiendas" || route.startsWith("/tienda/"))
    return <>{header}<Home {...{route,games,saved,normalize,formatPrice,navigate,go,now,offline,GameCover}}/></>;
  if (!visible) return header;
  const stored = games.map(game => ({ game, offers: normalize(game.prices) }));
  const stores = [...new Set(stored.flatMap(row => row.offers.map(o => o.store)).filter(Boolean))].sort();
  const values = fn => [...new Set(games.map(fn).filter(Boolean))].sort().map(v => [v,v]);
  const groups = [
    ["platform","Plataforma",platforms.map(p=>[p,p]),true],
    ["state","Estado",[["new","Nuevo"],["used","Usado"],["refurbished","Reacondicionado"]],true],
    ["store","Filtrar por tienda", stores.map(v => [v,shop(v)])],
    ["genre","Género",values(g=>g.genre)],["developer","Desarrollador",values(g=>g.developer)],
    ["year","Año de lanzamiento",values(yearOf).reverse()],["edition","Edición",values(editionOf)]
  ];
  const filtered = stored.filter(({game:g}) => (!onlyFavorites || saved.favorites.includes(g.id)) &&
    matchesText(g,query) && includes(filters.platform,g.platform) && includes(filters.genre,g.genre) &&
    includes(filters.developer,g.developer) && includes(filters.year,yearOf(g)) && includes(filters.edition,editionOf(g)) &&
    (category !== "alerts" || watch.targets[g.id]))
    .map(({game,offers}) => {
      const scoped = offers.filter(o => includes(filters.store,o.store) && includes(filters.format,o.format || "physical")
        && includes(filters.state,o.condition || "new") && (filters.stock !== "verified" || freshness(o,now,offline).stock));
      const subset = daily ? scoped.filter(o=>evaluatePrice(game,o,now,offline).ranked) :
        ["min","low","sale"].includes(category) ? scoped.filter(o=>isNew(o) && o.format !== "digital") : scoped;
      if(daily) {
        const info=evaluatePrice(game,subset[0],now,offline);
        return {...summarizeGame(game,subset),info,available:offers.length,best:subset[0]};
      }
      return { ...summarizeGame(game,subset), available:offers.length, best:subset[0] };
    }).filter(row => {
      if (daily && !row.info.ranked) return false;
      if (filters.stock === "missing" && row.available) return false;
      if (!row.price && (filters.minimum || filters.maximum || filters.deals || filters.format.length || filters.state.length || filters.store.length || ["verified","available"].includes(filters.stock))) return false;
      if (filters.minimum && row.price < Number(filters.minimum)) return false;
      if (filters.maximum && row.price > Number(filters.maximum)) return false;
      if (filters.deals && !daily && !(row.discount || row.best?.normalPrice > row.price)) return false;
      return !["min","low","sale","pre"].includes(category) || row[category === "min" ? "minimum" : category];
    });
  const sorted = order || (daily ? "rank" : category === "sale" ? "discount" : category === "pre" ? "date" : "");
  if (sorted) filtered.sort((a,b) => {
    if (sorted === "recent") return (b.game.firstSeen||0)-(a.game.firstSeen||0);
    if (sorted === "rank") return b.info.rate-a.info.rate || b.info.saving-a.info.saving || a.price-b.price;
    if (sorted === "date") return (a.game.releaseDate || "9999").localeCompare(b.game.releaseDate || "9999");
    if (sorted === "name") return a.game.name.localeCompare(b.game.name,"es");
    if (!a.price || !b.price) return Number(!a.price)-Number(!b.price);
    if (sorted === "discount") return b.discount-a.discount || a.price-b.price;
    return sorted === "desc" ? b.price-a.price : a.price-b.price;
  });
  const count = filtered.length;
  const maxPage = Math.max(0, Math.ceil(count/size)-1);
  const current = Math.min(page,maxPage);
  const start = current*size;
  const featured = !category && !onlyFavorites && !query && !order && Object.values(filters).every(v=>!v || v.length===0) && filtered.filter(r=>r.discount).sort((a,b)=>b.discount-a.discount)[0];
  const title = daily ? "Ofertas del día" : onlyFavorites ? "Mis favoritos" : category === "alerts" ? "Mis alertas" : category === "min" ? "Mínimos de 30 días" : sections.find(s=>s.id===category)?.title || "Videojuegos";
  const ceiling = Math.ceil(Math.max(10000,...stored.flatMap(r=>r.offers.map(o=>o.price)))/10000)*10000;
  const panel = <div className="cp-fields">
    <div className="cp-count"><b aria-live="polite">{count} resultados</b><button onClick={() => {setFilters(empty);setQuery("");setPage(0);setCategory("");}}>Borrar filtros</button></div>
    <h3>Precio</h3>
    <div className="cp-money">{["minimum","maximum"].map((field,i)=><input key={field} inputMode="numeric"
      placeholder={i ? "Máximo $" : "Mínimo $"} aria-label={i ? "Precio máximo en pesos" : "Precio mínimo en pesos"}
      value={filters[field]} onChange={e=>change(field,numeric(e.target.value))}/>)}</div>
    <div className="cp-range">
      {["minimum","maximum"].map((field,i)=><input type="range" key={field} min="0" max={ceiling} step="1000"
        aria-label={i?"Ajustar máximo":"Ajustar mínimo"} value={filters[field] || (i?ceiling:0)}
        onChange={e=>change(field,String(i?Math.max(+filters.minimum,+e.target.value):Math.min(+(filters.maximum||ceiling),+e.target.value)))}/>)}
    </div>
    <label>Disponibilidad<select value={filters.stock} onChange={e=>change("stock",e.target.value)}>
      <option value="">Todas</option><option value="available">Con ofertas</option><option value="verified">Stock informado (24 h)</option><option value="missing">Sin ofertas</option>
    </select></label>
    <label><input type="checkbox" checked={filters.deals} onChange={e=>change("deals",e.target.checked)}/>Solo descuentos</label>
    {groups.map(([key,label,options,expanded])=><Facet key={key} title={label} options={options} values={filters[key]} change={v=>change(key,v)} expanded={expanded}/>)}
    <button className="cp-min" aria-pressed={category==="min"} onClick={()=>{setCategory(category==="min"?"":"min");setPage(0);}}>Mínimos de 30 días</button>
  </div>;
  function turn(delta) { setPage(current+delta); window.scrollTo(0,0); }
  return <>
    {header}
    <main id="catalogo">
      <div className="cp-crumb"><button onClick={()=>go("home")}>Inicio</button> / {title}</div>
      <h1>{title}</h1>
      {(onlyFavorites || category==="alerts") && <>
        {!watch.account?.user && <button className="home-link my-2" onClick={watch.account?.show}>Iniciar sesión para sincronizar favoritos y alertas</button>}
        <NoticeControls settings={watch.notifications}/>
      </>}
      <div className="cp-layout">
        <aside aria-label="Filtros">{panel}</aside>
        <section className="cp-results">
          <div className="cp-tools">
            <button className="cp-mobile cp-blue" onClick={()=>{setOpened(true);drawer.current.showModal();}}><SlidersHorizontal size={16}/> Filtrar ({count})</button>
            <select aria-label="Ordenar por" value={sorted} onChange={e=>{setOrder(e.target.value==="rank"?"":e.target.value);setPage(0);}}>
              {daily?<option value="rank">Mayor ahorro porcentual</option>:<option value="">Ordenar por</option>}<option value="asc">Menor precio</option><option value="desc">Mayor precio</option>
              <option value="discount">Mayor descuento</option><option value="recent">Recién agregados</option><option value="date">Fecha de estreno</option><option value="name">Nombre A–Z</option>
            </select>
            <div className="cp-view">{[LayoutGrid,List].map((Icon,i)=><button key={i} aria-label={i?"Vista de lista":"Vista de cuadrícula"} aria-pressed={list===!!i}
              onClick={()=>{setList(!!i);remember("list",!!i);}}><Icon size={18}/></button>)}</div>
            <div className="cp-pages"><label>Por página <select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>{[12,20,40,80].map(n=><option key={n}>{n}</option>)}</select></label>
              <span>{count ? start+1 : 0}–{Math.min(count,start+size)} de {count}</span>
              <button aria-label="Página anterior" disabled={!current} onClick={()=>turn(-1)}><ChevronLeft/></button>
              <button aria-label="Página siguiente" disabled={current===maxPage} onClick={()=>turn(1)}><ChevronRight/></button>
            </div>
          </div>
          {daily && <p className="cp-note intel-note">Físicos nuevos consultados hoy en Chile con al menos 1% de ahorro frente al promedio de mínimos de los últimos 30 días. Se requieren tres días con datos. {offline && "Conéctate para actualizar el ranking."}</p>}
          {featured && <a className="cp-promo" href={gamePath(featured.game)} onClick={navigate}>
            <strong>Ofertas destacadas</strong><span>{featured.game.name}</span><b>−{featured.discount}%</b><ArrowRight size={16}/></a>}
          {["min","low","sale"].includes(category) && <p className="cp-note">Copias físicas nuevas · Historial de todas las tiendas</p>}
          {!count && <div className="cp-empty">{daily ? "Sin ofertas que cumplan los criterios de hoy y los filtros elegidos." : onlyFavorites && !saved.favorites.length ? "Guarda un juego con el corazón para verlo aquí." : "No hay juegos para esta selección."}
            <button onClick={()=>go("")}>Ver todos los juegos</button></div>}
          <div className={"cp-grid"+(list?" cp-list":"")}>
            {filtered.slice(start,start+size).map(({game:g,price,discount,previous,stores:n,condition,digital,estimate,low,minimum,pre,best,info},index)=>{
              const favorite = saved.favorites.includes(g.id);
              const label = !condition && !digital && rating(price,g.priceTrend);
              const target = watch.targets[g.id];
              return <article key={g.id}>
                <a href={gamePath(g)} onClick={navigate}>
                  <GameCover game={g} className="cp-cover"/>
                  <div className="cp-info">
                    {daily && <div className="intel-rank">{sorted==="rank" && "#"+(start+index+1)+" · "}{(info.rate*100).toFixed(1).replace(".",",")}% de ahorro</div>}
                    <h2>{g.name}</h2>
                    <div className="cp-platform">{g.platform} {g.genre && " · "+g.genre}</div>
                    {price && <small>Desde {discount>0 && !daily && <><del>{formatPrice(previous)}</del> <b>−{discount}%</b></>}</small>}
                    <strong>{price ? (estimate?"≈ ":"")+formatPrice(price) : "Sin precio"}</strong>
                    {best && <Verification offer={best} now={now} offline={offline}/>}
                    {daily && <p>{best.seller || shop(best.store)}</p>}
                    {price && <p>{digital?"Digital":"Físico"} · {condition || "Nuevo"} · {n} {n===1?"tienda":"tiendas"}</p>}
                    {pre && <p>{pre}</p>}
                    {target && <p>Alerta · {formatPrice(target)}</p>}
                    {low ? <em>Mínimo histórico</em> : minimum ? <em>Mínimo de 30 días</em> : label ? <em>{label[0]}</em> : null}
                    {best?.normalPrice>price && !discount && <p>Normal <del>{formatPrice(best.normalPrice)}</del></p>}
                    {!condition && !digital && <Comparison price={price} trend={g.priceTrend} formatPrice={formatPrice}/>}
                  </div>
                  <span className="cp-blue">Ver precios</span>
                </a>
                <label className="intel-pick"><input type="checkbox" checked={ids.includes(g.id)} disabled={chosen.length>=4 && !ids.includes(g.id)}
                  aria-label={"Comparar "+g.name+" "+g.platform} onChange={()=>toggle(g.id)}/> Comparar</label>
                <button className="cp-heart" aria-pressed={favorite} aria-label={(favorite?"Quitar de favoritos ":"Guardar en favoritos ")+g.name+" "+g.platform} onClick={()=>saved.toggleFavorite(g.id)}><Heart size={19} fill={favorite?"currentColor":"none"}/></button>
              </article>;
            })}
          </div>
        </section>
      </div>
      <CompareBar games={chosen} clear={()=>setIds([])} {...{toggle,normalize,navigate,formatPrice,now,offline,GameCover}}/>
      <dialog ref={drawer} onClose={()=>setOpened(false)} className="cp-drawer" aria-label="Filtros móviles">
        <div><strong>Filtrar juegos</strong><button aria-label="Cerrar filtros" onClick={()=>drawer.current.close()}><X/></button></div>
        {opened && panel}<button className="cp-blue" onClick={()=>drawer.current.close()}>Ver {count} resultados</button>
      </dialog>
    </main>
  </>;
}
