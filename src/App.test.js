import { render, screen, fireEvent } from "@testing-library/react";
import axios from "axios";
import App, { normalizePriceOffers } from "./App";
import { aggregateHistoryByDay } from "./PriceHistorySection";

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, json: async () => [] });
  window.history.replaceState(null, "", "/catalogo");
});
afterEach(() => jest.restoreAllMocks());

test("renders loading screen initially", () => {
  axios.get.mockReturnValue(new Promise(() => {}));

  render(<App />);
  const loadingText = screen.getByText(/Cargando juegos/i);
  expect(loadingText).toBeInTheDocument();
});

test("shows a title fallback when a game has no cover image", async () => {
  axios.get.mockResolvedValue({
    data: {
      data: [{ id: 7, name: "Marvel's Wolverine", platform: "PS5" }],
    },
  });

  render(<App />);

  const fallbackCovers = await screen.findAllByRole("img", {
      name: "Portada no disponible: Marvel's Wolverine",
  });
  expect(fallbackCovers).toHaveLength(1);
});

test("normalizePriceOffers flattens nested store results and sorts by price", () => {
  const offers = normalizePriceOffers([
    {
      store: "todojuegos",
      results: [
        { name: "Ghost Of Yotei", price: 72000, condition: "new", conditionLabel: null },
        { name: "[Usado] Ghost Of Yotei", price: 49000, condition: "used", conditionLabel: "Usado" },
      ],
    },
    {
      store: "falabella",
      results: [
        { name: "Ghost of Yotei PS5", price: 64990, condition: "new", conditionLabel: null },
      ],
    },
  ]);

  expect(offers.map((o) => [o.store, o.price, o.condition])).toEqual([
    ["todojuegos", 49000, "used"],
    ["falabella", 64990, "new"],
    ["todojuegos", 72000, "new"],
  ]);
});

test("renders red Usado badge for used offers", async () => {
  axios.get.mockResolvedValue({
    data: {
      data: [
        {
          id: 1,
          name: "Ghost of Yotei",
          platform: "PS5",
          image: "/cover.png",
          prices: [
            {
              store: "todojuegos",
              success: true,
              results: [
                {
                  name: "[Usado] Ghost Of Yotei",
                  seller: "TodoJuegos",
                  price: 49000,
                  currency: "CLP",
                  url: "https://www.todojuegos.cl/Productos/PS5/[USADO]-Ghost-of-Yotei/",
                  condition: "used",
                  conditionLabel: "Usado",
                },
              ],
            },
            {
              store: "falabella",
              success: true,
              results: [
                {
                  name: "Juego PS5 Ghost of Yotei",
                  seller: "Falabella",
                  price: 69990,
                  currency: "CLP",
                  url: "https://www.falabella.com/cl/product/123",
                  condition: "new",
                  conditionLabel: null,
                },
              ],
            },
          ],
          lastUpdate: null,
        },
      ],
    },
  });

  render(<App />);

  fireEvent.click(await screen.findByRole("link", { name: /Ghost of Yotei/i }));
  const usedBadge = await screen.findByText("Usado", { selector: "span" });
  expect(usedBadge).toBeInTheDocument();
  expect(usedBadge).toHaveClass("bg-red-600", "text-white");
  expect(screen.getByText("[Usado] Ghost Of Yotei")).toBeInTheDocument();
  expect(screen.getByText("Juego PS5 Ghost of Yotei")).toBeInTheDocument();
  expect(screen.getAllByText("Usado", { selector: "span" })).toHaveLength(1);
});

test("aggregateHistoryByDay agrupa múltiples tiendas por día y calcula el mínimo diario", () => {
  const daily = aggregateHistoryByDay([
    {
      id: 1,
      store: "falabella",
      bestPrice: 69990,
      bestNewPrice: 69990,
      condition: "new",
      recordedAt: "2026-12-01T14:00:00.000Z",
    },
    {
      id: 2,
      store: "paris",
      bestPrice: 59990,
      bestNewPrice: 59990,
      condition: "new",
      recordedAt: "2026-12-01T18:00:00.000Z",
    },
    {
      id: 3,
      store: "paris",
      bestPrice: 49990,
      bestNewPrice: 49990,
      condition: "new",
      recordedAt: "2026-12-03T15:00:00.000Z",
    },
  ]);

  expect(daily).toHaveLength(2);
  expect(daily[0].minPrice).toBe(59990);
  expect(daily[0].bestEntry.store).toBe("paris");
  expect(daily[0].stores.map((s) => s.store)).toEqual(["paris", "falabella"]);
  expect(daily[1].minPrice).toBe(49990);
});

