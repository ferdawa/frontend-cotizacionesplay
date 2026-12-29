import React, { useState, useEffect } from "react";
import { NoticeControls } from "./Notifications";
import { Comparison } from "./Market";
import { Bell } from "lucide-react";

const key = "cotizacionesplay.alertas";

function readTargets() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

export function isNew(offer) {
  return offer && (!offer.condition || offer.condition === "new") &&
    (!offer.conditionLabel || offer.conditionLabel === "Nuevo");
}

export function rating(price, trend) {
  if (!price || !(trend?.days >= 3) || !trend.average) return null;
  if (price <= trend.historicalLow) return ["Mínimo histórico", "text-emerald-300"];
  if (price <= trend.average * 0.85) return ["Excelente precio", "text-sky-300"];
  if (price >= trend.average * 1.1) return ["Precio elevado", "text-red-300"];
  return ["Precio habitual", "text-amber-200"];
}

export function useTargets() {
  const [targets, setTargets] = useState(readTargets);
  const [error, setError] = useState(false);
  useEffect(() => {
    function sync(event) {
      if (!event.key || event.key === key) setTargets(readTargets());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function save(id, price) {
    const next = { ...readTargets() };
    if (price) next[id] = price;
    else delete next[id];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setTargets(next);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return { targets, save, error };
}

export function PriceWatch({ game, watch, offer, formatPrice, digital = false }) {
  const keyId = digital ? "digital-" + game.id : game.id;
  const target = watch.targets[keyId];
  const [amount, setAmount] = useState("");
  const [byMail,setByMail]=useState(false);
  const enabled=!!watch.mailIds?.includes(game.id);
  const account=watch.account;
  useEffect(()=>{setByMail(enabled);setAmount("");},[enabled,account?.user?.id,game.id]);
  const trend = digital ? null : game.priceTrend;
  const label = rating(offer?.price, trend);
  return (
    <section className="watch">
      <div>
        <h2>{digital ? "Precio digital" : "Precio nuevo físico"} {offer && (offer.fx ? "≈ " : "· ") + formatPrice(offer.price)}</h2>
        <Comparison price={offer?.price} trend={trend} formatPrice={formatPrice}/>
        {label ? <>
          <strong className={label[1]}>{label[0]}</strong>
          <p>Calculado con los mínimos diarios de {trend.days} días con datos previos.</p>
        </> : <p>{digital ? "La alerta digital usa el equivalente en CLP y puede variar con el dólar." : offer ? "Historial insuficiente para evaluar el precio." : "Sin ofertas nuevas disponibles."}</p>}
      </div>
      <div>
        <h2><Bell size={17} /> Alerta de precio {target && "· " + formatPrice(target)}</h2>
        {watch.canMail && !target && <label className="cp-mail-choice">
          <input type="checkbox" checked={byMail} onChange={e=>setByMail(e.target.checked)}/> Recibir alerta por correo
        </label>}
        <form onSubmit={async event => {
          event.preventDefault();
          const result=watch.save(keyId,Number(amount),target?enabled:byMail);
          if(!result || await result)setAmount("");
        }}>
          <input aria-label="Precio objetivo en pesos" placeholder="Objetivo en CLP" required
            inputMode="numeric" pattern="[1-9][0-9]*" maxLength={9} value={amount}
            onChange={event => setAmount(event.target.value.replace(/\D/g, ""))} />
          <button>{target ? "Cambiar" : "Crear alerta"}</button>
          {target && <button type="button" onClick={() => watch.save(keyId, null)}>Eliminar</button>}
        </form>
        {watch.canMail && target && <label className="cp-mail-choice">
          <input type="checkbox" checked={enabled} disabled={account.busy} onChange={e=>watch.save(keyId,target,e.target.checked)}/> Recibir alerta por correo
        </label>}
        {account && !watch.canMail && <button className="home-link mt-3" onClick={account.show}>
          {!account.user?"Iniciar sesión para recibir alertas por correo":account.mailAvailable?"Confirmar correo para activar alertas":"Correo aún no disponible"}
        </button>}
        {enabled && <p>Te avisaremos a {account.user.email} cuando una copia nueva alcance tu objetivo. Se revisa al actualizar precios, incluso si cierras la página.</p>}
        <p>Aviso en este navegador al abrir la página y cada 5 minutos mientras esté visible. Solo juegos nuevos.</p>
        <NoticeControls settings={watch.notifications}/>
        {watch.error && <p role="alert">El navegador no pudo guardar el cambio.</p>}
      </div>
    </section>
  );
}
