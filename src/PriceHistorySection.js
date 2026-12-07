import React, { useMemo, useState } from "react";
import { TrendingDown, TrendingUp, Calendar, ExternalLink } from "lucide-react";

const RANGE_OPTIONS = [
  { label: "7 días", value: 7 },
  { label: "30 días", value: 30 },
  { label: "90 días", value: 90 },
  { label: "Todo", value: null },
];

function toDayKey(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDayLabel(dayKey, options = { day: "numeric", month: "short" }) {
  const [year, month, day] = dayKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("es-CL", options);
}

/**
 * Agrupa registros de historial por día calendario, conservando el mejor precio
 * del día y el mínimo registrado por cada tienda en ese día.
 */
export function aggregateHistoryByDay(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const daysMap = new Map();

  for (const entry of entries) {
    if (!entry || typeof entry.bestPrice !== "number" || entry.bestPrice <= 0) {
      continue;
    }
    const dayKey = toDayKey(entry.recordedAt);
    if (!dayKey) continue;

    if (!daysMap.has(dayKey)) {
      daysMap.set(dayKey, {
        dayKey,
        minPrice: entry.bestPrice,
        bestEntry: entry,
        minNewPrice:
          typeof entry.bestNewPrice === "number" ? entry.bestNewPrice : null,
        storesMap: new Map(),
      });
    }

    const bucket = daysMap.get(dayKey);

    if (entry.bestPrice < bucket.minPrice) {
      bucket.minPrice = entry.bestPrice;
      bucket.bestEntry = entry;
    }

    if (
      typeof entry.bestNewPrice === "number" &&
      (bucket.minNewPrice === null || entry.bestNewPrice < bucket.minNewPrice)
    ) {
      bucket.minNewPrice = entry.bestNewPrice;
    }

    const existingStore = bucket.storesMap.get(entry.store);
    if (!existingStore || entry.bestPrice < existingStore.bestPrice) {
      bucket.storesMap.set(entry.store, entry);
    }
  }

  return Array.from(daysMap.values())
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey))
    .map((bucket) => ({
      dayKey: bucket.dayKey,
      label: formatDayLabel(bucket.dayKey),
      fullLabel: formatDayLabel(bucket.dayKey, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      minPrice: bucket.minPrice,
      minNewPrice: bucket.minNewPrice,
      bestEntry: bucket.bestEntry,
      stores: Array.from(bucket.storesMap.values()).sort(
        (a, b) => a.bestPrice - b.bestPrice
      ),
    }));
}

