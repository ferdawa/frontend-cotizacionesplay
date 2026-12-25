import React from "react";
import { CalendarDays, TrendingDown, Trophy } from "lucide-react";

const chile = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" });
const calendar = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeZone: "UTC" });

export function launch(game, offers, today = chile.format(new Date())) {
  const date = game.releaseDate;
  if (date && date < today) return null;
  if (date === today) return "Se estrena hoy";
  const pre = game.preorder || offers.some(o => /pre[ -]?(venta|order|compra)|reserva disponible/i.test(o.name));
  if (!date) return pre ? "Preventa · Sin fecha" : null;
  return (pre ? "Preventa" : "Estreno") + " · " + calendar.format(new Date(date));
}

export function Comparison({ price, trend, formatPrice }) {
  if (!price || !trend?.average || !trend.days) return null;
  const diff = trend.average - price;
  const percent = Math.round(Math.abs(diff) * 100 / trend.average);
  return <p className={"comparison " + (diff > 0 ? "below" : "")}>
    {diff ? formatPrice(Math.abs(diff)) + (diff > 0 ? " menos" : " más") + " (" + (percent || "<1") + "%)" : "Igual al promedio"}
    <span>Promedio 30 días · {formatPrice(trend.average)}</span>
  </p>;
}

export const sections = [
  { id: "sale", title: "Mayores bajadas", icon: TrendingDown, hint: "Desde la consulta anterior" },
  { id: "low", title: "Mínimos históricos", icon: Trophy, hint: "Igualan o mejoran su récord" },
  { id: "pre", title: "Próximos lanzamientos", icon: CalendarDays, hint: "Estrenos y preventas" },
];

export function MarketNav({ items, category, select, preCount }) {
  return <nav className="market-nav" aria-label="Explorar precios">
    {sections.map(({ id, title, hint, icon: Icon }) => {
      const count = id === "pre" ? preCount : items.filter(item => item[id]).length;
      return <button key={id} aria-pressed={category === id} onClick={() => select(category === id ? "" : id)}>
        <Icon size={22}/><span>{title}<small>{hint}</small></span><b>{count}</b>
      </button>;
    })}
  </nav>;
}