test("muestra y actualiza el historial de precios al seleccionar un juego", async () => {
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/api/games")) {
      return Promise.resolve({
        data: {
          data: [
            { id: 1, name: "Ghost of Yotei", platform: "PS5", prices: [], lastUpdate: null },
            { id: 2, name: "Spider-Man 2", platform: "PS5", prices: [], lastUpdate: null },
          ],
        },
      });
    }

    if (url.includes("/api/games/2/history")) {
      return Promise.resolve({
        data: {
          data: {
            gameId: 2,
            summary: { currentBestPrice: 26990 },
            history: [
              {
                id: 10,
                store: "sniper",
                bestPrice: 64990,
                bestNewPrice: 64990,
                condition: "new",
                recordedAt: "2026-12-01T15:00:00.000Z",
              },
              {
                id: 11,
                store: "paris",
                bestPrice: 26990,
                bestNewPrice: 26990,
                condition: "new",
                bestOfferUrl: "https://www.paris.cl/sm2",
                recordedAt: "2026-12-05T15:00:00.000Z",
              },
            ],
          },
        },
      });
    }

    return Promise.resolve({
      data: {
        data: {
          gameId: 1,
          summary: { currentBestPrice: null },
          history: [],
        },
      },
    });
  });

  render(<App />);

  await screen.findByRole("link", { name: /Spider-Man 2/i });

  fireEvent.click(screen.getByRole("link", { name: /Spider-Man 2/i }));

  expect(
    await screen.findByRole("img", {
      name: "Gráfico de evolución diaria de precios",
    })
  ).toBeInTheDocument();
  expect(screen.getByText("Mínimo histórico")).toBeInTheDocument();
  expect(screen.getByText("Máximo histórico")).toBeInTheDocument();
  const paris = screen.getByRole("button", { name: "paris" });
  fireEvent.click(paris);
  expect(paris).toHaveAttribute("aria-pressed","true");
  expect(screen.getByLabelText("Fecha del historial")).toHaveAttribute("max","0");
});

test("permite buscar por alias, filtrar por presupuesto y guardar favoritos", async () => {
  window.history.replaceState(null, "", "/catalogo");
  localStorage.clear();
  const games = [
    { id: 1, name: "GTA 6", aliases: ["GTA VI"], platform: "PS5",
      prices: [{ store: "Paris", price: 40000 }], priceTrend: { previous: 50000, minimum: 45000 } },
    { id: 2, name: "Minecraft", platform: "PS4", prices: [{ store: "Paris", price: 20000 }] },
  ];
  axios.get.mockImplementation(async url => ({
    data: { data: url.endsWith("/api/games") ? games : { history: [] } },
  }));
  const view = render(<App />);
  expect(await screen.findByText("Ofertas destacadas")).toBeInTheDocument();
  expect(screen.getAllByText("−20%")).toHaveLength(2);
  expect(screen.getByText("Mínimo de 30 días")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Ordenar por"), { target: { value: "asc" } });
  expect(screen.getAllByRole("article")[0]).toHaveTextContent("Minecraft");
  fireEvent.change(screen.getByLabelText("Buscar juego"), { target: { value: "gta vi" } });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  fireEvent.click(screen.getByLabelText(/Guardar en favoritos GTA/));
  fireEvent.change(screen.getByLabelText("Precio máximo en pesos"), { target: { value: "30.000" } });
  expect(screen.queryByRole("article")).toBeNull();
  view.unmount();
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Favoritos (1)" }));
  expect(screen.getByRole("article")).toHaveTextContent("GTA 6");
  expect(screen.getByRole("article").querySelector("a")).toHaveAttribute("href", "/juego/gta-6-ps5");
});

test("abre enlaces antiguos, filtra las ofertas y vuelve al catálogo", async () => {
  window.history.replaceState(null, "", "/#/juego/9");
  const game = { id: 9, name: "Juego", platform: "PS5", prices: [
    { store: "Paris", price: 30000, condition: "used" },
    { store: "Sniper", price: 40000, condition: "new" },
  ] };
  axios.get.mockImplementation(async url => ({
    data: { data: url.endsWith("/api/games") ? [game] : { history: [] } },
  }));
  render(<App />);
  const table = await screen.findByRole("table", { name: "Comparación de precios" });
  fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "Nuevo" } });
  expect(table).not.toHaveTextContent("Paris");
  expect(table).toHaveTextContent("Sniper");
  fireEvent.click(screen.getByRole("link", { name: /Volver al catálogo/ }));
  expect(screen.getByRole("article")).toHaveTextContent("Juego");
  expect(window.location.hash).toBe("");
});

