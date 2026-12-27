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
