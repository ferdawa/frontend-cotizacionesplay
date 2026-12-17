import React, { useState } from "react";
import { Heart, Search, TrendingDown } from "lucide-react";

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
  const condition = best?.conditionLabel ||
    ({ used: "Usado", refurbished: "Reacondicionado" })[best?.condition];
  const price = best?.price;
  const trend = condition ? null : game.priceTrend;
  const discount = trend?.previous > price
    ? Math.round(100 * (1 - price / trend.previous)) : 0;
  const stores = new Set(offers.map(offer => offer.store || offer.seller).filter(Boolean));
  return {
    game, price, condition, discount, stores: stores.size,
    minimum: price <= trend?.minimum,
    previous: trend?.previous,
  };
}

export default function Catalog({ games, selectedId, normalize, formatPrice, GameCover, PlatformBadge }) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("");
  const [budget, setBudget] = useState("");
  const [order, setOrder] = useState("");
  const [favorites, setFavorites] = useState(readFavorites);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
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

  const term = searchable(query);
  const results = games.filter(game =>
    (!platform || game.platform === platform) &&
    (!onlyFavorites || favorites.includes(game.id)) &&
    [game.name, ...(game.aliases || [])].some(name => searchable(name).includes(term))
  ).map(game => summarizeGame(game, normalize(game.prices)))
    .filter(item => !budget || item.price <= Number(budget));

  const featured = results.filter(item => item.discount > 0)
    .sort((a, b) => b.discount - a.discount).slice(0, 3);

  if (order) {
    results.sort((a, b) => {
      if (!a.price || !b.price) return Number(!a.price) - Number(!b.price);
      if (order === "discount") return b.discount - a.discount || a.price - b.price;
      return order === "asc" ? a.price - b.price : b.price - a.price;
    });
  }

  return (
    <main id="catalogo" className="mb-10 scroll-mt-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <label className="relative col-span-2 lg:col-span-1">
          <Search size={18} className="absolute top-3.5 left-3 text-zinc-400" />
          <input type="search" aria-label="Buscar juego" placeholder="Buscar un juego…"
            className={control + " w-full pl-10"} value={query}
            onChange={event => setQuery(event.target.value)} />
        </label>
        <select aria-label="Plataforma" className={control} value={platform}
          onChange={event => setPlatform(event.target.value)}>
          <option value="">Todas las plataformas</option>
          <option>PS5</option><option>PS4</option>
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
        <button aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}
          className={control + " flex items-center justify-center gap-2 aria-pressed:text-pink-300"}>
          <Heart size={16} fill={onlyFavorites ? "currentColor" : "none"} />
          Favoritos ({favorites.length})
        </button>
      </div>
      {storageError && <p role="alert">Los favoritos solo se conservarán durante esta sesión.</p>}

      {featured.length > 0 && (
        <section className="mt-7">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <TrendingDown className="text-emerald-400" /> Ofertas destacadas
          </h2>
          <p className="text-xs text-zinc-400 mt-1">Bajas del mejor precio nuevo respecto de la medición anterior en los últimos 30 días.</p>
          <div className="grid gap-3 mt-4 md:grid-cols-3">
            {featured.map(({ game, price, discount }) => (
              <a key={game.id} href={"#/juego/" + game.id}
                className="flex items-center gap-3 rounded-xl border border-sky-900 bg-gradient-to-r from-sky-950 to-zinc-900 p-3 hover:border-sky-400">
                {game.image && <img src={game.image} alt="" className="w-14 h-20 rounded object-cover" />}
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm">{game.name} · {game.platform}</h3>
                  <strong className="text-lg">{formatPrice(price)}</strong>
                  <span className="ml-2 text-emerald-300 text-sm">−{discount}%</span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      <h2 className="my-5 text-xl font-bold" aria-live="polite">
        {onlyFavorites ? "Mis favoritos" : "Catálogo"} <span className="text-zinc-400 text-sm">({results.length})</span>
      </h2>
      {!results.length && (
        <div className="text-center py-8">
          <p>{onlyFavorites && !favorites.length ? "Marca un corazón para guardar tu primer juego." : "No encontramos juegos con esos filtros."}</p>
          <button className="text-sky-400 mt-3" onClick={() => {
            setPlatform("");
            setBudget("");
            setQuery("");
            setOnlyFavorites(false);
          }}>Ver todos los juegos</button>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-5">
        {results.map(({ game, price, stores, condition, previous, discount, minimum }) => {
          const saved = favorites.includes(game.id);
          return (
            <article key={game.id} className="relative min-w-0">
              <a href={"#/juego/" + game.id} aria-current={selectedId === game.id ? "true" : undefined}
                onClick={() => {
                  if (selectedId === game.id) document.getElementById("detalle")?.scrollIntoView?.();
                }}
                className="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 hover:border-sky-400 aria-current:border-sky-400 transition-colors">
                <GameCover game={game} className="aspect-[2/3] w-full" />
                <div className="flex flex-1 flex-col p-3 gap-2">
                  <PlatformBadge platform={game.platform} className="self-start" />
                  <h3 className="text-sm font-semibold leading-snug">{game.name}</h3>
                  <div className="mt-auto">
                    {discount > 0 && <div className="text-xs mb-1">
                      <del className="text-zinc-400">{formatPrice(previous)}</del>
                      <span className="ml-2 text-emerald-300">−{discount}%</span>
                    </div>}
                    <strong className="block text-lg md:text-xl">{price ? formatPrice(price) : "Sin precio"}</strong>
                    {price && <p className="text-xs text-zinc-300">
                      {condition || "Nuevo"}{stores > 0 && " · " + stores + (stores === 1 ? " tienda" : " tiendas")}
                    </p>}
                    {minimum && <p className="text-xs mt-1 text-emerald-300">Mínimo de 30 días</p>}
                  </div>
                </div>
              </a>
              <button aria-label={(saved ? "Quitar de favoritos " : "Guardar en favoritos ") + game.name + " " + game.platform}
                aria-pressed={saved} onClick={() => toggleFavorite(game.id)}
                className="absolute top-2 right-2 rounded-full bg-black/80 p-2.5 hover:text-pink-300 aria-pressed:text-pink-400">
                <Heart size={19} fill={saved ? "currentColor" : "none"} />
              </button>
            </article>
          );
        })}
      </div>
    </main>
  );
}
