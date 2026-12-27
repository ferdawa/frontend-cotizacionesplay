import React, { useRef } from "react";
import { gamePath } from "./seo";
import { isNew } from "./PriceWatch";

const zone = { timeZone: "America/Santiago" };
const chile = new Intl.DateTimeFormat("sv-SE",zone);
const stamp = new Intl.DateTimeFormat("es-CL",{...zone,dateStyle:"short",timeStyle:"short"});
const hour = 3600000;

export function freshness(offer,now=Date.now(),offline=false) {
  const time = new Date(offer?.verifiedAt || 0).getTime();
  if (offline) return {label:"Copia sin conexión"};
  if (!time || time>now) return {label:"Sin verificación reciente"};
  const age = now-time;
  const recent = age<24*hour;
  const today = chile.format(now)===chile.format(time);
  const elapsed = age<60000 ? "menos de 1 min" : age<hour ? Math.floor(age/60000)+" min" : age<48*hour ?
    Math.floor(age/hour)+" h" : Math.floor(age/(24*hour))+" días";
  const stock = offer.availability==="stock" && recent;
  return {recent,today,stock,date:stamp.format(time),label:(recent?"Hace ":"Revisar · hace ")+elapsed};
}

export function evaluatePrice(game,offer,now=Date.now(),offline=false) {
  const trend=game.priceTrend;
  const check=freshness(offer,now,offline);
  if (!offer || !isNew(offer) || offer.format==="digital" || !(offer.price>0))
    return {title:"Sin precio físico nuevo",reason:"Se necesitan ofertas comparables."};
  if (!check.recent) return {title:"Actualizar primero",reason:"Consulta de nuevo el precio antes de decidir."};
  if (!(trend?.days>=3 && trend.average>0)) return {title:"Faltan datos",reason:"Se requieren al menos tres días con precios previos."};
  const saving=trend.average-offer.price;
  const rate=saving/trend.average;
  const title=rate>=0.10?"Buen momento para comprar":rate<=-0.10?"Conviene esperar":"Precio habitual";
  const percent=Math.round(Math.abs(rate)*1000)/10;
  const reason=saving ? percent.toLocaleString("es-CL")+"% "+(saving>0?"por debajo":"por encima")+" del promedio." : "Coincide con el promedio.";
  return {title,reason,saving,rate,ranked:check.today && rate>=0.01};
}

export function Verification({offer,now,offline}) {
  const check=freshness(offer,now,offline);
  return <small className="intel-verified" title={check.date}>
    <i data-level={check.stock?"stock":check.recent?"recent":"old"}/>{check.label}
    {" · "}{check.stock?"Stock informado":"Confirmar stock"}
  </small>;
}

export function Advice({game,offer,now,offline,formatPrice}) {
  const info=evaluatePrice(game,offer,now,offline);
  return <section className="intel-advice">
    <div><small>Físico nuevo</small><h2>{info.title}</h2>
      <p>{offer && formatPrice(offer.price)+" · "}{info.reason}</p>
      {offer && <Verification {...{offer,now,offline}}/>}</div>
    <div>{info.rate!=null && <p>Promedio de mínimos · {formatPrice(game.priceTrend.average)} en {game.priceTrend.days} días con datos</p>}
      <details><summary>Cómo se calcula</summary>
        Usamos los mínimos diarios previos de los últimos 30 días. Con una diferencia de al menos 10% sugerimos comprar por debajo del promedio o esperar por encima. Exigimos una consulta de menos de 24 horas. Los precios futuros pueden variar.
      </details>
    </div>
  </section>;
}

