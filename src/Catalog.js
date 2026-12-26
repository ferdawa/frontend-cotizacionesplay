import { NoticeControls } from "./Notifications";
import { Comparison, launch, MarketNav, sections } from "./Market";
import { rating, isNew } from "./PriceWatch";
import React, { useState } from "react";
import { Heart, Search, Gamepad2, ChevronLeft, ChevronRight } from "lucide-react";

const favoritesKey = "cotizacionesplay.favoritos";
const control = "min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-3 text-sm focus:ring-2 focus:ring-sky-400";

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

export function gamePath(game) {
  const slug = (game.name + "-" + game.platform).normalize("NFD")
    .replace(/[\u0300-\u036f']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return "/juego/" + slug;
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

export default function Catalog({ watch, visible, onlyFavorites, games, saved, navigate, normalize, formatPrice, GameCover, PlatformBadge }) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("");
  const [budget, setBudget] = useState("");
  const [order, setOrder] = useState("");
  const { favorites, toggleFavorite } = saved;
  const [format, setFormat] = useState("");
  const [store, setStore] = useState("");
  const [slide, setSlide] = useState(0);
  const [category, setCategory] = useState("");

  if (!visible) return null;

  const term = searchable(query);
  const availableStores = [...new Set(games.flatMap(g => normalize(g.prices).map(o => o.store)).filter(Boolean))].sort();
  const matches = games.filter(game =>
    (!platform || game.platform === platform) &&
    (!onlyFavorites || favorites.includes(game.id)) &&
    [game.name, ...(game.aliases || [])].some(name => searchable(name).includes(term))
  ).map(game => {
    const offers = normalize(game.prices).filter(o => (!store || o.store === store) && (!format || (o.format || "physical") === format));
    const regular = summarizeGame(game, offers);
    const fresh = summarizeGame(game, offers.filter(o => isNew(o) && o.format !== "digital"));
    return { regular, fresh: { ...fresh, pre: regular.pre }, hasOffers: offers.length > 0 };
  }).filter(row => (!store && !format) || row.hasOffers);
  const market = matches.map(row => row.fresh).filter(item => !budget || item.price <= Number(budget));
  const preCount = matches.filter(({ regular }) => regular.pre && (!budget || regular.price <= Number(budget))).length;
  const listing = ["sale", "low", "min"].includes(category) ? market :
    matches.map(row => row.regular).filter(item => !budget || item.price <= Number(budget));

  const results = listing.filter(item => {
    if (category === "alerts") return watch.targets[item.game.id] || watch.targets["digital-" + item.game.id];
    if (category === "min") return item.minimum;
    if (category === "sale") return item.discount > 0;
    if (category === "low") return item.low;
    if (category === "pre") return item.pre;
    return true;
  });
  const featured = results.filter(item => item.discount > 0)
    .sort((a, b) => b.discount - a.discount).slice(0, 3);

  if (!order && category === "sale") results.sort((a, b) => b.discount - a.discount || (b.previous - b.price) - (a.previous - a.price));
  if (!order && category === "pre") results.sort((a, b) => (a.game.releaseDate || "9999").localeCompare(b.game.releaseDate || "9999"));
  if (order) {
    results.sort((a, b) => {
      if (!a.price || !b.price) return Number(!a.price) - Number(!b.price);
      if (order === "discount") return b.discount - a.discount || a.price - b.price;
      return order === "asc" ? a.price - b.price : b.price - a.price;
    });
  }

  const slides = featured.length ? featured : results.filter(item => item.game.image).slice(0, 4);
  const active = slides.length ? slides[slide % slides.length] : null;
  const showHero = active && !format && !store && !term && !onlyFavorites && !category && !budget && !platform && !order;
  function reset() {
    setFormat(""); setQuery(""); setBudget(""); setCategory(""); setStore(""); setPlatform(""); setOrder("");
  }
  const heading = sections.find(s => s.id === category)?.title;
  return (
    <main id="catalogo" className="mb-10">
      <header className="catalog-nav">
        <h1><Gamepad2 size={29} />Cotizaciones<span>Play</span></h1>
        <label className="relative">
          <Search size={18} className="absolute top-3.5 left-3 text-zinc-400" />
          <input type="search" aria-label="Buscar juego" placeholder="Buscar un juego…"
            className={control + " w-full pl-10"} value={query}
            onChange={event => setQuery(event.target.value)} />
        </label>
        <button aria-pressed={onlyFavorites} onClick={() => { reset(); navigate(null, onlyFavorites ? "/" : "/favoritos"); }}
          className={control + " flex items-center justify-center gap-2 aria-pressed:text-pink-300"}>
          <Heart size={16} fill={onlyFavorites ? "currentColor" : "none"} />
          {onlyFavorites ? "Volver al catálogo" : "Favoritos (" + games.filter(g => favorites.includes(g.id)).length + ")"}
        </button>
      </header>
      {showHero && (
        <section className="spotlight" aria-label="Juegos destacados">
          {active.game.image && <img key={active.game.id} src={active.game.image} alt="" />}
          <div className="spot-copy">
            <p>{featured.length ? "Ofertas destacadas" : "Juegos destacados"}</p>
            <h2>{active.game.name}</h2>
            <div className="flex items-center gap-3 flex-wrap">
              <span>{active.game.platform}</span>
              {active.price && <strong>{active.digital ? "Digital " : "Físico "}{active.estimate && "≈ "}{formatPrice(active.price)}</strong>}
              {active.condition}
              {active.discount > 0 && <span className="text-emerald-300">−{active.discount}%</span>}
            </div>
            <a href={gamePath(active.game)} onClick={navigate}>Ver precios →</a>
          </div>
          {slides.length > 1 && <div className="spot-controls">
            <button aria-label="Anterior" onClick={() => setSlide((slide + slides.length - 1) % slides.length)}><ChevronLeft /></button>
            <button aria-label="Siguiente" onClick={() => setSlide((slide + 1) % slides.length)}><ChevronRight /></button>
          </div>}
        </section>
      )}
      {onlyFavorites && <section className="saved-heading">
        <h2>Mis favoritos</h2><p>Guardados en este navegador. Crea una alerta desde la ficha de cada juego.</p>
        <NoticeControls settings={watch.notifications} />
      </section>}
      <MarketNav preCount={preCount} items={market} category={category} select={value => { setCategory(value); setOrder(""); }}/>
      <div className="catalog-tools">
        <h2 className="text-xl font-bold" aria-live="polite">
          {heading || (category === "alerts" ? "Mis alertas" : onlyFavorites ? "Juegos guardados" : "Catálogo")} <span className="text-zinc-400 text-sm">({results.length})</span>
        </h2>
        <select aria-label="Plataforma" className={control} value={platform}
          onChange={event => setPlatform(event.target.value)}>
          <option value="">Todas las plataformas</option>
          <option>PS5</option><option>PS4</option>
        </select>
        <select aria-label="Formato" className={control} value={format} onChange={e => { setFormat(e.target.value); setCategory(""); }}>
          <option value="">Todos los formatos</option><option value="physical">Físico</option><option value="digital">Digital</option>
        </select>
        <select aria-label="Tienda" className={control} value={store} onChange={e => setStore(e.target.value)}>
          <option value="">Todas las tiendas</option>
          {availableStores.map(name => <option key={name} value={name}>{name === "psstore" ? "PlayStation Store" : name}</option>)}
        </select>
        <input aria-label="Precio máximo en pesos" inputMode="numeric" placeholder="Máximo $ CLP"
          className={control} value={budget}
          onChange={event => setBudget(event.target.value.replace(/\D/g, ""))} />
        <select className={control} aria-label="Ordenar por" value={order}
          onChange={event => setOrder(event.target.value)}>
          <option value="">Orden original</option>
          <option value="asc">Menor precio</option>
          <option value="desc">Mayor precio</option>
          <option value="discount">Mayor descuento</option>
        </select>
      </div>
      <div className="catalog-tabs">
        {[["", "Todos"], ["min", "Mínimos de 30 días"], ["alerts", "Mis alertas"]].map(([value, label]) =>
          <button key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{label}</button>
        )}
      </div>
      {category === "alerts" && !onlyFavorites && <NoticeControls settings={watch.notifications} />}
      {store && <p className="text-sm text-zinc-400 mb-4">Precios de {store}. Las comparaciones usan el historial de todas las tiendas.</p>}
      {["sale", "low", "min"].includes(category) && <p className="text-sm text-zinc-400 mb-4">
        Solo juegos físicos nuevos. {category === "sale" ? "El porcentaje compara el precio actual con el mínimo de la consulta anterior." :
          "Se incluyen los juegos que igualan su precio mínimo."}
      </p>}
      {!results.length && (
        <div className="text-center py-8">
          <p>{onlyFavorites && !favorites.length ? "Marca un corazón para guardar tu primer juego." :
            category === "sale" ? "No hay bajadas de precio desde la última consulta para esta selección." :
            category === "pre" ? "No hay próximos estrenos ni preventas registrados para esta selección." :
            "No encontramos juegos con esos filtros."}</p>
          <button className="text-sky-400 mt-3" onClick={() => {
            reset();
            if (onlyFavorites) navigate(null, "/");
          }}>Ver todos los juegos</button>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-5">
        {results.map(({ game, price, stores, condition, previous, discount, minimum, low, pre, digital, estimate, other }) => {
          const label = !condition && !digital && rating(price, game.priceTrend);
          const isSaved = favorites.includes(game.id);
          return (
            <article key={game.id} className="relative min-w-0">
              <a href={gamePath(game)} onClick={navigate}
                className="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 hover:border-sky-400 aria-current:border-sky-400 transition-colors">
                <GameCover game={game} className="aspect-[2/3] w-full" />
                <div className="flex flex-1 flex-col p-3 gap-2">
                  <PlatformBadge platform={game.platform} className="self-start" />
                  <h3 className="text-sm font-semibold leading-snug">{game.name}</h3>
                  {pre && <span className="text-xs text-sky-300">{pre}</span>}
                  <div className="mt-auto">
                    {discount > 0 && <div className="text-xs mb-1">
                      <del className="text-zinc-400">{formatPrice(previous)}</del>
                      <span className="ml-2 text-emerald-300">−{discount}%</span>
                    </div>}
                    <strong className="block text-lg md:text-xl">{price ? (estimate ? "≈ " : "") + formatPrice(price) : "Sin precio"}</strong>
                    {price && <p className="text-xs text-zinc-300">
                      {digital ? "Digital" : "Físico"} · {condition || "Nuevo"}{stores > 0 && " · " + stores + (stores === 1 ? " tienda" : " tiendas")}
                    </p>}
                    {other && <p className="text-xs text-sky-200 mt-1">{digital ? "Físico" : "Digital"} {other.fx && "≈ "}{formatPrice(other.price)} {other.conditionLabel}</p>}
                    {watch.targets["digital-" + game.id] && <p className="text-xs text-sky-200">Alerta digital · {formatPrice(watch.targets["digital-" + game.id])}</p>}
                    {watch.targets[game.id] && <p className="text-xs text-sky-200">Alerta física · {formatPrice(watch.targets[game.id])}</p>}
                    {!condition && !digital && <Comparison price={price} trend={game.priceTrend} formatPrice={formatPrice}/>}
                    {low && label?.[0] !== "Mínimo histórico" && <p className="text-xs mt-1 text-emerald-300">Mínimo histórico</p>}
                    {label && <p className={"text-xs mt-1 " + label[1]}>{label[0]}</p>}
                    {minimum && !low && label?.[0] !== "Mínimo histórico" && <p className="text-xs mt-1 text-emerald-300">Mínimo de 30 días</p>}
                  </div>
                </div>
              </a>
              <button aria-label={(isSaved ? "Quitar de favoritos " : "Guardar en favoritos ") + game.name + " " + game.platform}
                aria-pressed={isSaved} onClick={() => toggleFavorite(game.id)}
                className="absolute top-2 right-2 rounded-full bg-black/80 p-2.5 hover:text-pink-300 aria-pressed:text-pink-400">
                <Heart size={19} fill={isSaved ? "currentColor" : "none"} />
              </button>
            </article>
          );
        })}
      </div>
    </main>
  );
}
