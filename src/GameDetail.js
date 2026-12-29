import { Advice, Verification } from "./Intelligence";
import { launch } from "./Market";
import { PriceWatch, isNew } from "./PriceWatch";
import React, { useState } from "react";
import { ExternalLink, Heart, RefreshCw, Share2 } from "lucide-react";

const storeDomains = {
  ripley:"simple.ripley.cl",hites:"www.hites.com", abc: "www.abc.cl", lider: "www.lider.cl", pcfactory: "www.pcfactory.cl", spdigital: "www.spdigital.cl",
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

export function provenance(offer,platform){
  const market=["mercadolibre","falabella","paris","abc","lider","hites","ripley"].includes(offer.store);
  const norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
  const external=market && offer.seller && norm(offer.seller)!==norm(offer.store);
  const seller=external?"Vendedor externo":market?"Marketplace · confirmar vendedor":"Tienda";
  const name=offer.name||"";
  const region=/\b(japan|jap[oó]n|japon[eé]s)\b/i.test(name)?"Importación · Japón":
    /\b(europe[oa]|europa|eur|eu|pal)\b/i.test(name)?"Edición europea":
    /\b(usa|ntsc|am[eé]rica|latam)\b|\(US\)/i.test(name)?"Edición americana":
    /importad[oa]|importación/i.test(name)?"Importación":"";
  const media=platform?.includes("Switch")?(/\bcartucho\b/i.test(name)?"Cartucho indicado":"Cartucho por confirmar"):"Físico";
  return {seller,region,media};
}

function Report({api,id,offer}){
  const [state,setState]=useState("");
  async function submit(e){
    e.preventDefault();
    const reason=e.currentTarget.elements.reason.value;
    setState("Enviando…");
    try{
      const result=await fetch(api+"/api/games/"+id+"/report",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({store:offer.store,url:offer.url,reason})});
      setState(result.ok?"Reporte recibido":"Revisa si la oferta sigue disponible.");
    }catch{setState("No se pudo enviar.");}
  }
  return <details className="offer-report"><summary>Reportar</summary>
    {state!=="Reporte recibido" && <form onSubmit={submit}>
      <select name="reason" aria-label={"Motivo del reporte en "+offer.store} required defaultValue="">
        <option value="" disabled>Elige un motivo</option>
        {["Precio incorrecto","Sin stock","Enlace roto","Otro juego o edición","Es digital","Estado incorrecto"].map(s=><option key={s}>{s}</option>)}
      </select>
      <button type="submit" disabled={state==="Enviando…"}>Enviar reporte</button>
    </form>}
    <small role="status">{state}</small>
  </details>;
}

export default function GameDetail({ api,now, offline, watch, game, offers, saved, formatPrice, GameCover, updatePrices, updating, cooldown }) {
  const physical = offers.find(isNew);
  const [condition, setCondition] = useState("");
  const [seller, setSeller] = useState("");
  const [channel,setChannel]=useState("");
  const [payment, setPayment] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const favorite = saved.favorites.includes(game.id);
  const visible = offers.filter(offer =>
    (!condition || conditionOf(offer) === condition) &&
    (!seller || offer.seller === seller) &&
    (!channel || provenance(offer,game.platform).seller===channel) &&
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
          <dl>{[["Género",game.genre],["Desarrollador",game.developer],["Estreno",game.releaseDate?.split("-").reverse().join("/")],["Agregado",game.firstSeen && new Date(game.firstSeen).toLocaleDateString("es-CL")]].map(([label,value])=>value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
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
      <section className="cp-deals">
        <h2 className="text-xl font-bold">Ficha técnica</h2>
        <dl>{[["Plataforma",game.platform],["Formato",game.platform==="Nintendo Switch 2"?"Físico · verifica que sea cartucho completo. Se excluyen las Game-Key Cards identificadas.":"Físico"],["Edición",game.edition||"Según publicación"],["Jugadores",game.players],["Idiomas",game.languages],["Editor",game.publisher],["Clasificación",game.rating],["Tiendas con precio",String(new Set(offers.map(o=>o.store)).size)]].map(([k,v])=>v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {game.source && <a className="home-link" href={"/tienda/"+game.source}>Datos según tienda · {game.source}</a>}
      </section>
      </section>
      <Advice offer={physical} {...{game,now,offline,formatPrice}}/>
      <PriceWatch game={game} watch={watch} offer={physical} formatPrice={formatPrice} />
      <section className="compare">
        <div className="detail-actions">
          <h2 className="text-xl font-bold mr-auto">Precios por tienda</h2>
          <Filter label="Estado" all="Todos los estados" values={offers.map(conditionOf)} value={condition} onChange={setCondition} />
          <Filter label="Canal" all="Todos los canales" values={offers.map(o=>provenance(o,game.platform).seller)} value={channel} onChange={setChannel}/>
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
                  <a className="store-link capitalize" href={"/tienda/"+offer.store?.toLowerCase()}>{offer.store || offer.seller}</a>
                  {offer.store !== "psstore" && offer.seller && offer.seller.toLowerCase() !== offer.store?.toLowerCase() && <small>Vende {offer.seller}</small>}
                  <small>{provenance(offer,game.platform).seller}</small>
                  <small>{offer.name}</small>
                  <Verification {...{offer,now,offline}}/>
                  {offer.verifiedAt && <small>{new Date(offer.verifiedAt).toLocaleString("es-CL",{timeZone:"America/Santiago"})} · Chile</small>}
                </td>
                <td><small>{provenance(offer,game.platform).media}</small><small>{provenance(offer,game.platform).region}</small><span className={conditionOf(offer) === "Usado" ? "bg-red-600 text-white rounded px-2" : ""}>{conditionOf(offer)}</span></td>
                <td><strong>{offer.fx && "≈ "}{formatPrice(offer.price)}</strong>
                  {offer.originalUSD && <small>US$ {offer.originalUSD.toFixed(2)}</small>}
                  {offer.price === best.price && <small className="best">Mejor precio</small>}
                  {offer.price > best.price && <small>+{formatPrice(offer.price-best.price)} sobre el mínimo</small>}
                  {offer.normalPrice > offer.price && <small>Normal <del>{formatPrice(offer.normalPrice)}</del> · −{Math.round(100*(1-offer.price/offer.normalPrice))}%</small>}
                  {offer.cardPrice && <small>Tarjeta {formatPrice(offer.cardPrice)}</small>}
                  {offer.transferPrice && <small>Transferencia {formatPrice(offer.transferPrice)}</small>}
                  {offer.paymentMethod && <small>{offer.paymentMethod}</small>}
                </td>
                <td>{offer.url && <a href={offer.url} target="_blank" rel="noopener noreferrer">Ver tienda <ExternalLink size={14} /></a>}{offer.url && !offline && <Report key={offer.url} api={api} id={game.id} offer={offer}/>}</td>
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
