import GmailSettings from "./GmailSettings";
import Review from "./Review";
import React, { useEffect, useState } from "react";
import { ExternalLink, Link2 } from "lucide-react";

const names = {
  ripley: "Ripley", hites:"Hites", abc: "ABC", lider: "Lider", spdigital: "SP Digital", pcfactory: "PC Factory",
  weplay: "WePlay", mercadolibre: "Mercado Libre", mathogames: "Mathogames",
  yoshigame: "YoshiGame", fixgames: "Fix Games", falabella: "Falabella", paris: "Paris",
  sniper: "Sniper", "8bits": "8Bits", bestmart: "Bestmart", todojuegos: "TodoJuegos",
};
const examples = {
  weplay: "https://www.weplay.cl/preventa-ghost-of-yotei-ps5.html",
  mercadolibre: "https://www.mercadolibre.cl/edicion-estandar-de-ghost-of-yotei-para-ps5-version-fisica/p/MLC48956943",
};
const field = "block w-full rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-100 p-3 my-3";
const primary = "rounded-lg bg-sky-400 text-zinc-950 font-semibold px-4 py-2 disabled:opacity-50";
const money = value => "$" + Number(value).toLocaleString("es-CL");
const date = value => new Date(Number(value)).toLocaleString("es-CL");

async function request(api, path, token, method = "GET", dataBody) {
  const response = await fetch(api + "/api/" + path, {
    method, redirect: "error", cache: "no-store",
    headers: { ...(token && { Authorization: "Bearer " + token }), ...(dataBody && { "Content-Type": "application/json" }) },
    body: dataBody ? JSON.stringify(typeof dataBody === "string" ? { url: dataBody } : dataBody) : undefined,
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "No se pudo completar la operación.");
  return data;
}

function Editor({ api, game, store, token, row, reload, refresh }) {
  const [url, setUrl] = useState(row?.url || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(method) {
    setBusy(true);
    setMessage("");
    try {
      const path = "admin/games/" + game.id + "/links/" + store;
      if (method === "UPDATE") {
        const result = await request(api, "admin/games/" + game.id + "/stores/" + store + "/update", token, "POST");
        setMessage(result.price ? result.count + " ofertas · Desde " + money(result.price) : result.error || "Sin ofertas");
        await Promise.all([refresh(), reload()]);
        return;
      }
      const result = await request(api, path + (method === "POST" ? "/test" : ""), token, method,
        method === "DELETE" ? undefined : url.trim());
      if (method === "POST") {
        setMessage(result.item ? result.item.name + " · " + (result.item.originalUSD ? "US$" + result.item.originalUSD + (result.item.price ? " ≈ " + money(result.item.price) : "") : money(result.item.price)) : result.status);
      } else {
        setMessage(method === "DELETE" ? "Enlace eliminado." : "Guardado para la próxima actualización.");
      }
      const rows = await reload();
      if (method !== "POST") setUrl(rows.find(x => x.store === store)?.url || "");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <fieldset disabled={busy} className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5 min-w-0">
    <div className="flex justify-between items-center">
      <h2 className="font-bold text-lg">{names[store]}</h2>
      {row ? <a href={row.url} target="_blank" rel="noreferrer" className="text-sky-300">Abrir ficha ↗</a>
        : <span className="text-sm text-zinc-400">{["spdigital", "pcfactory","ripley"].includes(store) ? "Solo enlace manual" : "Automático"}</span>}
    </div>
    <label className="block mt-4 text-sm text-zinc-300">Enlace del producto en {names[store]}
      <input className={field} type="url" value={url} placeholder="https://…" onChange={e => { setUrl(e.target.value); setMessage(""); }} />
    </label>
    {game.id === 1 && game.name === "Ghost of Yotei" && examples[store] && !url &&
      <button className="text-sky-300 text-sm mb-3" onClick={() => setUrl(examples[store])}>Cargar enlace histórico sin verificar</button>}
    <div className="flex gap-4 flex-wrap items-center">
      <button className={primary} disabled={!url.trim()} onClick={() => run("PUT")}>Guardar</button>
      <button className="text-sky-300 disabled:opacity-50" disabled={!url.trim()} onClick={() => run("POST")}>Probar ficha</button>
      {row && <button className="text-rose-300 ml-auto" onClick={() => {
        if (window.confirm("¿Eliminar el enlace y volver a la búsqueda automática?")) run("DELETE");
      }}>Eliminar</button>}
    </div>
    <button disabled={!row && ["spdigital", "pcfactory","ripley"].includes(store)}
      className="mt-4 text-sm font-semibold text-sky-300 disabled:opacity-50" onClick={() => run("UPDATE")}>Actualizar solo {names[store]}</button>
    <p role="status" className="mt-3 text-sm text-sky-200">{busy ? "Procesando…" : message}</p>
    {row && <div className="text-sm text-zinc-400">
      <p>{row.status || "Pendiente de verificación"} {row.checked && "· " + date(row.checked)}</p>
      {row.last_price && <p>Último precio verificado {money(row.last_price)} · {date(row.verified)}</p>}
    </div>}
  </fieldset>;
}

export function Links({ api, game, token, revision, refresh }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const path = "games/" + game.id + "/links";
  useEffect(() => {
    let active = true;
    request(api, path).then(data => { if (active) { setRows(data); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [api, path, revision]);
  if (error) return token ? <p role="alert">No se pudieron cargar los enlaces. Recarga la página.</p> : null;
  if (!rows) return token ? <p>Cargando enlaces…</p> : null;
  if (token) return <div className="grid lg:grid-cols-2 gap-4">
    {Object.keys(names).map(store => <Editor key={store} {...{ api, game, store, token, refresh }}
      row={rows.find(row => row.store === store)}
      reload={async () => { const data = await request(api, path); setRows(data); return data; }} />)}
  </div>;
  if (!rows.length) return null;
  return <section className="my-6 border border-zinc-800 rounded-xl p-4">
    <h2 className="font-semibold mb-2">Fichas de tiendas</h2>
    {rows.map(row => <div key={row.store} className="flex gap-3 flex-wrap items-center py-1">
      <a href={row.url} target="_blank" rel="noreferrer" className="inline-flex gap-2 items-center text-sky-300">{names[row.store]} <ExternalLink size={15}/></a>
      <span className="text-zinc-400 text-sm">{row.status === "Verificado" ? "Verificado el " + date(row.checked) : "Consulta disponibilidad en la tienda"}
      {row.last_price && row.status !== "Verificado" && " · Precio anterior " + money(row.last_price) + " del " + date(row.verified)}</span>
    </div>)}
  </section>;
}

function GameForm({ game, api, token, saved, cancel }) {
  const [image, setImage] = useState(game?.image || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event, remove = false) {
    event.preventDefault();
    const data = new FormData(event.currentTarget.form || event.currentTarget);
    if (remove && !window.confirm("¿Retirar " + game.name + " (" + game.platform + ") del catálogo? Se conservará su historial.")) return;
    const payload = Object.fromEntries(data);
    payload.preorder = data.has("preorder");
    payload.aliases = payload.aliases.split("\n").map(a => a.trim()).filter(Boolean);
    setBusy(true);
    try {
      const result = await request(api, "admin/games" + (game ? "/" + game.id : ""), token,
        remove ? "DELETE" : game ? "PUT" : "POST", remove ? undefined : payload);
      saved(result);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="border border-zinc-800 rounded-2xl bg-zinc-900 p-5">
    <fieldset disabled={busy}>
      <legend className="text-lg font-bold mb-5">{game ? "Editar juego" : "Nuevo juego"}</legend>
      <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
        <div className="rounded-lg bg-zinc-950 overflow-hidden aspect-[3/4] max-w-36 mx-auto w-full">
          {(/^(https:\/\/|\/static\/)/.test(image)) ?
            <img src={image} alt="Vista previa de la portada" referrerPolicy="no-referrer" className="w-full h-full object-cover" /> :
            <p className="text-sm text-zinc-400 text-center mt-12">Sin portada</p>}
        </div>
        <div className="min-w-0">
          <label>Título<input className={field} name="title" required maxLength={150} defaultValue={game?.title || game?.name || ""}/></label>
          <div className="grid sm:grid-cols-2 gap-x-3">
            <label>Plataforma<select className={field} name="platform" defaultValue={game?.platform || "PS5"}>
              <option>PS5</option><option>PS4</option><option>Nintendo Switch</option><option>Nintendo Switch 2</option><option>Xbox Series X</option><option>Xbox One</option>
            </select></label>
            <label>Edición<input className={field} name="edition" placeholder="Ej. Deluxe Edition" maxLength={70} defaultValue={game?.edition || ""}/></label>
          </div>
          <div className="grid sm:grid-cols-2 gap-x-3 items-center">
            <label>Lanzamiento en Chile<input name="releaseDate" className={field} type="date" defaultValue={game?.releaseDate || ""}/></label>
            <label className="flex items-center gap-2 mb-3"><input name="preorder" type="checkbox" defaultChecked={!!game?.preorder}/> Preventa anunciada</label>
          </div>
          <div className="grid sm:grid-cols-2 gap-x-3">
            {[["players","Jugadores"],["languages","Idiomas"],["publisher","Editor"],["rating","Clasificación"]].map(([key,label])=><label key={key}>{label}<input className={field} name={key} defaultValue={game?.[key]||""} maxLength={100}/></label>)}
            <label>Género<input className={field} name="genre" defaultValue={game?.genre || ""} maxLength={70}/></label>
            <label>Desarrollador<input className={field} name="developer" defaultValue={game?.developer || ""} maxLength={100}/></label>
          </div>
          <label>URL de portada<input name="image" className={field} maxLength={1500} placeholder="https://… o /static/…" value={image} onChange={e => setImage(e.target.value)}/></label>
          <label>Alias de búsqueda · uno por línea (máximo 8)
            <textarea name="aliases" rows={3} className={field} defaultValue={(game?.aliases || []).join("\n")}/>
          </label>
          {game && <p className="text-sm text-zinc-400 mb-4">El historial y los enlaces siguen asociados al juego. Para otra plataforma o edición, crea un juego nuevo.</p>}
        </div>
      </div>
      {error && <p role="alert" className="text-rose-300 mb-3">{error}</p>}
      <div className="flex flex-wrap gap-4 items-center">
        <button className={primary}>{game ? "Guardar cambios" : "Crear juego"}</button>
        {cancel && <button type="button" onClick={cancel}>Cancelar</button>}
        {game && <button type="button" className="ml-auto text-rose-300" onClick={e => save(e, true)}>Eliminar juego</button>}
      </div>
    </fieldset>
  </form>;
}

function Health({ api, token, games }) {
  const [data, setData] = useState();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true, timer;
    async function load() {
      try {
        const status = await request(api, "admin/health", token);
        if (active) { setData(status); setError(""); }
      } catch (e) { if (active) setError(e.message); }
      finally { if (active) timer = setTimeout(load, 30000); }
    }
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [api, token]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p>Cargando estado…</p>;
  const active = games.find(g => g.id === data.activeGameId);
  return <>
    <div className="grid sm:grid-cols-3 gap-3">
      {[["RAM de Node", data.nodeRssMiB + " MiB"], ["En proceso", active?.name || "En espera"], ["Juegos en cola", data.queuedGameIds.length]]
        .map(([label, value]) => <div key={label} className="p-4 bg-zinc-900 rounded-xl border border-zinc-800">
          <p className="text-zinc-400 text-sm">{label}</p><p className="font-bold text-lg mt-2">{value}</p>
        </div>)}
    </div>
    <p className="text-zinc-400 text-sm my-5">Última consulta de cada tienda desde el reinicio del servidor. Se actualiza cada 30 segundos. La memoria excluye Chromium.</p>
    <div className="divide-y divide-zinc-800">
      {data.stores.map(item => <div key={item.store} className="grid sm:grid-cols-3 gap-1 py-3">
        <strong>{names[item.store] || item.store}</strong>
        <span className={item.count ? "text-emerald-300" : ["Error", "Bloqueo"].includes(item.status) ? "text-rose-300" : "text-zinc-400"}>
          {item.status}{item.count > 0 && " · " + item.count}</span>
        <span className="text-sm text-zinc-400">{item.game} {item.checked && date(item.checked)}</span>
      </div>)}
    </div>
  </>;
}

export default function Admin({ api, games, setGames }) {
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [id, setId] = useState("");
  const [tab, setTab] = useState(()=>window.location.hash.startsWith("#gmail-")?"Gmail":"Enlaces");
  const game = games.find(g => String(g.id) === id) || games[0];
  const create = tab === "Nuevo" || !game;
  async function login(event) {
    event.preventDefault();
    const key = event.currentTarget.elements.secret.value.trim();
    try { await request(api, "admin/session", key); setToken(key); setMessage(""); }
    catch (e) { setMessage(e.message); }
  }
  async function refresh() {
    const catalog = await request(api, "games");
    setGames(catalog.data);
  }
  function saved(result) {
    setGames(previous => {
      if (result.deleted) return previous.filter(g => g.id !== result.id);
      if (create) return [...previous, { ...result, prices: [] }];
      return previous.map(g => g.id === result.id ? { ...g, ...result } : g);
    });
    setId(result.deleted ? "" : String(result.id));
    setMessage(result.deleted ? "Juego retirado del catálogo." : "Juego guardado.");
    setTab("Catálogo");
  }
  function select(value) { setTab(value); setMessage(""); }
  return <section className="max-w-5xl mx-auto text-zinc-100 pb-12">
    <div className="flex items-center justify-between gap-4">
      <h1 className="flex gap-2 items-center text-2xl font-bold"><Link2/> Administración</h1>
      {token && <button className="text-sky-300" onClick={() => { setToken(""); select("Enlaces"); }}>Cerrar sesión</button>}
    </div>
    {!token ? <form className="max-w-md mt-6 p-5 rounded-xl bg-zinc-900" onSubmit={login}>
      <label>Clave de administración<input name="secret" type="password" required autoComplete="off" className={field}/></label>
      <button className={primary}>Entrar</button>
      {message && <p role="alert" className="text-rose-300 mt-3">{message}</p>}
    </form> : <>
      <nav className="flex flex-wrap gap-2 my-6 border-b border-zinc-800 pb-4">
        {["Catálogo", "Enlaces", "Estado", "Revisión", "Gmail"].map(name =>
          <button key={name} aria-pressed={tab === name} onClick={() => select(name)}
            className={tab === name ? primary : "rounded-lg bg-zinc-900 px-4 py-2"}>{name}</button>)}
        <button className="ml-auto text-sky-300 font-semibold" onClick={() => select("Nuevo")}>+ Nuevo juego</button>
      </nav>
      {message && <p role="status" className="text-emerald-300 mb-4">{message}</p>}
      {tab==="Gmail" ? <GmailSettings {...{api,token,request}}/> : tab==="Revisión" ? <Review {...{api,token,refresh,request}} open={id=>{setId(String(id));select("Enlaces");}}/> : tab === "Estado" ? <Health {...{ api, token, games }}/> : <>
        {!create && <label className="block">Juego y plataforma
          <select className={field} value={game.id} onChange={e => { setId(e.target.value); setMessage(""); }}>
            {games.map(g => <option key={g.id} value={g.id}>{g.name} · {g.platform}</option>)}
          </select></label>}
        {tab === "Enlaces" && game ? <>
          <p className="text-sm text-zinc-400 mb-5">Prueba la ficha antes de guardar. Actualizar usa el enlace guardado o la búsqueda automática y publica el resultado.</p>
          <Links key={game.id} {...{ api, game, token, refresh }}/>
        </> : <GameForm key={create ? "new" : game.id} game={create ? null : game} {...{ api, token, saved }}
          cancel={create && game ? () => select("Catálogo") : null}/>}
      </>}
    </>}
  </section>;
}
