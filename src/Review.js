import React,{useEffect,useState} from "react";
import shops from "./shops.json";

const price=n=>"$"+n.toLocaleString("es-CL");
const action="rounded-lg bg-sky-400 text-zinc-950 font-semibold px-3 py-2 disabled:opacity-50";
const link="text-sky-300 hover:underline disabled:opacity-50";
const row="flex flex-wrap items-center gap-3 border-b border-zinc-800 py-3";

export default function Review({api,request,token,refresh,open}){
  const [data,setData]=useState();
  const [filter,setFilter]=useState("Una tienda");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    request(api,"admin/review",token).then(v=>{if(active)setData(v);})
      .catch(e=>{if(active)setMessage(e.message);});
    return ()=>{active=false;};
  },[api,token,request,revision]);
  async function send(item,operation){
    setBusy(true);
    try{
      const result=await request(api,item?"admin/review":"admin/review/refresh",token,"POST",
        item?{key:item.key,action:operation}:undefined);
      setMessage(item?"Revisión guardada.":result.count+" fichas detectadas. Se revisarán hasta seis en este lote.");
      if(operation==="approve")await refresh();
      reload(v=>v+1);
    }catch(e){setMessage(e.message);}
    finally{setBusy(false);}
  }
  if(!data)return <p role="status">{message||"Leyendo cobertura…"}</p>;
  const {rows,stores,items,batch,running}=data;
  const lists={
    "Sin precio":rows.filter(g=>!g.stores),"Una tienda":rows.filter(g=>g.stores===1),
    "Sin verificar en 24 h":rows.filter(g=>!g.fresh && g.stores),
    "Precios atípicos":rows.filter(g=>g.suspect),"Posibles duplicados":rows.filter(g=>g.duplicate)
  };
  const reports=items.filter(i=>i.kind==="report");
  const candidates=items.filter(i=>i.kind==="candidate");
  return <section>
    <div className="flex flex-wrap gap-4 items-center">
      <h2 className="font-bold text-xl mr-auto">Cobertura del catálogo</h2>
      <button className={link} onClick={()=>reload(v=>v+1)}>Recargar panel</button>
      <button className={action} disabled={busy||running} onClick={()=>send()}>{running?"Actualizando…":"Actualizar solo problemas"}</button>
    </div>
    <p role="status" className="text-sky-300 my-2">{message}</p>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-4">
      {[[rows.length,"Juegos"],[rows.filter(g=>g.stores>=2).length,"Con dos o más tiendas"],[rows.filter(g=>g.newStores>=2).length,"Con dos o más tiendas · nuevos"],[stores.filter(s=>s.games).length+" / "+stores.length,"Tiendas con precios"]].map(([n,label])=>
        <div key={label} className="rounded-lg bg-zinc-900 p-4"><strong className="block text-2xl">{n}</strong>{label}</div>)}
    </div>
    {batch && <p>Último lote de catálogos · {new Date(batch.at).toLocaleString("es-CL")} · {batch.pages} páginas · {batch.games} juegos · {batch.offers} precios · máximo observado {batch.peakMiB} MiB</p>}
    <details className="my-5"><summary className="cursor-pointer text-sky-300">Ver cobertura por tienda</summary>
      {stores.map(s=><div key={s.store} className={row}><b className="mr-auto">{shops[s.store]||s.store}</b>{s.games} juegos · {s.fresh} verificados en 24 h</div>)}
    </details>
    <h2 className="mt-6 font-bold">Reportes de usuarios ({reports.length})</h2>
    {reports.map(r=><div key={r.key} className={row}>
      <button className={link} onClick={()=>open(r.id)}>{rows.find(g=>g.id===r.id)?.name||"Retirado"}</button>
      <a href={r.url} target="_blank" rel="noreferrer" className={link}>{shops[r.store]} · {price(r.price)} ↗</a>
      <span className="mr-auto">{r.reason}</span><button className={action} disabled={busy} onClick={()=>send(r,"dismiss")}>Resolver</button>
    </div>)}
    <details className="my-5"><summary className="cursor-pointer font-bold">Juegos por aprobar ({candidates.length})</summary>
      <p className="text-zinc-400 mt-2">Verifica la edición, consola y soporte físico antes de publicar. Excluye cuentas, códigos y Game-Key Cards.</p>
      {candidates.map(i=><div key={i.key} className={row}>
        <b className="mr-auto">{i.game.name} · {i.game.platform}</b>
        {i.offers.map(o=><a key={o.store} href={o.results[0].url} target="_blank" rel="noreferrer" className={link}>{shops[o.store]} · {price(o.bestPrice)} ↗</a>)}
        <button disabled={busy} onClick={()=>send(i,"dismiss")}>Descartar</button>
        <button disabled={busy} className={action} onClick={()=>send(i,"approve")}>Aprobar</button>
      </div>)}
    </details>
    <div className="flex flex-wrap gap-3 mt-6">{Object.keys(lists).map(k=><button key={k} aria-pressed={filter===k} className={filter===k?action:link} onClick={()=>setFilter(k)}>{k} ({lists[k].length})</button>)}</div>
    {!lists[filter].length && <p className="my-4">Sin casos pendientes.</p>}
    {lists[filter].map(g=><div className={row} key={g.id}>
      <span className="mr-auto">{g.name} · {g.platform}</span>
      {g.duplicate && <button className={link} onClick={()=>open(g.duplicate)}>Comparar ficha #{g.duplicate}</button>}
      {g.low && <span>{price(g.low)}{g.high!==g.low?" – "+price(g.high):""}</span>}
      <button className={link} onClick={()=>open(g.id)}>Revisar enlaces →</button>
    </div>)}
  </section>;
}
