import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Home } from "./Home";
import { provenance } from "./GameDetail";

test("tendencias separan precios nuevos, usados y antiguos",()=>{
  const now=Date.now();
  const games=["Actual","Antiguo","Usado"].map((name,id)=>({name,id,platform:"PS5",
    views:id===2?1:0,priceTrend:{previous:30000,historicalLow:25000},
    prices:[{store:"sniper",price:20000,condition:id===2?"used":"new",verifiedAt:id===1?now-48*3600000:now}]}));
  render(<Home games={games} now={now} route="/" saved={{favorites:[0]}} GameCover={()=>null} normalize={p=>p} formatPrice={String}/>);
  const section=within(screen.getByText("Precios y tendencias").closest("section"));
  fireEvent.click(section.getByText("Mayores bajas"));
  expect(section.getByText("Bajó 10000")).toBeInTheDocument();
  expect(section.queryByText("Antiguo")).toBeNull();
  fireEvent.click(section.getByText("Mínimos históricos"));
  expect(section.getByText("Actual")).toBeInTheDocument();
  expect(section.queryByText("Usado")).toBeNull();
  fireEvent.click(section.getByText("Más vistos"));
  expect(section.getByText("Usado")).toBeInTheDocument();
  expect(screen.getByText("Según tus favoritos")).toBeInTheDocument();
});

test("no promete cartucho completo ni venta directa en marketplace",()=>{
  expect(provenance({store:"hites",seller:"Sniper",name:"Mario Japan Import"},"Nintendo Switch 2"))
    .toEqual({seller:"Vendedor externo",region:"Importación · Japón",media:"Cartucho por confirmar"});
  expect(provenance({store:"paris",seller:"Paris"},"PS5").seller).toMatch(/confirmar/);
});
