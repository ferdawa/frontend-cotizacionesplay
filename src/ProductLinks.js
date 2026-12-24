import React, { useEffect, useState } from "react";
import { ExternalLink, Link2 } from "lucide-react";

const names = { weplay: "WePlay", mercadolibre: "Mercado Libre" };
const examples = {
  weplay: "https://www.weplay.cl/preventa-ghost-of-yotei-ps5.html",
  mercadolibre: "https://www.mercadolibre.cl/edicion-estandar-de-ghost-of-yotei-para-ps5-version-fisica/p/MLC48956943",
};
const field = "block w-full rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-100 p-3 my-3";
const primary = "rounded-lg bg-sky-400 text-zinc-950 font-semibold px-4 py-2 disabled:opacity-50";
const money = value => "$" + Number(value).toLocaleString("es-CL");
const date = value => new Date(Number(value)).toLocaleString("es-CL");

async function request(api, path, token, method = "GET", url) {
  const response = await fetch(api + "/api/" + path, {
    method, redirect: "error", cache: "no-store",
    headers: { ...(token && { Authorization: "Bearer " + token }), ...(url && { "Content-Type": "application/json" }) },
    body: url ? JSON.stringify({ url }) : undefined,
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "No se pudo completar la operación.");
  return data;
}

function Editor({ api, game, store, token, row, reload }) {
  const [url, setUrl] = useState(row?.url || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(method) {
    setBusy(true);
    setMessage("");
    try {
      const path = "admin/games/" + game.id + "/links/" + store;
      const result = await request(api, path + (method === "POST" ? "/test" : ""), token, method,
        method === "DELETE" ? undefined : url.trim());
      if (method === "POST") {
        setMessage(result.item ? result.item.name + " · " + money(result.item.price) : result.status);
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
        : <span className="text-sm text-zinc-400">Automático</span>}
    </div>
    <label className="block mt-4 text-sm text-zinc-300">Enlace del producto en {names[store]}
      <input className={field} type="url" value={url} placeholder="https://…" onChange={e => { setUrl(e.target.value); setMessage(""); }} />
    </label>
    {game.id === 1 && game.name === "Ghost of Yotei" && !url &&
      <button className="text-sky-300 text-sm mb-3" onClick={() => setUrl(examples[store])}>Cargar enlace histórico sin verificar</button>}
    <div className="flex gap-4 flex-wrap items-center">
      <button className={primary} disabled={!url.trim()} onClick={() => run("PUT")}>Guardar</button>
      <button className="text-sky-300 disabled:opacity-50" disabled={!url.trim()} onClick={() => run("POST")}>Probar ficha</button>
      {row && <button className="text-rose-300 ml-auto" onClick={() => {
        if (window.confirm("¿Eliminar el enlace y volver a la búsqueda automática?")) run("DELETE");
      }}>Eliminar</button>}
    </div>
    <p role="status" className="mt-3 text-sm text-sky-200">{busy ? "Procesando…" : message}</p>
    {row && <div className="text-sm text-zinc-400">
      <p>{row.status || "Pendiente de verificación"} {row.checked && "· " + date(row.checked)}</p>
      {row.last_price && <p>Último precio verificado {money(row.last_price)} · {date(row.verified)}</p>}
    </div>}
  </fieldset>;
}

export function Links({ api, game, token, revision }) {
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
    {Object.keys(names).map(store => <Editor key={store} {...{ api, game, store, token }}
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

export default function Admin({ api, games }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [id, setId] = useState("");
  const game = games.find(g => String(g.id) === id) || games[0];
  async function login(event) {
    event.preventDefault();
    const key = event.currentTarget.elements.secret.value.trim();
    try { await request(api, "admin/session", key); setToken(key); setError(""); }
    catch (e) { setError(e.message); }
  }
  return <section className="max-w-4xl mx-auto text-zinc-100">
    <h1 className="flex gap-2 items-center text-2xl font-bold"><Link2/> Enlaces de productos</h1>
    {!token ? <form className="max-w-md mt-6 p-5 rounded-xl bg-zinc-900" onSubmit={login}>
      <label>Clave de administración<input name="secret" type="password" required autoComplete="off" className={field}/></label>
      <button className={primary}>Entrar</button>
      {error && <p role="alert" className="text-rose-300 mt-3">{error}</p>}
    </form> : <>
      <button className="text-sky-300 my-4" onClick={() => setToken("")}>Cerrar sesión</button>
      <label className="block">Juego y plataforma<select className={field} value={game?.id || ""} onChange={e => setId(e.target.value)}>
        {games.map(g => <option key={g.id} value={g.id}>{g.name} · {g.platform}</option>)}
      </select></label>
      <p className="text-sm text-zinc-400 mb-5">Prueba la ficha antes de guardar. Si no hay enlace, se usa la búsqueda automática. Una prueba no publica precios en el catálogo.</p>
      {game && <Links key={game.id} {...{ api, game, token }}/>}
    </>}
  </section>;
}
