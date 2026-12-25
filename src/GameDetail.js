import { launch } from "./Market";
import { PriceWatch, isNew } from "./PriceWatch";
import React, { useState } from "react";
import { ExternalLink, Heart, RefreshCw, Share2 } from "lucide-react";

const storeDomains = {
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

export default function GameDetail({ watch, game, offers, saved, formatPrice, GameCover, updatePrices, updating, cooldown }) {
  const [condition, setCondition] = useState("");
  const [seller, setSeller] = useState("");
  const [payment, setPayment] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const favorite = saved.favorites.includes(game.id);
  const visible = offers.filter(offer =>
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
          {launch(game, offers) && <p className="text-sky-300">{launch(game, offers)}</p>}
          {best && <p className="mb-3">Desde <strong className="text-2xl">{formatPrice(best.price)}</strong></p>}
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
      </section>
      <PriceWatch game={game} watch={watch} offer={offers.find(isNew)} formatPrice={formatPrice} />
      <section className="compare">
        <div className="detail-actions">
          <h2 className="text-xl font-bold mr-auto">Precios por tienda</h2>
          <Filter label="Estado" all="Todos los estados" values={offers.map(conditionOf)} value={condition} onChange={setCondition} />
          <Filter label="Vendedor" all="Todos los vendedores" values={offers.map(o => o.seller)} value={seller} onChange={setSeller} />
          <Filter label="Medio de pago" all="Todos los medios" values={offers.map(o => o.paymentMethod)} value={payment} onChange={setPayment} />
        </div>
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
                  <strong className="capitalize">{offer.store || offer.seller}</strong>
                  {offer.seller && offer.seller.toLowerCase() !== offer.store?.toLowerCase() && <small>Vende {offer.seller}</small>}
                  <small>{offer.name}</small>
                </td>
                <td><span className={conditionOf(offer) === "Usado" ? "bg-red-600 text-white rounded px-2" : ""}>{conditionOf(offer)}</span></td>
                <td><strong>{formatPrice(offer.price)}</strong>
                  {offer.price === best.price && <small className="best">Mejor precio</small>}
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
