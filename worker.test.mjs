import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

test("el sitemap agrega fichas nuevas, evita duplicados y conserva la copia estática ante fallos",async t=>{
  const oldCache = globalThis.caches;
  t.after(()=>{globalThis.caches=oldCache;});
  const game={name:"Nuevo título",platform:"PS5"};
  globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
  const request=new Request("https://example.com/sitemap.xml");
  const env={ASSETS:{fetch:()=>new Response("estático")}};
  const ctx={waitUntil:()=>{}};
  const api=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[game,game]}));
  const xml=await (await worker.fetch(request,env,ctx)).text();
  assert.equal(xml.match(/nuevo-titulo-ps5/g).length,1);
  api.mock.mockImplementation(async()=>new Response(null,{status:503}));
  assert.equal(await (await worker.fetch(request,env,ctx)).text(),"estático");
});

test("proxy privado conserva solo cookies propias y bloquea solicitudes de otro origen",async t=>{
  const origin="https://frontend-cotizacionesplay.mrlokendero.workers.dev";
  const session="__Host-cp="+"a".repeat(43);
  const request=source=>new Request(origin+"/api/account",{method:"POST",body:'{"action":"state"}',
    headers:{"Content-Type":"application/json","X-CP-Account":"1",Origin:source,Cookie:"other=private; "+session}});
  const api=t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(url,"https://backend-cotizacionesplay-fklg.onrender.com/api/account");
    assert.equal(options.headers.Cookie,session);
    assert.equal(options.redirect,"manual");
    return Response.json({user:null},{headers:{"Cache-Control":"private, no-store","Set-Cookie":session+"; HttpOnly; Secure"}});
  });
  assert.equal((await worker.fetch(request("https://other.example"))).status,403);
  const response=await worker.fetch(request(origin));
  assert.equal(api.mock.calls.length,1);
  assert.match(response.headers.get("set-cookie"),/HttpOnly/);
  assert.match(response.headers.get("cache-control"),/no-store/);
  api.mock.mockImplementation(async()=>Response.redirect("https://other.example"));
  assert.equal((await worker.fetch(request(origin))).status,502);
  api.mock.mockImplementation(async()=>{throw Error("network");});
  assert.equal((await worker.fetch(request(origin))).status,502);
});
