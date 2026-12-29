import React from "react";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {AccountDialog,useAccount} from "./Account";

function Harness(){
  const account=useAccount({favorites:[5]}, {targets:{}});
  return <>
    <button onClick={account.show}>Abrir</button>
    {account.open && <AccountDialog account={account}/>}
    <span>Guardados {account.saved.favorites.join(",")}</span>
  </>;
}
afterEach(()=>{jest.restoreAllMocks();delete window.google;});

test("sesión y favoritos locales se mantienen separados hasta importar",async()=>{
  const requests=[];
  let user=null;
  jest.spyOn(global,"fetch").mockImplementation(async(url,opts)=>{
    expect(url).toBe("/api/account");
    const data=JSON.parse(opts.body);
    requests.push(data);
    if(data.action==="register")user={id:"id",email:data.email,favorites:[8],targets:{},mailIds:[]};
    if(data.action==="import")user={...user,favorites:[8,...data.ids]};
    if(data.action==="logout")user=null;
    return {ok:true,json:async()=>({user,mailAvailable:true})};
  });
  render(<Harness/>);
  fireEvent.click(screen.getByText("Abrir"));
  fireEvent.click(await screen.findByText("Crear cuenta"));
  fireEvent.change(screen.getByLabelText("Correo electrónico"),{target:{value:"user@example.org"}});
  fireEvent.change(screen.getByLabelText("Contraseña"),{target:{value:"example-password"}});
  fireEvent.click(screen.getByRole("button",{name:"Crear cuenta"}));
  expect(await screen.findByText("Guardados 8")).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Importar favoritos/));
  expect(await screen.findByText("Guardados 8,5")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Cerrar sesión"));
  expect(await screen.findByText("Guardados 5")).toBeInTheDocument();
  expect(requests.find(v=>v.action==="import")).toEqual({action:"import",ids:[5],owner:"id"});
});

test("los enlaces de correo se quitan de la dirección y requieren una acción explícita",async()=>{
  window.history.replaceState(null,"","/#cancelar="+"a".repeat(43));
  const fetch=jest.spyOn(global,"fetch").mockResolvedValue({ok:true,json:async()=>({user:null})});
  render(<Harness/>);
  expect(window.location.hash).toBe("");
  await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByText("Dejar de recibir esta alerta"));
  await screen.findByRole("heading",{name:"Iniciar sesión"});
  expect(JSON.parse(fetch.mock.calls[1][1].body).action).toBe("unsubscribe");
});