test("la alerta compara solo juegos nuevos y permite eliminar el objetivo", async () => {
  localStorage.clear();
  window.history.replaceState(null, "", "/juego/juego-ps5");
  const game = { id: 9, name: "Juego", platform: "PS5", prices: [
    { store: "Paris", price: 10000, condition: "used" },
    { store: "Sniper", price: 40000, condition: "new" },
  ], priceTrend: { days: 6, average: 50000, historicalLow: 37000 } };
  axios.get.mockImplementation(async url => ({
    data: { data: url.endsWith("/api/games") ? [game] : { history: [] } },
  }));
  render(<App />);
  await screen.findByText("Excelente precio");
  const field = screen.getByLabelText("Precio objetivo en pesos");
  fireEvent.change(field, { target: { value: "20000" } });
  fireEvent.click(screen.getByText("Crear alerta"));
  expect(screen.queryByText(/Objetivo alcanzado/)).toBeNull();
  fireEvent.change(field, { target: { value: "40000" } });
  fireEvent.click(screen.getByText("Cambiar"));
  expect(screen.getByText(/Objetivo alcanzado/)).toHaveTextContent("Sniper");
  fireEvent.click(screen.getByText("Eliminar"));
  expect(screen.queryByText(/Objetivo alcanzado/)).toBeNull();
});

test("ordena bajadas de nuevos, distingue récords y precios por tienda", async () => {
  localStorage.clear();
  const games = [
    { id: 11, name: "Primero", platform: "PS5", releaseDate: "2099-05-10",
      prices: [{ store: "Paris", price: 45000 }, { store: "Sniper", price: 60000 }],
      priceTrend: { previous: 50000, historicalLow: 40000, average: 50000, days: 5 } },
    { id: 12, name: "Segundo", platform: "PS5", prices: [
      { store: "Paris", price: 9000, condition: "used" }, { store: "Paris", price: 30000 }],
      priceTrend: { previous: 60000, historicalLow: 30000, average: 50000, days: 5 } }
  ];
  axios.get.mockResolvedValue({ data: { data: games } });
  render(<App/>);
  fireEvent.click(await screen.findByRole("button", { name: /Mayores bajadas/ }));
  expect(screen.getAllByRole("article")[0]).toHaveTextContent("Segundo");
  expect(screen.getAllByRole("article")[0]).toHaveTextContent("40%");
  fireEvent.click(screen.getByRole("button", { name: /Mínimos históricos/ }));
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByRole("article")).toHaveTextContent("Segundo");
  fireEvent.click(screen.getByRole("button", { name: /Próximos lanzamientos/ }));
  expect(screen.getByRole("article")).toHaveTextContent("2099");
  fireEvent.click(screen.getByRole("button", { name: "Filtrar por tienda" }));
  fireEvent.click(screen.getByLabelText("Sniper"));
  expect(screen.getByRole("article")).toHaveTextContent("60.000");
  fireEvent.click(screen.getByLabelText("Paris"));
  expect(screen.getByRole("article")).toHaveTextContent("45.000");
  fireEvent.click(screen.getByLabelText("Modo claro"));
  expect(document.documentElement.dataset.theme).toBe("light");
  fireEvent.click(screen.getByLabelText("Modo oscuro"));
});

