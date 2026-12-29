import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";

const pref = "cotizacionesplay.notificaciones";


export function nextAlerts(items, previous) {
  const alerts = [], seen = {};
  for (const { game, offer, target, favorite } of items) {
    if (!target && !favorite) continue;
    const id = game.alertKey || game.id;
    const last = previous[id];
    if (!offer) {
      if (last) seen[id] = last;
      continue;
    }
    const price = offer.price;
    const reached = !!target && price <= target;
    const drop = last && price < last.price;
    if ((reached && (!last?.reached || drop)) || (favorite && drop)) {
      alerts.push({ game, offer, reached });
    }
    seen[id] = { price, reached };
  }
  return { alerts, seen };
}

async function notify({ game, offer, reached }) {
  const title = (reached ? "Objetivo alcanzado" : "Bajó de precio") + " · " + game.name;
  const options = {
    body: game.platform + (offer.format === "digital" ? " Digital" : " Físico") + (offer.fx ? " ≈ $" : " · $") + offer.price.toLocaleString("es-CL") + " en " + (offer.store === "psstore" ? "PlayStation Store" : offer.store),
    tag: "game-" + (game.alertKey || game.id), icon: "/play-192.png", data: { id: game.id }
  };
  const registration = await navigator.serviceWorker?.getRegistration?.();
  if (registration?.active && registration.showNotification) await registration.showNotification(title, options);
  else {
    const notice = new Notification(title, options);
    notice.onclick = () => { window.location.assign("/juego/" + game.id); notice.close(); };
  }
}

export function useNotifications(games, favorites, targets, getOffer, offline, userId) {
  const cache=pref+".precios"+(userId?"."+userId:"");
  const available = typeof Notification !== "undefined" && window.isSecureContext;
  const [enabled, setEnabled] = useState(() => {
    try { return !!available && Notification.permission === "granted" && localStorage.getItem(pref) === "on"; }
    catch { return false; }
  });
  const [error, setError] = useState("");
  async function toggle() {
    try {
      if (!enabled && await Notification.requestPermission() !== "granted") {
        setError("Para recibir avisos, permite las notificaciones en tu navegador.");
        return;
      }
      localStorage.setItem(pref, enabled ? "off" : "on");
      if (enabled) localStorage.removeItem(cache);
      setError("");
      setEnabled(!enabled);
    } catch { setError("Este navegador no pudo cambiar los avisos."); }
  }
  useEffect(() => {
    if (!enabled || offline || !games.length || document.hidden) return;
    try {
      if (localStorage.getItem(pref) !== "on") return;
      const items = games.flatMap(game => [false].map(digital => {
        const alertKey = digital ? "digital-" + game.id : game.id;
        return { game: { ...game, alertKey }, offer: getOffer(game, digital),
          target: targets[alertKey], favorite: favorites.includes(game.id) };
      }));
      const { alerts, seen } = nextAlerts(items, JSON.parse(localStorage.getItem(cache) || "{}") || {});
      localStorage.setItem(cache, JSON.stringify(seen));
      for (const item of alerts) notify(item).catch(() => setError("No se pudo mostrar el aviso. Revisa los permisos del navegador."));
    } catch { setError("No se pudieron guardar las preferencias de avisos."); }
  }, [enabled, offline, games, favorites, targets, getOffer, cache]);
  return { enabled, toggle, available, error };
}

export function NoticeControls({ settings }) {
  if (!settings?.available) return <p className="text-sm text-zinc-400">Los avisos de precio se muestran dentro de la página en este navegador.</p>;
  return <div className="notice-options">
    <button type="button" onClick={settings.toggle} aria-pressed={settings.enabled}>
      <Bell size={16}/>{settings.enabled ? "Desactivar notificaciones" : "Activar notificaciones"}
    </button>
    <p>Avisos por objetivos alcanzados y bajadas en favoritos. Solo copias nuevas. Se revisan al abrir y cada 5 minutos con la página visible.</p>
    {settings.error && <p role="alert">{settings.error}</p>}
  </div>;
}