function DailyPriceChart({ dailyPoints, formatPrice }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (dailyPoints.length === 0) return null;

  const width = 760;
  const height = 240;
  const pad = { top: 20, right: 24, bottom: 36, left: 74 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const prices = dailyPoints.map((d) => d.minPrice);
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);
  const spread = rawMax - rawMin;
  const yPadding = spread > 0 ? Math.round(spread * 0.18) : Math.round(rawMin * 0.1) || 5000;
  const yMin = Math.max(0, rawMin - yPadding);
  const yMax = rawMax + yPadding;
  const yRange = Math.max(1, yMax - yMin);

  const getX = (idx) => {
    if (dailyPoints.length === 1) return pad.left + plotW / 2;
    return pad.left + (idx / (dailyPoints.length - 1)) * plotW;
  };

  const getY = (price) => {
    return pad.top + plotH - ((price - yMin) / yRange) * plotH;
  };

  const coords = dailyPoints.map((point, idx) => ({
    ...point,
    x: getX(idx),
    y: getY(point.minPrice),
  }));

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : null;

  const yTicks = [yMin, yMin + yRange / 2, yMax].map((val) => ({
    value: Math.round(val),
    y: getY(val),
  }));

  const activePoint =
    hoveredIdx !== null && coords[hoveredIdx]
      ? coords[hoveredIdx]
      : coords[coords.length - 1];

  const xLabelStep = Math.max(1, Math.ceil(coords.length / 6));

  return (
    <div className="bg-zinc-950/60 border border-zinc-800 rounded-lg p-4 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-zinc-400">
        <span>
          {activePoint.fullLabel}:{" "}
          <strong className="text-white text-sm">
            {formatPrice(activePoint.minPrice)}
          </strong>{" "}
          en{" "}
          <span className="capitalize text-[#38bdf8] font-medium">
            {activePoint.bestEntry.store}
          </span>
          {activePoint.bestEntry.condition === "used" && (
            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-red-600/80 text-white text-[10px]">
              Usado
            </span>
          )}
        </span>
        <span className="text-zinc-500">
          {dailyPoints.length}{" "}
          {dailyPoints.length === 1 ? "día registrado" : "días registrados"}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible select-none"
        role="img"
        aria-label="Gráfico de evolución diaria de precios"
      >
        <defs>
          <linearGradient id="priceAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={pad.left}
              y1={tick.y}
              x2={width - pad.right}
              y2={tick.y}
              stroke="#27272a"
              strokeDasharray="4 4"
            />
            <text
              x={pad.left - 10}
              y={tick.y + 4}
              textAnchor="end"
              fill="#71717a"
              fontSize="11"
            >
              {formatPrice(tick.value)}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} fill="url(#priceAreaGradient)" />}

        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((pt, idx) => {
          const isActive = activePoint.dayKey === pt.dayKey;
          const showLabel =
            idx === 0 ||
            idx === coords.length - 1 ||
            idx % xLabelStep === 0;

          return (
            <g
              key={pt.dayKey}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 6 : 4}
                fill={isActive ? "#34d399" : "#10b981"}
                stroke="#09090b"
                strokeWidth="2"
              />
              <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
              {showLabel && (
                <text
                  x={pt.x}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#71717a"
                  fontSize="11"
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function PriceHistorySection({
  game,
  historyData,
  loading,
  error,
  days,
  onDaysChange,
  formatPrice,
}) {
  const [selectedStore, setSelectedStore] = useState("all");

  const rawHistory = useMemo(
    () => (Array.isArray(historyData?.history) ? historyData.history : []),
    [historyData]
  );

  const availableStores = useMemo(() => {
    const storesSet = new Set();
    rawHistory.forEach((item) => {
      if (item?.store) storesSet.add(item.store);
    });
    return Array.from(storesSet).sort();
  }, [rawHistory]);

  const activeStore =
    selectedStore === "all" || availableStores.includes(selectedStore)
      ? selectedStore
      : "all";

  const filteredEntries = useMemo(() => {
    if (activeStore === "all") return rawHistory;
    return rawHistory.filter((item) => item.store === activeStore);
  }, [rawHistory, activeStore]);

  const dailyPoints = useMemo(
    () => aggregateHistoryByDay(filteredEntries),
    [filteredEntries]
  );

  const computedStats = useMemo(() => {
    if (filteredEntries.length === 0) return null;

    let lowest = filteredEntries[0];
    let highest = filteredEntries[0];
    let lowestNew = null;

    for (const entry of filteredEntries) {
      if (entry.bestPrice < lowest.bestPrice) lowest = entry;
      if (entry.bestPrice > highest.bestPrice) highest = entry;
      if (
        typeof entry.bestNewPrice === "number" &&
        (!lowestNew || entry.bestNewPrice < lowestNew.bestNewPrice)
      ) {
        lowestNew = entry;
      }
    }

    return {
      lowest,
      highest,
      lowestNew,
      currentBestPrice:
        activeStore === "all"
          ? historyData?.summary?.currentBestPrice ?? null
          : filteredEntries[filteredEntries.length - 1]?.bestPrice ?? null,
    };
  }, [filteredEntries, activeStore, historyData]);

  const dailyDesc = useMemo(() => {
    const reversed = [...dailyPoints].reverse();
    return reversed.map((day, idx) => {
      const prevDay = reversed[idx + 1] || null;
      const delta = prevDay ? day.minPrice - prevDay.minPrice : null;
      return { ...day, delta };
    });
  }, [dailyPoints]);

  return (
    <section
      aria-label={`Historial de precios de ${game.name}`}
      className="bg-zinc-900 rounded-xl p-6 border border-zinc-800 mt-8"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0070d1]" />
            Historial de precios
          </h3>
          <p className="text-zinc-400 text-sm mt-1">
            Evolución por día para {game.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {RANGE_OPTIONS.map((option) => {
            const isActive = days === option.value;
            return (
              <button
                key={option.label}
                type="button"
                onClick={() => onDaysChange(option.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                  isActive
                    ? "bg-[#0070d1] border-[#0070d1] text-white"
                    : "bg-zinc-800 border-zinc-700 text-zinc-300 hover:border-zinc-500"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {availableStores.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <button
            type="button"
            onClick={() => setSelectedStore("all")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              activeStore === "all"
                ? "bg-zinc-200 text-zinc-900"
                : "bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
          >
            Todas las tiendas
          </button>
          {availableStores.map((storeName) => (
            <button
              key={storeName}
              type="button"
              onClick={() => setSelectedStore(storeName)}
              className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
                activeStore === storeName
                  ? "bg-zinc-200 text-zinc-900"
                  : "bg-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {storeName}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-zinc-400 text-sm">
          Cargando historial de precios...
        </div>
      ) : error ? (
        <div className="py-6 text-center text-red-400 text-sm">{error}</div>
      ) : dailyPoints.length === 0 ? (
        <div className="py-10 text-center bg-zinc-950/50 rounded-lg border border-zinc-800/80">
          <p className="text-zinc-400 text-sm">
            Aún no hay historial registrado para este período.
          </p>
          <p className="text-zinc-600 text-xs mt-1">
            Cada actualización diaria irá guardando el precio por tienda aquí.
          </p>
        </div>
      ) : (
        <>
          {computedStats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              <div className="bg-zinc-800/70 p-4 rounded-lg border border-zinc-800">
                <p className="text-zinc-500 text-xs mb-1">Mínimo histórico</p>
                <p className="text-lg font-bold text-green-400">
                  {formatPrice(computedStats.lowest.bestPrice)}
                </p>
                <p className="text-zinc-400 text-xs capitalize mt-1">
                  {computedStats.lowest.store} ·{" "}
                  {new Date(computedStats.lowest.recordedAt).toLocaleDateString(
                    "es-CL"
                  )}
                </p>
              </div>

              <div className="bg-zinc-800/70 p-4 rounded-lg border border-zinc-800">
                <p className="text-zinc-500 text-xs mb-1">Mínimo nuevo</p>
                <p className="text-lg font-bold text-sky-400">
                  {computedStats.lowestNew
                    ? formatPrice(computedStats.lowestNew.bestNewPrice)
                    : "—"}
                </p>
                <p className="text-zinc-400 text-xs capitalize mt-1">
                  {computedStats.lowestNew
                    ? `${computedStats.lowestNew.store} · ${new Date(
                        computedStats.lowestNew.recordedAt
                      ).toLocaleDateString("es-CL")}`
                    : "Sin registros nuevos"}
                </p>
              </div>

              <div className="bg-zinc-800/70 p-4 rounded-lg border border-zinc-800">
                <p className="text-zinc-500 text-xs mb-1">Máximo histórico</p>
                <p className="text-lg font-bold text-orange-400">
                  {formatPrice(computedStats.highest.bestPrice)}
                </p>
                <p className="text-zinc-400 text-xs capitalize mt-1">
                  {computedStats.highest.store} ·{" "}
                  {new Date(
                    computedStats.highest.recordedAt
                  ).toLocaleDateString("es-CL")}
                </p>
              </div>

              <div className="bg-zinc-800/70 p-4 rounded-lg border border-zinc-800">
                <p className="text-zinc-500 text-xs mb-1">Mejor actual</p>
                <p className="text-lg font-bold text-white">
                  {computedStats.currentBestPrice !== null
                    ? formatPrice(computedStats.currentBestPrice)
                    : "—"}
                </p>
                <p className="text-zinc-500 text-xs mt-1">
                  {filteredEntries.length}{" "}
                  {filteredEntries.length === 1 ? "registro" : "registros"}
                </p>
              </div>
            </div>
          )}

          <DailyPriceChart dailyPoints={dailyPoints} formatPrice={formatPrice} />

          <div className="space-y-2.5">
            {dailyDesc.map((day) => (
              <div
                key={day.dayKey}
                className="bg-zinc-800/40 border border-zinc-800 rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {day.fullLabel}
                    </span>
                    <span className="text-xs font-medium text-[#38bdf8] capitalize">
                      {day.bestEntry.store}
                    </span>
                    {day.bestEntry.condition === "used" && (
                      <span className="px-1.5 py-0.5 bg-red-600 text-white text-[10px] font-semibold rounded">
                        Usado
                      </span>
                    )}
                    {day.delta !== null && day.delta !== 0 && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          day.delta < 0 ? "text-green-400" : "text-red-400"
                        }`}
                      >
                        {day.delta < 0 ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : (
                          <TrendingUp className="w-3 h-3" />
                        )}
                        {day.delta < 0 ? "-" : "+"}
                        {formatPrice(Math.abs(day.delta))}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 mt-2">
                    {day.stores.map((s) => (
                      <span
                        key={`${day.dayKey}-${s.store}`}
                        className="text-xs text-zinc-400 bg-zinc-900/90 border border-zinc-700/70 px-2 py-0.5 rounded capitalize"
                      >
                        {s.store}:{" "}
                        <strong className="text-zinc-200">
                          {formatPrice(s.bestPrice)}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-lg font-bold text-white">
                    {formatPrice(day.minPrice)}
                  </span>
                  {day.bestEntry.bestOfferUrl && (
                    <a
                      href={day.bestEntry.bestOfferUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-400 hover:text-white transition-colors"
                      title="Ver oferta"
                      aria-label={`Ver oferta de ${day.bestEntry.store}`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
