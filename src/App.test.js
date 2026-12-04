import { render, screen } from "@testing-library/react";
import axios from "axios";
import App, { normalizePriceOffers } from "./App";

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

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
  expect(fallbackCovers).toHaveLength(2);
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

  const usedBadge = await screen.findByText("Usado");
  expect(usedBadge).toBeInTheDocument();
  expect(usedBadge).toHaveClass("bg-red-600", "text-white");
  expect(screen.getByText("[Usado] Ghost Of Yotei")).toBeInTheDocument();
  expect(screen.getByText("Juego PS5 Ghost of Yotei")).toBeInTheDocument();
  expect(screen.getAllByText("Usado")).toHaveLength(1);
});
