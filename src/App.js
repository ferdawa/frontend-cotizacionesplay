import { AccountDialog, useAccount } from "./Account";
import { updateHead, physical } from "./seo";
import React, { useState, useEffect, useCallback } from "react";
import { AlertCircle } from "lucide-react";
import axios from "axios";
import { isNew, useTargets } from "./PriceWatch";
import { useNotifications } from "./Notifications";
import Admin, { Links } from "./ProductLinks";
import GameDetail from "./GameDetail";
import Catalog, { gamePath, useFavorites } from "./Catalog";
import PriceHistorySection from "./PriceHistorySection";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001";

// Badge de plataforma: PS5 usa SVG real, PS4 usa texto con fondo azul
function PlatformBadge({ platform, className = "" }) {
  if (!platform) return null;
  const p = platform.toUpperCase();

  if (p === "PS5") {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <img
          src="/static/logos/ps5logo.svg"
          alt="PS5"
          className="h-4 w-auto"
          style={{ filter: "invert(1)" }}
        />
      </span>
    );
  }

  if (p === "PS4") {
    return (
      <span
        className={`inline-block px-2 py-0.5 rounded text-xs font-bold bg-[#003791] text-white ${className}`}
      >
        PS4
      </span>
    );
  }

  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-bold bg-zinc-700 text-zinc-200 ${className}`}
    >
      {platform}
    </span>
  );
}

function GameCover({ game, className = "" }) {
  const [original,setOriginal] = useState(false);
  const responsive = !original && process.env.NODE_ENV==="production" && game.image?.startsWith("/static/imagenes/");
  const source = responsive ? encodeURI(game.image) : game.image;
  const detail = className.includes("aspect-");
  const [imageUnavailable, setImageUnavailable] = useState(false);

  return (
    <div className={`overflow-hidden rounded ${className}`}>
      {game.image && !imageUnavailable ? (
        <img
          loading={detail?"eager":"lazy"} decoding="async" src={source}
          srcSet={responsive ? source+".256.webp 256w, "+source+".512.webp 512w" : undefined}
          sizes={responsive ? (detail?"300px":"(max-width:720px) 46vw, 230px") : undefined}
          alt={game.name}
          className="w-full h-full object-cover"
          onError={() => responsive ? setOriginal(true) : setImageUnavailable(true)}
        />
      ) : (
        <div
          role="img"
          aria-label={`Portada no disponible: ${game.name}`}
          className="w-full h-full bg-gradient-to-br from-zinc-800 via-zinc-950 to-red-950 p-5 flex flex-col justify-between"
        >
          <span className="text-xs font-bold tracking-widest text-zinc-400">
            {game.platform}
          </span>
          <span className="text-xl font-bold leading-tight text-white break-words">
            {game.name}
          </span>
          <span className="text-xs text-zinc-500">Imagen no disponible</span>
        </div>
      )}
    </div>
  );
}

export function normalizePriceOffers(prices) {
  if (!Array.isArray(prices)) return [];

  const offers = [];

  prices.forEach((entry) => {
    if (!physical(entry)) return;

    if (Array.isArray(entry.results)) {
      entry.results.forEach((item) => {
        if (physical(item) && typeof item?.price === "number" && item.price > 0) {
          offers.push({
            ...item,
            store: entry.store || item.store,
            seller: item.seller || entry.store,
          });
        }
      });
      return;
    }

    if (typeof entry.price === "number" && entry.price > 0) {
      offers.push(entry);
    }
  });

  return offers.sort((a, b) => a.price - b.price);
}

const bestNew = (game, digital = false) => normalizePriceOffers(game.prices)
  .find(o => isNew(o) && (o.format === "digital") === digital);

function currentRoute() {
  const { hash, pathname } = window.location;
  if (hash.startsWith("#/juego/")) return hash.slice(1);
  return pathname.replace(/\/$/, "") || "/";
}

function App() {
  const [games, setGames] = useState([]);
  const [route, setRoute] = useState(currentRoute);
  const guest = useFavorites();
  const [updating, setUpdating] = useState(false);
  const local = useTargets();
  const account=useAccount(guest,local);
  const {saved,targets}=account;
  const [now,setNow] = useState(Date.now);
  useEffect(()=>{
    const tick=()=>setNow(Date.now());
    const timer=setInterval(tick,60000);
    window.addEventListener("focus",tick);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",tick);};
  },[]);
  const [offline, setOffline] = useState(false);
  const notifications = useNotifications(games, saved.favorites, targets.targets, bestNew, offline, account.user?.id);
  const watch = { ...targets, notifications, account };
  const watching = Object.keys(watch.targets).length > 0 || (watch.notifications.enabled && saved.favorites.length > 0);

  useEffect(() => {
    if (!watching || updating) return;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await axios.get(API_URL + "/api/games", { signal: controller.signal });
        if (!controller.signal.aborted && Array.isArray(response.data.data)) {
          setNow(Date.now());
          setGames(response.data.data);
          setOffline(!!response.headers?.["x-catalog-offline"]);
        }
      } catch {
        if (!controller.signal.aborted) setOffline(true);
      }
    }
    const interval = setInterval(refresh, 300000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [watching, updating]);
  const selectedGame = games.find(game =>
    route === gamePath(game) || route === "/juego/" + game.id
  );

  useEffect(() => {
    const followLink = () => setRoute(currentRoute());
    window.addEventListener("popstate", followLink);
    window.addEventListener("hashchange", followLink);
    return () => {
      window.removeEventListener("popstate", followLink);
      window.removeEventListener("hashchange", followLink);
    };
  }, []);

  function navigate(event, destination) {
    if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return;
    event?.preventDefault();
    window.history.pushState(null, "", destination || event.currentTarget.href);
    setRoute(currentRoute());
    document.documentElement.scrollTop = 0;
  }

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState(null);
  const [cooldowns, setCooldowns] = useState({}); // Cooldowns por juego: { gameId: timestamp }
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [historyDays, setHistoryDays] = useState(30);

  const fetchGames = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.get(`${API_URL}/api/games`);
      const fetchedGames = response.data.data || [];
      setNow(Date.now());
      setGames(fetchedGames);
      setOffline(!!response.headers?.["x-catalog-offline"]);

      const initialCooldowns = {};
      fetchedGames.forEach((g) => {
        if (g.nextUpdateAvailable && new Date(g.nextUpdateAvailable) > new Date()) {
          initialCooldowns[g.id] = g.nextUpdateAvailable;
        }
      });
      if (Object.keys(initialCooldowns).length > 0) {
        setCooldowns((prev) => ({ ...initialCooldowns, ...prev }));
      }

    } catch (err) {
      setError("Error al cargar los juegos. ¿Está el backend corriendo?");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchGameHistory = useCallback(async (gameId, days) => {
    if (!gameId) return null;
    const params = { series: "daily" };
    if (days) params.days = days;

    const response = await axios.get(`${API_URL}/api/games/${gameId}/history`, {
      params,
    });
    const payload = response?.data?.data;
    if (payload && !Array.isArray(payload)) {
      return payload;
    }
    return { history: [], summary: null };
  }, []);

  // Cargar juegos al inicio
  useEffect(() => {
    fetchGames();
  }, [fetchGames]);

  useEffect(() => {
    updateHead(selectedGame,route,offline);
  }, [selectedGame,route,offline]);

  // Cargar historial al cambiar de juego o rango de días
  useEffect(() => {
    if (!selectedGame?.id) {
      setHistoryData(null);
      return undefined;
    }

    let cancelled = false;
    setHistoryData(null);
    setHistoryLoading(true);
    setHistoryError(null);

    fetchGameHistory(selectedGame.id, historyDays)
      .then((payload) => {
        if (!cancelled) {
          setHistoryData(payload);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryError("No se pudo cargar el historial de precios.");
          console.error(err);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGame?.id, selectedGame?.lastUpdate, historyDays, fetchGameHistory]);

  // Actualizar cooldowns cada segundo
  useEffect(() => {
    const hasCooldowns = Object.keys(cooldowns).length > 0;
    if (!hasCooldowns) return;

    const interval = setInterval(() => {
      setCooldowns((prev) => {
        const updated = { ...prev };
        let hasExpired = false;

        Object.keys(updated).forEach((gameId) => {
          const remaining = new Date(updated[gameId]) - new Date();
          if (remaining <= 0) {
            delete updated[gameId];
            hasExpired = true;
          }
        });

        // Siempre devolver nuevo objeto para forzar re-render del timer
        return hasExpired ? updated : { ...prev };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [cooldowns]);

  const updatePrices = async () => {
    if (!selectedGame || updating) return;

    // Verificar cooldown del juego actual
    const gameCooldown = cooldowns[selectedGame.id];
    if (gameCooldown && new Date(gameCooldown) > new Date()) {
      const remaining = Math.ceil(
        (new Date(gameCooldown) - new Date()) / 1000 / 60
      );
      setError(`Este juego está en cooldown. Espera ${remaining} minutos.`);
      return;
    }

    setUpdating(true);
    setError(null);

    try {
      const response = await axios.post(
        `${API_URL}/api/games/${selectedGame.id}/update`
      );

      if (response.data.success) {
        const successfulResults = response.data.data.results.filter((r) => r.success);
        const failedResults = response.data.data.results.filter((r) => !r.success);

        if (successfulResults.length === 0) {
          // Todos los scrapers fallaron — mostrar error con detalles
          const errorMessages = failedResults
            .map((r) => `${r.store}: ${r.error || "Error desconocido"}`)
            .join(" | ");
          setError(`No se pudieron obtener precios. ${errorMessages}`);
        } else {
          // Al menos un scraper fue exitoso
          if (failedResults.length > 0) {
            const failedStores = failedResults.map((r) => r.store).join(", ");
            setError(`Algunos precios no se pudieron obtener: ${failedStores}`);
          }

          const storesWithPrices = successfulResults.filter(
            (r) => !Array.isArray(r.results) || r.results.length > 0
          );

          // Actualizar el juego seleccionado con los nuevos precios
          const updatedGame = {
            ...selectedGame,
            prices: storesWithPrices,
            lastUpdate: new Date().toISOString(),
          };

          updatedGame.priceTrend = null;
          setGames((previous) => previous.map((game) =>
            game.id === updatedGame.id ? updatedGame : game
          ));
          try {
            const catalog = await axios.get(API_URL + "/api/games");
            setNow(Date.now());
            setGames(catalog.data.data);
            setOffline(!!catalog.headers?.["x-catalog-offline"]);
          } catch {
            setError("Precios actualizados. No se pudo refrescar el catálogo.");
          }
        }

        // Configurar cooldown SOLO para este juego
        setCooldowns((prev) => ({
          ...prev,
          [selectedGame.id]: response.data.data.nextUpdateAvailable,
        }));
      }
    } catch (err) {
      if (err.response?.status === 429) {
        setError(err.response.data.error);
        setCooldowns((prev) => ({
          ...prev,
          [selectedGame.id]: err.response.data.nextUpdateAvailable,
        }));
      } else {
        setError("Error al actualizar precios");
      }
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(price);
  };

  const getRemainingCooldown = (gameId) => {
    const cooldownTime = cooldowns[gameId];
    if (!cooldownTime) return null;

    const remaining = new Date(cooldownTime) - new Date();
    if (remaining <= 0) return null;

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-zinc-300 text-xl">Cargando juegos...</div>
      </div>
    );
  }

  return (
    <div className="cp-shell">
      <div>
        {/* Error global */}
        {error && (
          <div className="bg-red-950 border border-red-700 rounded-lg p-4 mb-6 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <p className="text-red-300">{error}</p>
          </div>
        )}

        {account.open && <AccountDialog account={account}/>}
        {!account.open && account.error && <p role="alert" className="text-center my-2">{account.error} <button className="home-link" onClick={account.refresh}>Reintentar</button></p>}
        {saved.storageError && <p role="alert">Los favoritos solo se conservarán durante esta sesión.</p>}

        {offline && <p role="status" className="mb-4">Últimos precios guardados. No se pudo verificar el catálogo en línea.</p>}
        {!offline && watching && games.flatMap(game => [false].map(digital => {
          const key = digital ? "digital-" + game.id : game.id;
          const target = watch.targets[key];
          if (!target) return null;
          const offer = bestNew(game, digital);
          if (!offer || offer.price > target) return null;
          return <a key={key} className="block mb-3 bg-emerald-950 text-emerald-200 rounded-lg p-3"
            href={gamePath(game)} onClick={navigate}>
            Objetivo alcanzado · {game.name} {game.platform} · {digital ? "Digital" : "Físico"} a {offer.fx && "≈ "}{formatPrice(offer.price)} en {offer.store === "psstore" ? "PlayStation Store" : offer.store}
          </a>;
        }))}
        <Catalog now={now} offline={offline} watch={watch} route={route} visible={route === "/catalogo" || route === "/favoritos"} onlyFavorites={route === "/favoritos"} games={games} saved={saved} navigate={navigate}
            normalize={normalizePriceOffers} formatPrice={formatPrice}
            GameCover={GameCover} PlatformBadge={PlatformBadge} />
        {route !== "/" && route !== "/catalogo" && route !== "/tiendas" && !route.startsWith("/tienda/") && route !== "/favoritos" && (
          <main>
            <a href="/catalogo" onClick={navigate} className="inline-block mb-6 text-sky-300">← Volver al catálogo</a>
            {route === "/admin" ? <Admin api={API_URL} games={games} setGames={setGames} /> : selectedGame ? (
              <>
                <GameDetail api={API_URL} now={now} offline={offline} watch={watch} key={selectedGame.id} game={selectedGame} saved={saved}
                  offers={normalizePriceOffers(selectedGame.prices)} formatPrice={formatPrice}
                  GameCover={GameCover} updatePrices={updatePrices} updating={updating}
                  cooldown={getRemainingCooldown(selectedGame.id)} />
                <Links key={"links-" + selectedGame.id} api={API_URL} game={selectedGame} revision={updating} />
                <PriceHistorySection key={"history-" + selectedGame.id} game={selectedGame}
                  historyData={historyData} loading={historyLoading} error={historyError}
                  days={historyDays} onDaysChange={setHistoryDays} formatPrice={formatPrice} />
                <section className="cp-related">{games.filter(g=>g.id!==selectedGame.id && g.platform===selectedGame.platform)
                  .sort((a,b)=>Number(b.genre===selectedGame.genre)-Number(a.genre===selectedGame.genre)).slice(0,4)
                  .map(g=><a href={gamePath(g)} onClick={navigate} key={g.id}><GameCover game={g} className="cp-cover"/>{g.name}</a>)}</section>
              </>
            ) : <p role="alert">Este juego ya no está en el catálogo.</p>}
          </main>
        )}
        {route === "/" && <footer className="mt-8 text-center text-sm text-zinc-400">
          <a href="/admin" onClick={navigate}>Administrar enlaces</a>
        </footer>}
      </div>
    </div>
  );
}

export default App;
