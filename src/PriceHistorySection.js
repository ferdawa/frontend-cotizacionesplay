import { HistoryTable } from "./Intelligence";
import React, { useState } from "react";


const RANGE_OPTIONS = [
  { label: "7 días", value: 7 },
  { label: "30 días", value: 30 },
  { label: "90 días", value: 90 },
  { label: "1 año", value: 365 },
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

const colors = ["#268cff","#13b496","#da8833","#bb79e6","#ed5776","#7d95c4"];

export default function PriceHistorySection({historyData, loading, error, days, onDaysChange, formatPrice}) {
  const [selected,select] = useState([]);
  const [newOnly,setNew] = useState(false);
  const [cursor,inspect] = useState(null);
  const [format, setFormat] = useState("");
  const rows = (historyData?.history || []).map(r=>({
    day:r.day || toDayKey(r.recordedAt), store:r.store, format:r.format==="digital"?"Digital":"Físico",
    price:newOnly?r.bestNewPrice:r.bestPrice
  })).filter(r=>r.day && r.price>0 && (!format || r.format===format));
  const stores = [...new Set(rows.map(r=>r.store))];
  const active = selected.filter(s=>stores.includes(s));
  const series = new Map();
  const lows = new Map();
  for(const {store,day,format,price} of rows){
    lows.set(store,Math.min(lows.get(store)??Infinity,price));
    if(active.length && !active.includes(store)) continue;
    const key = active.length ? store+" · "+format : format;
    if(!series.has(key)) series.set(key,new Map());
    const points = series.get(key);
    points.set(day,Math.min(price,points.get(day)??Infinity));
  }
  const dates = [...new Set([...series.values()].flatMap(m=>[...m.keys()]))].sort();
  const values = dates.map(d=>Math.min(...[...series.values()].map(m=>m.get(d)??Infinity)));
  const min = Math.min(...values), max = Math.max(...values);
  const top = [...series.values()].reduce((n,m)=>Math.max(n,...m.values()),0);
  const x = d=>dates.length===1?400:75+690*(Date.parse(d)-Date.parse(dates[0]))/(Date.parse(dates.at(-1))-Date.parse(dates[0]));
  const y = p=>top===min?116:204-176*(p-min)/(top-min);
  const date = dates[cursor] || dates.at(-1);
  return <section className="cp-history">
    <div className="detail-actions"><h2 className="text-xl font-bold mr-auto">Historial de precios</h2>
      {RANGE_OPTIONS.map(o=><button key={o.label} aria-pressed={days===o.value} onClick={()=>{inspect(null);onDaysChange(o.value);}}>{o.label}</button>)}
      <select aria-label="Formato del historial" value={format} onChange={e=>{setFormat(e.target.value);inspect(null);select([]);}}>
        <option value="">Ambos formatos</option><option>Físico</option><option>Digital</option>
      </select>
      <label><input type="checkbox" checked={newOnly} onChange={e=>{setNew(e.target.checked);inspect(null);}}/> Solo nuevos</label>
    </div>
    {loading?"Cargando historial…":error || (!date?"Sin registros para esta selección.":<>
      <div className="cp-stats"><div>Mínimo histórico<strong>{formatPrice(min)}</strong></div>
        <div>Máximo histórico<strong>{formatPrice(max)}</strong></div>
        <div>Ahorro del último mínimo frente al máximo<strong>{formatPrice(max-values.at(-1))} · {Math.round(100*(1-values.at(-1)/max))}%</strong></div></div>
      <p>Los extremos corresponden a los mínimos diarios del período seleccionado.</p>
      <p>Mínimos diarios en CLP · Digital estimado · {formatDayLabel(dates[0])} – {formatDayLabel(dates.at(-1))}</p>
      <svg viewBox="0 0 800 230" role="img" aria-label="Gráfico de evolución diaria de precios"
        onPointerMove={e=>{
          const box=e.currentTarget.getBoundingClientRect(), px=(e.clientX-box.left)*800/box.width;
          inspect(dates.reduce((i,d,j)=>Math.abs(x(d)-px)<Math.abs(x(dates[i])-px)?j:i,0));
        }}>
        {(top===min?[min]:[min,(top+min)/2,top]).map(p=><g key={p}><text x="0" y={y(p)+5} fill="currentColor" fontSize="14">{formatPrice(Math.round(p))}</text><path d={"M75 "+y(p)+"h690"} stroke="currentColor" opacity=".2"/></g>)}
        <path d={"M"+x(date)+" 15v202"} stroke="currentColor" strokeDasharray="4 5"/>
        {[...series].map(([name,m],i)=><g key={name} stroke={colors[i%colors.length]} fill={colors[i%colors.length]}>
          <polyline fill="none" strokeWidth="3" points={dates.filter(d=>m.has(d)).map(d=>x(d)+","+y(m.get(d))).join(" ")}/>
          {[...m].map(([d,p])=><circle key={d} cx={x(d)} cy={y(p)} r={d===date?6:2}/>)}</g>)}
      </svg>
      <input className="w-full" type="range" aria-label="Fecha del historial" min="0" max={dates.length-1} value={dates.indexOf(date)} onChange={e=>inspect(Number(e.target.value))}/>
      <div className="detail-actions"><b>{formatDayLabel(date,{dateStyle:"medium"})}</b>{[...series].map(([name,m],i)=><span key={name} style={{borderBottom:"3px solid "+colors[i%colors.length]}}>{name} {m.has(date)?formatPrice(m.get(date)):"—"}</span>)}</div>
      <p>Selecciona tiendas para comparar sus curvas. Cada botón indica el mínimo del período.</p>
      <div className="detail-actions">{stores.map(s=><button key={s} aria-label={s} aria-pressed={active.includes(s)} onClick={()=>{inspect(null);select(active.includes(s)?active.filter(v=>v!==s):[...active,s]);}}>{s} · {formatPrice(lows.get(s))}</button>)}</div>
      <h3 className="font-bold mt-5">Evolución por tienda</h3>
      <p>Mínimos diarios del período seleccionado. El cambio compara la primera y la última observación de cada tienda y formato.</p>
      <HistoryTable rows={active.length?rows.filter(r=>active.includes(r.store)):rows} formatPrice={formatPrice}/>
      <details><summary>Ver registros diarios</summary>
        <ol>{dates.slice().reverse().map((d,j)=>{
          const i=dates.length-1-j, diff=values[i]-values[i-1];
          return <li key={d}><button onClick={()=>inspect(i)}>{formatDayLabel(d,{dateStyle:"medium"})} · {formatPrice(values[i])} · {[...series].filter(([,m])=>m.get(d)===values[i]).map(([k])=>k).join(", ")}
            {i>0 && (diff===0?" · Sin cambio":" · "+(diff>0?"+":"−")+formatPrice(Math.abs(diff)))}</button></li>;
        })}</ol>
      </details>
    </>)}
  </section>;
}
