# Cotizaciones Play · Frontend

Compara precios de juegos físicos de PlayStation, Nintendo Switch y Xbox en tiendas chilenas. Busca por nombre o alias, filtra por plataforma y presupuesto, ordena por precio o descuento y guarda favoritos en tu navegador.

[Abre Cotizaciones Play](https://frontend-cotizacionesplay.mrlokendero.workers.dev) · [Repositorio del backend](https://github.com/ferdawa/backend-cotizacionesplay)

El catálogo muestra el mejor precio disponible, su condición y la cantidad de tiendas con ofertas registradas. Cuando hay historial reciente comparable, las tarjetas de juegos nuevos muestran la variación respecto a la medición anterior y si el precio iguala o mejora el mínimo de 30 días. Cada juego tiene un enlace directo con el formato `/#/juego/<id>` y un historial filtrable por tienda y período.

---

## 🧠 Contexto arquitectónico para agentes IA

1. **Punto de entrada de estado y datos ([`src/App.js`](src/App.js))**:
   - Configura `API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"`.
   - Al montar, llama `GET ${API_URL}/api/games` e carga el catálogo y los cooldowns de `game.nextUpdateAvailable`. La selección se deriva del enlace del juego o del primer juego del catálogo.
   - Al seleccionar un juego (o cambiar `historyDays` o tras actualizar precios), llama `GET ${API_URL}/api/games/:id/history` con `{ series: "daily", days }` (cancelando respuestas obsoletas si el usuario cambia rápido de juego).
   - `normalizePriceOffers(prices)` aplana `prices` (soporta tanto objetos anidados `{ store, results: [...] }` del backend actual como ofertas planas) y ordena de menor a mayor precio.
   - `GameCover` muestra la carátula y un fallback estilizado con título y plataforma si `game.image` falta o falla `onError`.
   - Al pulsar **Actualizar Precios**, llama `POST ${API_URL}/api/games/:id/update`, actualiza precios en estado, maneja errores parciales por tienda y `429` de cooldown, y refresca el historial.
2. **Catálogo ([`src/Catalog.js`](src/Catalog.js))**
   - Muestra precios por tarjeta, ofertas destacadas, búsqueda, filtros y favoritos en `localStorage`.
3. **Historial de precios por día ([`src/PriceHistorySection.js`](src/PriceHistorySection.js))**:
   - Se renderiza debajo del bloque de carátula y precios actuales.
   - `aggregateHistoryByDay(entries)` agrupa los registros por día calendario local (`YYYY-MM-DD`), calcula el mínimo diario global, el mínimo nuevo y el mínimo por tienda en cada día.
   - El servidor agrupa por día de Chile, formato y tienda. El gráfico SVG compara mínimos diarios con filtros por tienda y estado, rangos de 7, 30, 90 y 365 días e historial completo.
4. **Tema visual y badges**:
   - Paleta oscura `zinc-950` / `zinc-900` / `zinc-800` con acento azul PlayStation (`#0070d1` / `#38bdf8`).
   - Badges de condición: `Usado` (`bg-red-600 text-white`) y `Reacondicionado` (`bg-amber-600 text-white`).
   - Badges de plataforma: SVG para `PS5` (`/static/logos/ps5logo.svg`), badge azul `#003791` para `PS4`.
5. **Compatibilidad con mocks en tests**:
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

## Validación automática

GitHub Actions valida cada PR a main y cada push a main con Node 24 y Linux estándar en repositorios públicos. También se puede ejecutar manualmente. No se publican artefactos ni se guardan cachés de Actions.

Con npm ci y npm run build se ejecutan las pruebas antes de compilar y se genera el servicio offline. En Cloudflare Pages conserva npm run build como comando de compilación para que una prueba fallida detenga la publicación.

## Administración de enlaces

Entra en `/admin` o usa **Administrar enlaces** al pie del catálogo. Usa la clave ADMIN_TOKEN del backend exclusivamente en el formulario. Nunca la incluyas en REACT_APP_API_URL ni en las variables de compilación. El panel conserva la clave en memoria hasta salir o recargar.

Selecciona el juego y su plataforma. Pega una ficha pública de cualquiera de las 17 tiendas, prueba la lectura y guarda el enlace. Para Ghost of Yotei en PS5 puedes cargar dos enlaces históricos de ejemplo. Si hay un bloqueo, el enlace todavía permite visitar la tienda desde la página del juego. La actualización de precios del catálogo sigue su programación habitual.

En **Catálogo**, edita el título, los alias, la plataforma, la edición y la URL de la portada. Crea una ficha independiente para cada variante para evitar mezclar historiales. Eliminar retira el juego del listado y conserva su historial.

En **Enlaces**, usa **Actualizar solo** para consultar y publicar los precios de una tienda sin modificar las otras. En **Estado**, consulta el último resultado por tienda, la cola y la memoria de Node. Los diagnósticos se reinician al reiniciar el backend.

## Explorar precios

- **Mayores bajadas** ordena por descuento porcentual desde la consulta anterior. **Mínimos históricos** incluye empates con la mejor oferta nueva registrada. Los precios de usados y reacondicionados quedan fuera de ambas comparaciones.
- El promedio de 30 días usa el mínimo de cada día con datos previos. Al filtrar una tienda se muestran sus precios, comparados con el historial del mercado.
- **Próximos lanzamientos** ordena fechas en horario de Chile y muestra preventas sin fecha al final. En /admin se puede editar la fecha y marcar una preventa.
- **/favoritos** y **Mis alertas** permiten activar avisos del navegador. Se guardan por dispositivo. Al abrir la página y cada cinco minutos mientras está visible se comprueban los objetivos y bajadas de favoritos. No se envían avisos con la página cerrada ni se necesita un proveedor de notificaciones.

## Portada y catálogo físico

En `/` se muestran accesos por consola, ofertas, estrenos y títulos recién añadidos. El catálogo completo está en `/catalogo`, el directorio en `/tiendas` y las ofertas de cada comercio en `/tienda/:id`. Ripley, PC Factory y SP Digital necesitan enlaces de producto en Administración. Hites combina catálogo y enlaces. SP Digital es el nombre de la tienda.

Se excluyen ofertas rotuladas como descargas, cuentas y códigos. El texto comercial puede ser incompleto. Confirma con la tienda el contenido de la caja. Las fichas muestran los campos técnicos disponibles y el origen de los datos importados. La fecha de preventa de un comercio puede cambiar.

## Catálogo y diseño

La cuadrícula usa cuatro columnas en escritorio y dos hasta 720 px. Los filtros pasan a un diálogo hasta 900 px. El navegador recuerda tema, vista, favoritos y sugerencias recientes. La especificación visual está en [Design DNA](docs/design-dna.json). La herramienta se usa localmente y no se requiere para compilar ni desplegar.

## SEO y enlaces compartidos

El comando de producción genera las fichas HTML, los metadatos de Open Graph y el sitemap antes de preparar la caché offline. Mantén `catalog-seo.json` sincronizado con los nombres, plataformas y portadas del catálogo al publicar juegos nuevos. Los cambios administrativos aparecen en la aplicación al consultar la API, pero los enlaces para redes sociales requieren una nueva compilación. Los precios se consultan en vivo y no se incrustan en las fichas estáticas. La URL pública se define en `src/seo.js` y `public/robots.txt`.

Para probar la caché, abre una ficha en línea, recarga cuando el servicio offline esté activo y vuelve a recargar sin conexión. El catálogo guardado debe mostrar el último estado disponible. El historial requiere conexión.

### Actualización automática y medición

Cloudflare ejecuta `worker.mjs` únicamente para `/sitemap.xml`. Consulta el catálogo de Render sin lanzar scrapers y guarda la respuesta 15 minutos por ubicación. Ante errores o demoras de más de ocho segundos entrega el XML estático. Las fichas nuevas usan la aplicación hasta la próxima actualización del HTML estático para redes sociales.

El navegador genera JSON-LD de producto con precios CLP enlazados, excluyendo conversiones aproximadas. Al navegar fuera de la ficha o utilizar el catálogo sin conexión se elimina el marcado. Sharp genera portadas WebP de 256 y 512 píxeles durante la compilación.

En Search Console usa la propiedad de prefijo de URL con la dirección pública y envía `sitemap.xml` después de verificar la etiqueta HTML. La variable de compilación `GOOGLE_SITE_VERIFICATION` permite reemplazar el identificador público. Web Analytics se incluye una sola vez en el HTML público. Para cambiar el identificador público define `CF_WEB_ANALYTICS_TOKEN` en la compilación. Un valor vacío desactiva la integración. Evita activar simultáneamente la inyección automática.

## Inteligencia de precios

- **Ofertas del día** considera ofertas físicas nuevas verificadas en la fecha de Santiago con al menos un 1% de ahorro frente al promedio de mínimos diarios previos de los últimos 30 días. Ordena por porcentaje, luego por ahorro en pesos y finalmente por precio. Los filtros afectan las ofertas candidatas. El promedio siempre considera todas las tiendas.
- **Consejo de compra** requiere al menos tres días con registros y una consulta de menos de 24 horas. Una diferencia de al menos 10% por debajo del promedio sugiere comprar y de al menos 10% por encima sugiere esperar. Es una referencia histórica, sin predicción de precios.
- **Comparar** admite de dos a cuatro juegos en la misma sesión de navegación. Compara precios de copias físicas nuevas.
- **Evolución por tienda** calcula un mínimo por día y muestra la diferencia entre el primer y el último dato del período. Los días sin observaciones no se imputan.
- **Vigencia** utiliza la fecha de consulta de cada oferta. Solo muestra stock informado para una oferta marcada por la tienda con menos de 24 horas de antigüedad. Una copia offline no entra en el ranking ni genera consejos de compra.

Estos cálculos usan el catálogo y el historial que ya consulta la aplicación. No disparan scraping ni requieren tareas programadas o servicios de pago.

## Portada y revisión de ofertas

El catálogo base tiene 200 fichas de juegos físicos. La portada presenta precios recientes, bajas respecto del registro previo, mínimos históricos, lanzamientos y una selección por consola. Los favoritos se usan en el navegador para recomendar títulos por consola, género y desarrollador. Más vistos cuenta consultas al historial desde el arranque de la API, limita las repeticiones por minuto y omite fichas sin actividad en las últimas 24 horas.

Las ofertas distinguen estado, canal de venta y región cuando hay datos. Se excluyen códigos, cuentas y Game-Key Cards identificadas. Conviene verificar el soporte físico con la tienda si la publicación no detalla el contenido.

En la ficha se puede reportar una oferta desde su fila. En /admin, la pestaña Revisión permite resolver reportes, aprobar juegos, revisar la cobertura por tienda y actualizar hasta seis juegos con problemas por lote. El panel diferencia las tiendas con precio de las que ofrecen copias nuevas.

## Cuentas y alertas por correo

Mi cuenta permite crear una cuenta propia con correo y contraseña o utilizar Google. El modo invitado conserva favoritos y objetivos en el navegador. Al iniciar sesión se usan los datos de la cuenta. Para copiar los corazones locales, selecciona **Importar favoritos de este navegador**. Al cerrar sesión vuelven a verse los datos del invitado.

Los cambios se guardan en el servidor. Otro dispositivo los recibe al volver a la pestaña, al usar **Sincronizar ahora** o al consultar la sesión cada cinco minutos con la página visible.

Para recibir avisos, confirma tu dirección y marca **Recibir alerta por correo** al crear el objetivo en la ficha. La casilla de un objetivo guardado permite activar o cancelar futuros envíos. El enlace al pie del mensaje también permite cancelar un aviso.

El Worker enruta POST /api/account al backend y conserva únicamente las cookies de sesión y de Google. Esta ruta requiere el Worker, incluso en pruebas locales de integración. Las respuestas privadas no se almacenan en la caché offline. Las variables de Google y Gmail se configuran en el [backend](https://github.com/ferdawa/backend-cotizacionesplay#cuentas-y-correo). No se necesitan claves en la compilación del frontend. La pestaña Gmail del panel permite autorizar el remitente y enviar una prueba únicamente a esa dirección.