test("excluye publicaciones y alertas digitales", async () => {
  localStorage.clear();
  window.history.replaceState(null, "", "/juego/15");
  const game = { id: 15, name: "Minecraft", platform: "PS5", prices: [
    { store: "Paris", price: 10000, condition: "used" },
    { store: "Sniper", price: 40000, condition: "new" },
    { store: "psstore", results: [{ name: "Minecraft", format: "digital", price: 20000,
      originalUSD: 20, fx: { rate: 1000, date: "2026-12-24" }, url: "https://store.playstation.com/" }] },
  ] };
  axios.get.mockImplementation(async url => ({
    data: { data: url.endsWith("/api/games") ? [game] : { history: [] } },
  }));
  render(<App/>);
  const table=await screen.findByRole("table",{name:"Comparación de precios"});
  expect(table).toHaveTextContent("Sniper");
  expect(table).not.toHaveTextContent("PlayStation Store");
  expect(screen.queryByLabelText("Formato de alerta")).toBeNull();
  expect(normalizePriceOffers(game.prices)).toHaveLength(2);
});

test("inicio lleva a consola y tiendas con precios físicos",async()=>{
  window.history.replaceState(null,"","/");
  const games=[{id:50,name:"Mario",platform:"Nintendo Switch",prices:[{store:"sniper",price:30000}]}];
  axios.get.mockResolvedValue({data:{data:games}});
  render(<App/>);
  fireEvent.click(await screen.findByRole("button",{name:/Nintendo Switch/}));
  expect(window.location.pathname).toBe("/catalogo");
  expect(screen.getByRole("article")).toHaveTextContent("Mario");
  fireEvent.click(screen.getByRole("button",{name:"Tiendas"}));
  fireEvent.click(screen.getByRole("link",{name:/Sniper/}));
  expect(window.location.pathname).toBe("/tienda/sniper");
  expect(screen.getByRole("article")).toHaveTextContent("30.000");
});

test("las fichas comparten su enlace canónico y las vistas privadas no se indexan", () => {
  const {metadata} = require("./seo");
  const page = metadata({name:"God of War Ragnarök",platform:"PS5",image:"/portada.png"},"/juego/3");
  expect(page.tags["og:url"]).toMatch(/\/juego\/god-of-war-ragnarok-ps5$/);
  expect(page.tags["og:image"]).toMatch(/^https:.*\/portada.png$/);
  expect(metadata(null,"/admin").tags.robots).toContain("noindex");
  expect(metadata(null,"/favoritos").tags.robots).toContain("noindex");
});
test("los datos de producto reflejan precios CLP y se eliminan al dejar la ficha",()=>{
  const {updateHead}=require("./seo");
  const game={name:"Prueba",platform:"PS5",prices:[{results:[
    {price:40000,url:"https://example.org/a"},{price:35000,url:"https://example.org/b"},
    {price:9000,fx:{rate:900},url:"https://example.org/c"}
  ]}]};
  updateHead(game,"/juego/prueba-ps5");
  expect(JSON.parse(document.getElementById("game-schema").textContent).offers)
    .toMatchObject({offerCount:2,lowPrice:35000,highPrice:40000,priceCurrency:"CLP"});
  updateHead(null,"/");
  expect(document.getElementById("game-schema")).toBeNull();
});

test("ordena las ofertas del día por ahorro y permite comparar juegos entre filtros",async()=>{
  localStorage.clear();
  window.history.replaceState(null,"","/catalogo");
  const games=[47000,39000,55000].map((price,i)=>({id:30+i,name:"Prueba "+i,platform:"PS5",
    prices:[{price,store:"Sniper",verifiedAt:Date.now()}],priceTrend:{average:50000,days:6}}));
  axios.get.mockResolvedValue({data:{data:games}});
  render(<App/>);
  fireEvent.click(await screen.findByRole("button",{name:"Ofertas del día"}));
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.getAllByRole("article")[0]).toHaveTextContent("Prueba 1");
  fireEvent.click(screen.getByLabelText("Comparar Prueba 1 PS5"));
  fireEvent.click(screen.getByRole("button",{name:"Videojuegos"}));
  fireEvent.click(screen.getByLabelText("Comparar Prueba 2 PS5"));
  expect(screen.getByRole("button",{name:"Comparar"})).toBeEnabled();
  fireEvent.click(screen.getByRole("button",{name:"Limpiar"}));
  expect(screen.queryByRole("button",{name:"Comparar"})).toBeNull();
});