export function CompareBar({games,normalize,formatPrice,navigate,clear,toggle,now,offline,GameCover}) {
  const dialog=useRef(null);
  if(!games.length) return null;
  const entries=games.map(game=>{
    const offers=normalize(game.prices).filter(isNew);
    const physical=offers.find(o=>o.format!=="digital");
    const digital=offers.find(o=>o.format==="digital");
    const advice=evaluatePrice(game,physical,now,offline);
    return {game,physical,digital,advice,stores:new Set(offers.map(o=>o.store).filter(Boolean)).size};
  });
  const money=value=>value?formatPrice(value):"—";
  const price=offer=>offer?<><b>{offer.fx?"≈ ":""}{money(offer.price)}</b><small>{offer.seller||offer.store}</small>
    <Verification {...{offer,now,offline}}/></>:"Sin oferta";
  const rows=[
    ["Físico nuevo",e=>price(e.physical)],["Digital",e=>price(e.digital)],
    ["Tiendas con ofertas nuevas",e=>e.stores],["Promedio físico · 30 días",e=>money(e.game.priceTrend?.average)],
    ["Mínimo físico previo",e=>money(e.game.priceTrend?.historicalLow)],
    ["Consejo · físico",e=><><b>{e.advice.title}</b><small>{e.advice.reason}</small></>],
    ["Género",e=>e.game.genre||"—"],["Estudio",e=>e.game.developer||"—"],
    ["Estreno",e=>e.game.releaseDate?.split("-").reverse().join("/")||"—"]
  ];
  return <>
    <div className="intel-bar">
      <span aria-live="polite">{games.length}/4 · {games.length===1?"Elige otro juego":"Juegos seleccionados"}</span>
      <button onClick={clear}>Limpiar</button>
      <button className="cp-blue" disabled={games.length<2} onClick={()=>dialog.current.showModal()}>Comparar</button>
    </div>
    <dialog className="intel-dialog" aria-label="Comparador de juegos" ref={dialog}>
      <div><h2>Comparar juegos</h2><button onClick={()=>dialog.current.close()}>Cerrar ✕</button></div>
      <div className="intel-scroll" tabIndex={0}>
        <table><thead><tr><th>Juego</th>{games.map(g=><th key={g.id}>
          <a href={gamePath(g)} onClick={event=>{dialog.current.close();navigate(event);}}>
            <GameCover game={g} className="cp-cover"/>{g.name} · {g.platform}</a>
          <button onClick={()=>{if(games.length===2)dialog.current.close();toggle(g.id);}}>Quitar</button>
        </th>)}</tr></thead>
        <tbody>{rows.map(([name,render])=><tr key={name}><th scope="row">{name}</th>
          {entries.map(e=><td key={e.game.id}>{render(e)}</td>)}</tr>)}</tbody></table>
      </div>
    </dialog>
  </>;
}

export function storeStats(rows) {
  const groups=new Map();
  for(const row of rows){
    const key=row.store+" · "+row.format;
    if(!groups.has(key)) groups.set(key,new Map());
    const samples=groups.get(key);
    samples.set(row.day,Math.min(samples.get(row.day)??Infinity,row.price));
  }
  return [...groups].map(([name,samples])=>{
    const days=[...samples.keys()].sort();
    const prices=days.map(day=>samples.get(day));
    const last=prices.at(-1), min=Math.min(...prices);
    return {name,last,min,day:days.at(-1),minDay:days[prices.indexOf(min)],days:days.length,
      average:Math.round(prices.reduce((a,b)=>a+b,0)/prices.length),
      change:days.length>1?last-prices[0]:null};
  }).sort((a,b)=>a.last-b.last);
}

export function HistoryTable({rows,formatPrice}) {
  const stats=storeStats(rows);
  return <div className="intel-scroll" tabIndex={0}>
    <table aria-label="Evolución por tienda y formato">
      <thead><tr>{["Tienda y formato","Último","Mínimo","Promedio","Cambio desde el inicio","Días con datos"].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{stats.map(s=><tr key={s.name}><th scope="row">{s.name}</th>
        <td>{formatPrice(s.last)}<small>{s.day}</small></td>
        <td>{formatPrice(s.min)}<small>{s.minDay}</small></td>
        <td>{formatPrice(s.average)}</td>
        <td>{s.change===null?"—":(s.change>0?"+":s.change<0?"−":"")+formatPrice(Math.abs(s.change))}</td>
        <td>{s.days}</td></tr>)}</tbody>
    </table>
  </div>;
}
