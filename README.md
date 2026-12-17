# 🎮 CotizacionesPlay - Frontend

Aplicación web en React 19 + Tailwind CSS 3 para comparar precios e historial diario de videojuegos PS4/PS5 en tiendas chilenas. Consume la API de `../backend-cotizacionesplay`.

> **Guía rápida para agentes de IA:** este README describe la estructura real actual del frontend, su integración con el backend, convenciones de UI y comandos de prueba/build.

---

## 🧠 Contexto arquitectónico para agentes IA

1. **Punto de entrada de estado y datos ([`src/App.js`](src/App.js))**:
   - Configura `API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"`.
   - Al montar, llama `GET ${API_URL}/api/games` e inicializa tanto `games` / `selectedGame` como `cooldowns` persistidos desde `game.nextUpdateAvailable`.
   - Al seleccionar un juego (o cambiar `historyDays` o tras actualizar precios), llama `GET ${API_URL}/api/games/:id/history` con `{ limit: 500, order: "asc", days }` (cancelando respuestas obsoletas si el usuario cambia rápido de juego).
   - `normalizePriceOffers(prices)` aplana `prices` (soporta tanto objetos anidados `{ store, results: [...] }` del backend actual como ofertas planas) y ordena de menor a mayor precio.
   - `GameCover` muestra la carátula y un fallback estilizado con título y plataforma si `game.image` falta o falla `onError`.
   - Al pulsar **Actualizar Precios**, llama `POST ${API_URL}/api/games/:id/update`, actualiza precios en estado, maneja errores parciales por tienda y `429` de cooldown, y refresca el historial.
2. **Historial de precios por día ([`src/PriceHistorySection.js`](src/PriceHistorySection.js))**:
   - Se renderiza debajo del bloque de carátula y precios actuales.
   - `aggregateHistoryByDay(entries)` agrupa los registros por día calendario local (`YYYY-MM-DD`), calcula el mínimo diario global, el mínimo nuevo y el mínimo por tienda en cada día.
   - Incluye selectores de rango (`7 días`, `30 días`, `90 días`, `Todo`), filtro dinámico por tienda, 4 tarjetas KPI (**Mínimo histórico**, **Mínimo nuevo**, **Máximo histórico**, **Mejor actual**), gráfico SVG interactivo con hover (`DailyPriceChart`, sin librerías externas) y lista cronológica inversa por día con variación respecto al día anterior.
3. **Tema visual y badges**:
   - Paleta oscura `zinc-950` / `zinc-900` / `zinc-800` con acento azul PlayStation (`#0070d1` / `#38bdf8`).
   - Badges de condición: `Usado` (`bg-red-600 text-white`) y `Reacondicionado` (`bg-amber-600 text-white`).
   - Badges de plataforma: SVG para `PS5` (`/static/logos/ps5logo.svg`), badge azul `#003791` para `PS4`.
4. **Compatibilidad con mocks en tests**:
   - En [`src/App.js`](src/App.js), `fetchGameHistory` verifica `payload && !Array.isArray(payload)` para no romperse cuando tests simples mockean `axios.get` devolviendo siempre `{ data: { data: [...] } }`.

---

## 📋 Requisitos y Variables de Entorno

- **Node.js 18+** y **npm**
- Backend corriendo en local o producción.

| Variable | Descripción | Desarrollo (`.env`) | Producción (`.env.production`) |
| --- | --- | --- | --- |
| `REACT_APP_API_URL` | URL base de la API backend | `http://localhost:3001` | `https://backend-cotizacionesplay-fklg.onrender.com` |

> **Importante (Create React App):** `REACT_APP_API_URL` se incrusta en tiempo de build (`npm run build`). Si cambia la URL del backend en producción, es obligatorio actualizar `.env.production` (y la variable de build en Cloudflare Workers Builds si aplica) y recompilar.

---

## 🚀 Comandos

```bash
# Instalar dependencias
npm install

# Desarrollo (http://localhost:3000)
npm start

# Ejecutar tests en modo no interactivo (recomendado para CI / agentes)
# En PowerShell: $env:CI="true"; npm test -- --watchAll=false
CI=true npm test -- --watchAll=false

# Build de producción en ./build
npm run build
```

---

## 📁 Estructura del Proyecto

```text
frontend-cotizacionesplay/
├── .env.example
├── .env.production               # REACT_APP_API_URL para producción
├── wrangler.jsonc                # Cloudflare Workers Static Assets (directory: "./build")
├── tailwind.config.js
├── package.json                  # React 19, react-scripts 5, axios, lucide-react, Tailwind 3
├── public/
│   ├── index.html
│   ├── manifest.json
│   └── static/
│       ├── imagenes/             # Portadas locales referenciadas como /static/imagenes/*
│       └── logos/                # ps5logo.svg
└── src/
    ├── index.js
    ├── index.css                 # Directivas @tailwind
    ├── App.js                    # Layout principal, selector, precios actuales y cooldowns
    ├── PriceHistorySection.js    # aggregateHistoryByDay, gráfico SVG diario y tabla por día
    ├── App.test.js               # Tests con Jest + React Testing Library (axios mockeado)
    └── setupTests.js
```

---

## ☁️ Despliegue (Cloudflare Workers)

El frontend se publica como **Cloudflare Worker con Static Assets** en <https://frontend-cotizacionesplay.mrlokendero.workers.dev>, sirviendo `./build` según [`wrangler.jsonc`](wrangler.jsonc):

```bash
npm run build
npx wrangler deploy
```

## 🧪 Tests para agentes IA

- Los tests unitarios viven en [`src/App.test.js`](src/App.test.js) y mockean `axios` por completo.
- Al agregar endpoints o llamadas nuevas en `App.js`, asegurarse de usar `axios.get` / `axios.post` con manejo defensivo o actualizar los mocks en `App.test.js`.
- Verificar siempre con `npm test -- --watchAll=false` (con `CI=true`) y `npm run build` antes de dar una tarea por terminada.

## 📄 Licencia

ISC
