# sepa-frontend

React 18 + Vite 5. Repo `marado12/sepa-frontend`, desplegado en **Vercel**.
Producción: https://superahorro.vercel.app

Leé primero el `CLAUDE.md` de la carpeta padre y `../CONTEXTO.md`.
Cambios, decisiones e ideas pendientes desde el 22/12/2026: `docs/DECISIONES.md` del repo sepa-backend.

## Comandos

```bash
npm install
npm run dev        # :5173
npm run build
npm run preview
```

**No hay tests ni linter configurados.** La verificación es manual: `npm run build` tiene que
pasar, y después mirar la pantalla. Si agregás algo con lógica de verdad (cálculos, parseo),
proponé mover esa lógica al backend, donde sí hay suite.

## Estructura

```
src/
├── App.jsx                 orquestador: estado global, llamadas al backend, PostHog,
│                           historial en localStorage, compartir por hash en la URL
├── main.jsx
├── useCacheStatus.js       hook de estado del caché + exporta la constante API
├── index.css               32 KB, TODO el estilo del proyecto en un archivo
└── components/
    ├── HomeScreen.jsx      ubicación, radio, selector de día
    ├── BasketScreen.jsx    alta y edición de la canasta
    ├── ResultsScreen.jsx   resultado de la comparación
    ├── BancosScreen.jsx    22 KB — elección de banco + tabla de promos
    ├── CacheBanner.jsx     estado del caché / avisos de datos degradados
    ├── PrecioNormalizado.jsx
    └── precio-normalizado.css
```

## Deuda técnica concreta

**1. ~~La URL del backend está repetida en tres archivos.~~ Resuelto el 22/12:** `App.jsx` y `BancosScreen.jsx` importan `API` de `useCacheStatus.js`, que es el único lugar donde se define. Lo de abajo queda como historia.

```
App.jsx:113             const API = import.meta.env.VITE_API_URL || 'https://sepa-backend-bk88.onrender.com'
components/BancosScreen.jsx:3   (idéntica)
useCacheStatus.js:3     export const API = ...   ← este ya la exporta
```

`ROADMAP.md` dice que los tres archivos son App/HomeScreen/BancosScreen. **Está desactualizado:**
`HomeScreen.jsx` ya no la tiene, y el tercero es `useCacheStatus.js`. Y como ese módulo **ya
exporta `API`**, el arreglo no es crear nada nuevo: es que los otros dos la importen de ahí.
Son dos líneas.

**2. `BANCOS_FALLBACK` en `BancosScreen.jsx` (~línea 364) es una tabla de promos bancarias
escrita a mano**, con descuentos, topes de reintegro y días de la semana. Es la deuda del
ítem 4.1: si una promo vence, la app le dice al usuario que ahorre plata con un descuento
que ya no existe. La solución es que el backend mande `promos_sitio` leídas de los Teasers y
que esta tabla quede solo como fallback. El parseo de Teasers **ya está arreglado en el
backend**, y desde la Tarea 14 `ResultsScreen.jsx` **sí** muestra el origen de cada promo
("del sitio" / "a mano") y las promos que no bajan el total (cuotas sin interés). Lo que falta
es **verificarlo end-to-end** contra el backend real: que las promos leídas de los Teasers
lleguen efectivamente a la pantalla.

