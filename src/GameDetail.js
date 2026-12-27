import { Advice, Verification } from "./Intelligence";
import { launch } from "./Market";
import { PriceWatch, isNew } from "./PriceWatch";
import React, { useState } from "react";
import { ExternalLink, Heart, RefreshCw, Share2 } from "lucide-react";

const storeDomains = {
  psstore: "store.playstation.com", abc: "www.abc.cl", lider: "www.lider.cl", pcfactory: "www.pcfactory.cl", spdigital: "www.spdigital.cl",
  mercadolibre: "www.mercadolibre.cl",
  mathogames: "www.mathogames.cl", yoshigame: "yoshigame.cl", fixgames: "fixgames.cl",
  sniper: "sniper.cl", "8bits": "www.8-bits.cl", bestmart: "www.bestmart.cl",
  falabella: "www.falabella.com", paris: "www.paris.cl",
  todojuegos: "www.todojuegos.cl", weplay: "www.weplay.cl",
};

function conditionOf(offer) {
  return offer.conditionLabel || ({
    used: "Usado", refurbished: "Reacondicionado"
  })[offer.condition] || "Nuevo";
}

export default function GameDetail({ now, offline, watch, game, offers, saved, formatPrice, GameCover, updatePrices, updating, cooldown }) {
  const [format, setFormat] = useState("");
  const [digitalAlert, setDigitalAlert] = useState(false);
  const physical = offers.find(o => o.format !== "digital" && isNew(o));
  const digital = offers.find(o => o.format === "digital" && isNew(o));
  const ps = game.prices?.find(p => p.store === "psstore")?.results?.[0];
  const [condition, setCondition] = useState("");
  const [seller, setSeller] = useState("");
  const [payment, setPayment] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const favorite = saved.favorites.includes(game.id);
  const visible = offers.filter(offer =>
    (!format || (offer.format === "digital" ? "Digital" : "Físico") === format) &&
    (!condition || conditionOf(offer) === condition) &&
    (!seller || offer.seller === seller) &&
    (!payment || offer.paymentMethod === payment)
  );
  const best = visible[0];

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: game.name, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage("Enlace copiado");
      }
    } catch (error) {
      if (error.name !== "AbortError") setShareMessage(window.location.href);
    }
  }

  return (
    <>
      <section className="game-heading">
        <GameCover game={game} className="aspect-[2/3]" />
        <div>
          <span className="text-sky-300 font-semibold">{game.platform}</span>
          <h1>{game.name}</h1>
          <dl>{[["Género",game.genre],["Desarrollador",game.developer],["Estreno",game.releaseDate?.split("-").reverse().join("/")],["Edición",game.edition]].map(([label,value])=>value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {launch(game, offers) && <p className="text-sky-300">{launch(game, offers)}</p>}
          {best && <p className="mb-3">Desde <strong className="text-2xl">{best.fx && "≈ "}{formatPrice(best.price)}</strong></p>}
          {game.lastUpdate && <p className="text-sm text-zinc-400">Actualizado el {new Date(game.lastUpdate).toLocaleString("es-CL")}</p>}
          <div className="detail-actions">
            <button onClick={updatePrices} disabled={updating || !!cooldown}>
              <RefreshCw size={16} className={updating ? "animate-spin" : ""} />
              {updating ? "Actualizando…" : cooldown ? "Espera " + cooldown : "Actualizar precios"}
            </button>
            <button aria-pressed={favorite} onClick={() => saved.toggleFavorite(game.id)}>
              <Heart size={16} fill={favorite ? "currentColor" : "none"} /> Favorito
            </button>
            <button onClick={share}><Share2 size={16} /> Compartir</button>
          </div>
          <span role="status" className="break-all">{shareMessage}</span>
        </div>
      <section className="cp-deals" aria-label="Físico frente a digital">
        <h2 className="font-bold text-xl mb-3">Comparar formatos · nuevos</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {[["Físico", physical], ["Digital", digital]].map(([title, item]) =>
            <div className="rounded-xl border border-zinc-700 p-4 bg-zinc-900" key={title}>
              <h3 className="text-sm text-sky-300">{title}</h3>
              <strong className="block my-1 text-xl">{item ? (item.fx ? "≈ " : "") + formatPrice(item.price) : "Sin precio en CLP"}</strong>
              {item && <span>{item.seller || item.store}</span>}
              {item?.originalUSD && <span> · US${item.originalUSD.toFixed(2)}</span>}
              {title === "Digital" && ps?.originalUSD && !ps.price && <a className="text-sky-300" href={ps.url} target="_blank" rel="noreferrer">Ver en PlayStation Store · US${ps.originalUSD.toFixed(2)}</a>}
            </div>)}
        </div>
        {physical && digital && <p className="text-emerald-300 my-3">{physical.price === digital.price ? "Mismo precio en ambos formatos" :
          (digital.price < physical.price ? "Digital" : "Físico") + " cuesta " + (digital.fx ? "aproximadamente " : "") + formatPrice(Math.abs(physical.price - digital.price)) + " menos"}</p>}
        {ps?.fx && <p className="text-xs text-zinc-400 my-2">Conversión referencial de Frankfurter · 1 USD ≈ {ps.fx.rate.toLocaleString("es-CL")} CLP · {ps.fx.date}. El cobro final puede variar.</p>}
        <p className="text-xs text-zinc-400 my-2">El formato físico se presume en tiendas minoristas cuando la publicación no indica formato digital. Confirma la ficha antes de comprar.</p>
        <label className="block mt-4">Formato de alerta
          <select className="ml-2 bg-zinc-800 rounded-lg p-2" value={digitalAlert ? "digital" : "physical"} onChange={e => setDigitalAlert(e.target.value === "digital")}>
            <option value="physical">Físico</option><option value="digital">Digital</option>
          </select>
        </label>
      </section>
      </section>
      <Advice offer={physical} {...{game,now,offline,formatPrice}}/>
      <PriceWatch key={String(digitalAlert)} game={game} watch={watch} digital={digitalAlert} offer={digitalAlert ? digital : physical} formatPrice={formatPrice} />
      <section className="compare">
        <div className="detail-actions">
          <h2 className="text-xl font-bold mr-auto">Precios por tienda</h2>
          <Filter label="Formato" all="Todos los formatos" values={offers.map(o => o.format === "digital" ? "Digital" : "Físico")} value={format} onChange={setFormat} />
          <Filter label="Estado" all="Todos los estados" values={offers.map(conditionOf)} value={condition} onChange={setCondition} />
          <Filter label="Vendedor" all="Todos los vendedores" values={offers.map(o => o.seller)} value={seller} onChange={setSeller} />
          <Filter label="Medio de pago" all="Todos los medios" values={offers.map(o => o.paymentMethod)} value={payment} onChange={setPayment} />
        </div>
        <p className="cp-note mb-3">La hora indica cuándo se consultó cada oferta en Chile. Stock informado significa que la tienda señaló disponibilidad hace menos de 24 horas. Confirma el precio final y el despacho en la tienda.</p>
        {best ? (
          <table aria-label="Comparación de precios">
            <thead><tr><th>Tienda y vendedor</th><th>Estado</th><th>Precio (CLP)</th><th>Enlace</th></tr></thead>
            <tbody>{visible.map((offer, index) => (
              <tr key={index}>
                <td>
                  {storeDomains[offer.store] && (
                    <img src={"https://" + storeDomains[offer.store] + "/favicon.ico"}
                      alt="" width="18" height="18" className="inline-block mr-2"
                      referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />
                  )}
                  <strong className="capitalize">{offer.store === "psstore" ? "PlayStation Store" : offer.store || offer.seller}</strong>
                  {offer.store !== "psstore" && offer.seller && offer.seller.toLowerCase() !== offer.store?.toLowerCase() && <small>Vende {offer.seller}</small>}
                  <small>{offer.name}</small>
                  <Verification {...{offer,now,offline}}/>
                  {offer.verifiedAt && <small>{new Date(offer.verifiedAt).toLocaleString("es-CL",{timeZone:"America/Santiago"})} · Chile</small>}
                </td>
                <td><small>{offer.format === "digital" ? "Digital" : "Físico"}</small><span className={conditionOf(offer) === "Usado" ? "bg-red-600 text-white rounded px-2" : ""}>{conditionOf(offer)}</span></td>
                <td><strong>{offer.fx && "≈ "}{formatPrice(offer.price)}</strong>
                  {offer.originalUSD && <small>US$ {offer.originalUSD.toFixed(2)}</small>}
                  {offer.price === best.price && <small className="best">Mejor precio</small>}
                  {offer.price > best.price && <small>+{formatPrice(offer.price-best.price)} sobre el mínimo</small>}
                  {offer.normalPrice > offer.price && <small>Normal <del>{formatPrice(offer.normalPrice)}</del> · −{Math.round(100*(1-offer.price/offer.normalPrice))}%</small>}
                  {offer.cardPrice && <small>Tarjeta {formatPrice(offer.cardPrice)}</small>}
                  {offer.transferPrice && <small>Transferencia {formatPrice(offer.transferPrice)}</small>}
                  {offer.paymentMethod && <small>{offer.paymentMethod}</small>}
                </td>
                <td>{offer.url && <a href={offer.url} target="_blank" rel="noopener noreferrer">Ver tienda <ExternalLink size={14} /></a>}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="my-6">{offers.length ? "Sin ofertas para estos filtros." : "Actualiza los precios para consultar las tiendas."}</p>}
      </section>
    </>
  );
}

function Filter({ label, all, values, value, onChange }) {
  const options = [...new Set(values.filter(Boolean))];
  if (!options.length && !value) return null;
  return (
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{all}</option>
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  );
}
