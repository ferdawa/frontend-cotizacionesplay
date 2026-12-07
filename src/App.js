import React, { useState, useEffect, useCallback } from "react";
import { RefreshCw, TrendingDown, ExternalLink, Clock, AlertCircle } from "lucide-react";
import axios from "axios";
import PriceHistorySection from "./PriceHistorySection";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001";

// Borde de tarjeta de precio según plataforma (sin verde especial para el mas barato)
function platformBorderClass(platform) {
  if (!platform) return "border-zinc-700";
  const p = platform.toUpperCase();
  if (p === "PS5") return "border-zinc-600";
  if (p === "PS4") return "border-[#003791]/60";
  return "border-zinc-700";
}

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
  const [imageUnavailable, setImageUnavailable] = useState(false);

  return (
    <div className={`overflow-hidden rounded ${className}`}>
      {game.image && !imageUnavailable ? (
        <img
          src={game.image}
          alt={game.name}
          className="w-full h-full object-cover"
          onError={() => setImageUnavailable(true)}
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
    if (!entry) return;

    if (Array.isArray(entry.results)) {
      entry.results.forEach((item) => {
        if (typeof item?.price === "number" && item.price > 0) {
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

function App() {
  const [games, setGames] = useState([]);
  const [selectedGame, setSelectedGame] = useState(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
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
      setGames(fetchedGames);

      const initialCooldowns = {};
      fetchedGames.forEach((g) => {
        if (g.nextUpdateAvailable && new Date(g.nextUpdateAvailable) > new Date()) {
          initialCooldowns[g.id] = g.nextUpdateAvailable;
        }
      });
      if (Object.keys(initialCooldowns).length > 0) {
        setCooldowns((prev) => ({ ...initialCooldowns, ...prev }));
      }

      if (fetchedGames.length > 0) {
        setSelectedGame((prev) => prev || fetchedGames[0]);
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
    const params = { limit: 500, order: "asc" };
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

  // Cargar historial al cambiar de juego o rango de días
  useEffect(() => {
    if (!selectedGame?.id) {
      setHistoryData(null);
      return undefined;
    }

    let cancelled = false;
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
  }, [selectedGame?.id, historyDays, fetchGameHistory]);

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

          setSelectedGame(updatedGame);

          // Actualizar en la lista de juegos
          setGames(
            games.map((g) => (g.id === selectedGame.id ? updatedGame : g))
          );

          // Refrescar historial con el nuevo snapshot guardado
          fetchGameHistory(selectedGame.id, historyDays)
            .then((payload) => setHistoryData(payload))
            .catch(() => {});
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

  const getLowestPrice = (prices) => {
    if (!prices || prices.length === 0) return null;
    return prices.reduce((min, p) => (p.price < min.price ? p : min));
  };

  const remainingCooldown = selectedGame
    ? getRemainingCooldown(selectedGame.id)
    : null;
  const hasCooldown = remainingCooldown !== null;
  const priceOffers = selectedGame
    ? normalizePriceOffers(selectedGame.prices)
    : [];
  const lowestPrice = getLowestPrice(priceOffers)?.price ?? null;

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-zinc-300 text-xl">Cargando juegos...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-4">
            CotizacionesPlay
          </h1>
          <p className="text-zinc-400 text-lg">
            Compara precios de videojuegos PS4 y PS5 en Chile
          </p>
        </div>

        {/* Error global */}
        {error && (
          <div className="bg-red-950 border border-red-700 rounded-lg p-4 mb-6 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <p className="text-red-300">{error}</p>
          </div>
        )}

        {/* Selector de juegos */}
        <div className="bg-zinc-900 rounded-xl p-6 mb-8 border border-zinc-800">
          <h2 className="text-xl font-semibold text-white mb-4">
            Selecciona un juego
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {games.map((game) => {
              const gameCooldown = getRemainingCooldown(game.id);
              const isSelected = selectedGame?.id === game.id;

              return (
                <button
                  key={game.id}
                  onClick={() => setSelectedGame(game)}
                  className={`p-3 rounded-lg transition-all relative text-left ${
                    isSelected
                      ? "bg-zinc-700 border-2 border-zinc-400"
                      : "bg-zinc-800 border-2 border-transparent hover:border-zinc-600"
                  }`}
                >
                  {gameCooldown && (
                    <div className="absolute top-2 right-2 bg-orange-600 text-white text-xs px-2 py-1 rounded flex items-center gap-1 z-10">
                      <Clock className="w-3 h-3" />
                      {gameCooldown}
                    </div>
                  )}
                  <GameCover game={game} className="w-full aspect-[2/3] mb-3" />
                  <h3 className="text-white font-semibold text-sm leading-tight mb-2">
                    {game.name}
                  </h3>
                  <PlatformBadge platform={game.platform} />
                </button>
              );
            })}
          </div>
        </div>

        {selectedGame && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Panel lateral con caratula y boton */}
            <div className="lg:col-span-1">
              <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800 sticky top-8">
                {/* Caratula grande con aspect-ratio 2:3 */}
                <GameCover
                  game={selectedGame}
                  className="w-full aspect-[2/3] mb-4 rounded-lg"
                />
                <h2 className="text-xl font-bold text-white mb-1">
                  {selectedGame.name}
                </h2>
                <PlatformBadge platform={selectedGame.platform} className="mb-4" />

                {selectedGame.lastUpdate && (
                  <div className="mb-4 flex items-center gap-2 text-zinc-500 text-xs">
                    <Clock className="w-3 h-3" />
                    <span>
                      Actualizado:{" "}
                      {new Date(selectedGame.lastUpdate).toLocaleTimeString(
                        "es-CL"
                      )}
                    </span>
                  </div>
                )}

                <button
                  onClick={updatePrices}
                  disabled={updating || hasCooldown}
                  className={`w-full py-3 px-4 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all border ${
                    updating || hasCooldown
                      ? "bg-zinc-800 border-zinc-700 cursor-not-allowed text-zinc-500"
                      : "bg-zinc-800 border-zinc-600 hover:bg-zinc-700 hover:border-zinc-500 text-white"
                  }`}
                >
                  <RefreshCw
                    className={`w-4 h-4 ${updating ? "animate-spin" : ""}`}
                  />
                  {updating
                    ? "Actualizando..."
                    : hasCooldown
                    ? `Espera ${remainingCooldown}`
                    : "Actualizar Precios"}
                </button>
              </div>
            </div>

            {/* Comparacion de precios */}
            <div className="lg:col-span-2">
              {priceOffers.length > 0 ? (
                <>
                  <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800 mb-6">
                    <h3 className="text-xl font-bold text-white mb-5">
                      Precios actuales
                    </h3>

                    <div className="space-y-3">
                      {priceOffers.map((priceInfo, idx) => {
                        const isLowest = lowestPrice === priceInfo.price;
                        const isUsed =
                          priceInfo.condition === "used" ||
                          priceInfo.conditionLabel === "Usado";
                        const isRefurbished =
                          !isUsed && priceInfo.condition === "refurbished";

                        const borderClass = platformBorderClass(
                          selectedGame.platform
                        );

                        const cardContent = (
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                {/* Nombre de tienda en azul PlayStation */}
                                <span className="text-lg font-semibold text-[#0070d1] capitalize">
                                  {priceInfo.store}
                                </span>
                                {isLowest && (
                                  <span className="px-2 py-0.5 bg-green-700 text-green-100 text-xs font-semibold rounded flex items-center gap-1">
                                    <TrendingDown className="w-3 h-3" />
                                    Mejor precio
                                  </span>
                                )}
                                {isUsed && (
                                  <span className="px-2 py-0.5 bg-red-600 text-white text-xs font-semibold rounded">
                                    {priceInfo.conditionLabel || "Usado"}
                                  </span>
                                )}
                                {isRefurbished && (
                                  <span className="px-2 py-0.5 bg-amber-600 text-white text-xs font-semibold rounded">
                                    {priceInfo.conditionLabel || "Reacondicionado"}
                                  </span>
                                )}
                              </div>
                              {priceInfo.name && (
                                <p className="text-zinc-400 text-sm leading-snug mb-1 truncate">
                                  {priceInfo.name}
                                </p>
                              )}
                              {priceInfo.seller && (
                                <p className="text-zinc-500 text-xs">
                                  Vendedor: {priceInfo.seller}
                                </p>
                              )}
                              {priceInfo.url && (
                                <span className="inline-flex items-center gap-1 text-zinc-500 group-hover:text-zinc-300 text-xs mt-2 transition-colors">
                                  Ver en tienda
                                  <ExternalLink className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-2xl font-bold text-white">
                                {formatPrice(priceInfo.price)}
                              </p>
                            </div>
                          </div>
                        );

                        const sharedClass = `group p-5 rounded-lg border-2 transition-all duration-150 ${borderClass} bg-zinc-800/60 hover:bg-zinc-700/80 hover:border-zinc-500 hover:scale-[1.01]`;

                        return priceInfo.url ? (
                          <a
                            key={`${priceInfo.store || "store"}-${priceInfo.url || idx}`}
                            href={priceInfo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`block no-underline ${sharedClass}`}
                          >
                            {cardContent}
                          </a>
                        ) : (
                          <div
                            key={`${priceInfo.store || "store"}-${priceInfo.name || idx}`}
                            className={sharedClass}
                          >
                            {cardContent}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Analisis */}
                  {priceOffers.length >= 2 && (
                    <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
                      <h3 className="text-lg font-bold text-white mb-4">
                        Analisis de precios
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-zinc-800 p-4 rounded-lg">
                          <p className="text-zinc-500 text-xs mb-1">
                            Diferencia
                          </p>
                          <p className="text-xl font-bold text-orange-400">
                            {formatPrice(
                              Math.max(...priceOffers.map((p) => p.price)) -
                                Math.min(...priceOffers.map((p) => p.price))
                            )}
                          </p>
                        </div>
                        <div className="bg-zinc-800 p-4 rounded-lg">
                          <p className="text-zinc-500 text-xs mb-1">
                            Ahorro potencial
                          </p>
                          <p className="text-xl font-bold text-green-400">
                            {(
                              ((Math.max(...priceOffers.map((p) => p.price)) -
                                Math.min(...priceOffers.map((p) => p.price))) /
                                Math.max(...priceOffers.map((p) => p.price))) *
                              100
                            ).toFixed(1)}
                            %
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-zinc-900 rounded-xl p-12 border border-zinc-800 text-center">
                  <p className="text-zinc-400 text-lg mb-2">
                    Sin precios disponibles
                  </p>
                  <p className="text-zinc-600 text-sm">
                    Haz clic en "Actualizar Precios" para obtener los precios
                    actuales
                  </p>
                </div>
              )}
            </div>
          </div>

            <PriceHistorySection
              game={selectedGame}
              historyData={historyData}
              loading={historyLoading}
              error={historyError}
              days={historyDays}
              onDaysChange={setHistoryDays}
              formatPrice={formatPrice}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default App;