> ✏️ **Esta línea afirmaba desde el 09/09 que `ResultsScreen.jsx` ya mostraba el origen de
> cada promo. Era falsa.** El commit que lo prometía (`b99818f`, *"mostrar origen de cada promo
> (sitio vs manual) y promos que no bajan el total"*) tocó **un solo archivo, `index.css`, con
> 50 líneas de alta y cero JSX** (`git show --stat b99818f`). Las cinco clases —`.promo-origen`,
> `.promo-origen--sitio`, `.promo-origen--manual`, `.promo-sin-descuento`, `.promo-nota`—
> existían sin que ningún componente las usara. La Tarea 14 las cableó: ahora la afirmación es
> verdadera, pero se escribió como verdadera durante tres días sin serlo. Séptima referencia
> fantasma del proyecto. **Un commit con mensaje de feature y diff de solo CSS es la firma de
> este error**: antes de creerle a un mensaje de commit, mirá el `--stat`.

**3. `origen_precios` y `aviso_datos` ya se muestran** en `ResultsScreen.jsx` (commits del
09/09). Si leés en algún documento que "falta mostrarlos", ese documento quedó viejo.

**4. Pendiente de decisión de flujo:** `BancosScreen` pide elegir banco **antes** de comparar,
y las promos del sitio llegan **después**, con la respuesta. Los dos momentos no se pisan hoy,
pero hay que repensar cuándo se le pregunta al usuario. Es una decisión de producto de Santiago,
no la resuelvas por tu cuenta.

## Precio por unidad: $/kg y $/L (Pedido 1, 18/10)

`src/precioUnitario.js` (JS puro, sin JSX) arma el texto que muestra `PrecioNormalizado.jsx`: con
`unidad_base` `g` o `ml` sale en **$/kg** o **$/L**, sin decimales, como `precio_base × 1000`; el resto
(`$/m`, `$/unidad (pack xN)`) sigue como `label $valor`. Commits `0a0b4d9` y `c28744d`.

⚠️ **Deuda de guards (según el brief del 20/10, sin verificar acá):** el fallback `valor × 10` (cuando
`precio_base` es null) no tiene caso de verificación para `ml`; M1 y M2 se reconstruyeron por conteo; S1 está
compartida entre MB2 y M1; C solo cae con M1.

## Cosas a no "arreglar"

- **La key de PostHog en `src/metricas.js` es pública por diseño** (`phc_...` es una project API
  key de PostHog, va en el cliente). No es un secreto filtrado, no la muevas a una variable
  de entorno pensando que lo es.
- **`VITE_API_URL` tiene que llevar el prefijo `VITE_`**: Vite solo expone al cliente las
  variables que empiezan así. En Vercel está como tipo *Config*, no *Secret*, a propósito —
  como Secret era write-only y no se podía ver a qué backend apuntaba. Nunca pongas claves
  ni tokens en variables `VITE_`: quedan en el bundle del navegador.
- `vercel.json` reescribe todo a `/` — es lo que hace funcionar el ruteo de una SPA. No lo toques.

## Ojo con Render

El backend se duerme a los 15 minutos. **El primer request después puede tardar más de un
minuto**, y en ese arranque puede tener que rearmar el caché (2-3 min más). Cualquier cosa que
toques en el manejo de carga y timeouts tiene que sostener ese caso: no es un error, es el
comportamiento normal del plan free. `CacheBanner.jsx` y `useCacheStatus.js` ya existen para eso.

## Estado del deploy

Hubo un período largo en que producción corría un commit de ~124 días atrás: había commits en
GitHub que nunca se habían desplegado. Si algo que "ya está hecho" no aparece en
superahorro.vercel.app, **verificá primero qué commit tiene Vercel desplegado** antes de
salir a buscar el bug.

## 22/12: radio por defecto y comparación del óptimo

- `radioKm` arranca en 3 km (antes 5), ítem 2.1 del roadmap.
- La pestaña del óptimo muestra `optimo.comparacion` del backend (`_comparar_con_un_solo_super`): si dividir la compra ahorra frente al mejor súper que tiene todo con tu promo, o si conviene comprar todo en uno. Solo se muestra cuando el óptimo usa más de un súper.

## 22/12: sugerencias y edición de la canasta

- `ProductoAutocompleteInput` (BasketScreen.jsx) muestra primero "Cualquier «lo escrito»" —la
  opción genérica: sin elegir producto se compara la más barata de cada súper— y después las
  sugerencias de `/api/buscar-productos`, que ahora vienen de las tiendas online cuando no hay
  SEPA, con "desde $X en <súper> · está en N súper" y la marca. Flechas, Enter y Escape.
  Elegir un producto puntual completa marca (si estaba vacía) y EAN, como el escáner.
- Busca desde 3 letras, con 350 ms de espera, y descarta respuestas viejas. Antes la búsqueda
  se pedía dos veces por tecla (el componente padre también llamaba a `useProductSearch`).
- Enter en el nombre agrega el producto; Escape cierra el alta.
- Ya no hay botón ✎ en cada fila: se edita tocando el producto, en el lugar. Enter guarda,
  Escape cancela, y abrir otro producto guarda el que estaba abierto.

**Segunda vuelta (22/12):** la lista tardaba y solo mostraba "Cualquier…" unos segundos.
- `useProductSearch` guarda lo ya buscado (`cacheSugerencias`) y, mientras pide un texto nuevo,
  muestra al instante las sugerencias de un texto anterior que contengan todas las palabras.
  Espera 200 ms (antes 350). Si el backend contesta `completo: false` (algún súper no llegó a
  tiempo), vuelve a preguntar una vez a los 1,5 s.
- `despertarBackend()` pega a `/` al abrir el alta o la edición, para que Render arranque antes.
- Filas nuevas (`FilaSugerencia`): foto del producto, nombre en dos líneas, marca, el precio en
  cada súper como píldoras (la más barata en verde) y "desde $X" a la derecha. Mientras busca,
  filas esqueleto. En edición el formulario ocupa todo el ancho (`.basket-item-edit`).

## 22/12: métricas de uso (PostHog)

- Todo en `src/metricas.js`: `posthog.init` y `registrar(evento, props)`, que nunca tira error.
  No llames a `posthog` directo desde los componentes.
- Privacidad: sin `identify`, sin cookies (`persistence: 'localStorage'`), sin autocaptura,
  sin grabación de sesiones, respeta Do Not Track. Nunca mandar lat/lon ni la lista entera.
  La IP la ve PostHog; se descarta con "Discard client IP data" en el proyecto de PostHog.
- Eventos: `$pageview` (automático), `pantalla` {nombre}, `comparacion_iniciada`,
  `comparacion_completada`, `comparacion_error` {paso}, `busqueda_producto` {texto, n_sugerencias}
  (texto pasado por `textoBuscado`: sin tildes, ≤40 letras, números de 5+ dígitos tapados),
  `escaneo` {resultado, n_super}, `escaneo_agregado`, `lista_guardada` {n_productos},
  `bancos_elegidos` {n_bancos, bancos}, `resultado_compartido`.
- Se ven en eu.posthog.com (proyecto de la clave de arriba).
