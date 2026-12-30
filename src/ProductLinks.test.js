import { render, screen, fireEvent, within } from "@testing-library/react";
import Admin from "./ProductLinks";

test("admin prueba una ficha, guarda y cierra la sesión", async () => {
  const original = global.fetch;
  const url = "https://www.weplay.cl/minecraft.html";
  let rows = [];
  global.fetch = jest.fn(async (path, options) => {
    if (path.includes("/admin/")) expect(options.headers.Authorization).toBe("Bearer secreto");
    if (path.endsWith("/session")) return { status: 204 };
    if (path.endsWith("/test")) return { ok: true, json: async () => ({ status: "HTTP 403" }) };
    if (options.method === "PUT") {
      rows = [{ store: "weplay", url: JSON.parse(options.body).url }];
      return { status: 204 };
    }
    return { ok: true, json: async () => rows };
  });
  try {
    render(<Admin api="" games={[{ id: 1, name: "Minecraft", platform: "PS5" }]} />);
    fireEvent.change(screen.getByLabelText("Clave de administración"), { target: { value: "secreto" } });
    fireEvent.click(screen.getByText("Entrar"));
    const input = await screen.findByLabelText(/producto en WePlay/);
    const weplay = within(input.closest("fieldset"));
    fireEvent.change(input, { target: { value: url } });
    fireEvent.click(weplay.getByText("Probar ficha"));
    await screen.findByText("HTTP 403");
    fireEvent.click(weplay.getByText("Guardar"));
    expect((await screen.findByText(/Abrir ficha/)).getAttribute("href")).toBe(url);
    fireEvent.click(screen.getByText("Cerrar sesión"));
    expect(screen.getByLabelText("Clave de administración").value).toBe("");
  } finally { global.fetch = original; }
});

test("crea un juego desde un catálogo vacío y muestra el estado del scraper", async () => {
  const original = global.fetch;
  const setGames = jest.fn();
  global.fetch = jest.fn(async (path, options) => {
    if (path.endsWith("/session")) return { status: 204 };
    if (path.endsWith("/health")) return { ok: true, json: async () => ({
      nodeRssMiB: 89, queuedGameIds: [], stores: [{ store: "paris", status: "Pendiente" }]
    }) };
    return { ok: true, json: async () => ({ ...JSON.parse(options.body), id: 1 }) };
  });
  try {
    render(<Admin api="" games={[]} setGames={setGames} />);
    fireEvent.change(screen.getByLabelText("Clave de administración"), { target: { value: "clave" } });
    fireEvent.click(screen.getByText("Entrar"));
    fireEvent.change(await screen.findByLabelText("Título"), { target: { value: "Ejemplo" } });
    fireEvent.change(screen.getByLabelText(/Alias de búsqueda/), { target: { value: "Uno\nDos" } });
    fireEvent.click(screen.getByText("Crear juego"));
    await screen.findByText("Juego guardado.");
    expect(setGames.mock.calls[0][0]([])[0]).toMatchObject({ title: "Ejemplo", aliases: ["Uno", "Dos"] });
    fireEvent.click(screen.getByText("Estado"));
    await screen.findByText("89 MiB");
    expect(screen.getByText("Paris")).toBeInTheDocument();
  } finally { global.fetch = original; }
});

test("Gmail solo ofrece enviar una prueba al remitente autorizado",async()=>{
  const original=global.fetch;
  const calls=[];
  global.fetch=jest.fn(async(path,options)=>{
    if(path.endsWith("/session"))return {status:204};
    if(path.endsWith("/gmail/test"))calls.push(options);
    return {ok:true,json:async()=>({configured:true,connected:true,sender:"sender@example.org"})};
  });
  try{
    render(<Admin api="" games={[]}/>);
    fireEvent.change(screen.getByLabelText("Clave de administración"),{target:{value:"secreto"}});
    fireEvent.click(screen.getByText("Entrar"));
    fireEvent.click(await screen.findByText("Gmail"));
    fireEvent.click(await screen.findByText("Enviar prueba al remitente"));
    await screen.findByText(/Gmail aceptó/);
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toBeUndefined();
    expect(calls[0].headers.Authorization).toBe("Bearer secreto");
  }finally{global.fetch=original;}
});
