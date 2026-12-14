# Administración de las 66 tiendas

Manual de operación del catálogo de plantillas. Aquí está **qué es cada archivo, quién toca qué y cómo se edita, valida y publica** sin romper nada.

- Inventario completo (las 66, con rubro, productos y precios): [`INVENTARIO.md`](INVENTARIO.md)
- Último diagnóstico técnico: `informes/auditoria-<fecha>.md`
- Guía antigua, más artesanal: [`EDITAR.md`](EDITAR.md)

---

## 0. Resumen en 10 líneas

1. Cada tienda es una carpeta independiente: `modelos/<id>/index.html`.
2. Su diseño vive en `assets/theme-<id>.css` (colores, tipografía, medidas).
3. Sus productos, precios, stock y WhatsApp viven en el bloque JSON `store-data` del HTML.
4. El **editor visual** (`editor.html`) edita todo eso con vista previa y guarda con copia `.bak`.
5. El proyecto está bajo **git**: cualquier cambio se puede revertir.
6. `tools/auditar.mjs` revisa integridad y calidad de las 66.
7. `tools/publicar.mjs` genera un sitio estático limpio en `dist/`, con SEO absoluto y WhatsApp inyectado.
8. `tools/nueva-tienda.mjs` clona una plantilla en una tienda nueva.
9. **Nunca** se publican `editor.html` ni `serve.ps1`.
10. El flujo es: editar → auditar → publicar → revisar.

---

## 1. Requisitos y arranque

Requisitos ya instalados en esta laptop: **Node.js 18+** y **Git**.

Abre PowerShell en la carpeta del sitio:

```powershell
cd "E:\plantillas-clone_2026-12-09_completo\plantillas-clone"
```

Levanta el servidor local (galería + editor):

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

- Galería: <http://localhost:8099/>
- Editor: <http://localhost:8099/editor.html>
- Servidor de archivos + API de guardado. Solo escucha en `localhost`.

Atajos: `serve.cmd` (galería) y `editar.cmd` (abre el editor directamente). También hay un acceso directo en el escritorio: **Editor Plantillas ECN**.

El servidor se queda abierto en esa ventana. Para cerrarlo: `Ctrl + C`.

> El editor **solo guarda** si abres la página desde `serve.ps1`. Con doble clic (`file://`) se ve, pero no guarda.

---

## 2. Mapa del proyecto

```
plantillas-clone/
├─ index.html                 Galería: 66 tarjetas, buscador y vista previa
├─ editor.html                Editor visual (no publicar)
├─ serve.ps1                  Servidor local + API de guardado (no publicar)
├─ tiendas.config.json        Dominio, WhatsApp y reglas de publicación
├─ package.json               Atajos npm
├─ INVENTARIO.md              Fichas de las 66 tiendas (generado)
├─ ADMINISTRACION.md          Este manual
├─ EDITAR.md                  Guía manual antigua
├─ modelos/
│  └─ <id>/index.html         Una tienda completa y autónoma
├─ assets/
│  ├─ style.css               Base común del catálogo
│  ├─ studio.css, catalog-*.css, brand-universe.css,
│  │  storefront-pro.css, sector-experience.css,
│  │  professional-collection.css, pharmacy-collection.css
│  ├─ theme-<id>.css          Variables de diseño de cada tienda
│  ├─ cover-<id>.jpg          Portada de la galería
│  ├─ app.js                  Carrito, filtros, búsqueda, compartir
│  └─ img/remote/             893 fotos locales (Pexels + arte)
├─ tools/
│  ├─ lib.mjs                 Utilidades comunes
│  ├─ auditar.mjs             Diagnóstico de integridad
│  ├─ normalizar.mjs          Limpieza de datos (idempotente)
│  ├─ inventario.mjs          Genera INVENTARIO.md
│  ├─ nueva-tienda.mjs        Clona una plantilla en una tienda nueva
│  ├─ publicar.mjs            Genera el sitio estático en dist/
│  └─ previsualizar.mjs       Sirve dist/ para revisar antes de subir
├─ informes/                  Resultados de auditoría (fecha)
└─ dist/                      Salida de publicación (ignorada por git)
```

**Regla de oro:** el código fuente es `modelos/` + `assets/`. `dist/` es desechable y se regenera.

---

## 3. Cómo está hecha una tienda

### 3.1 Capas

| Capa | Archivo | Qué controla |
|---|---|---|
| Estructura y textos | `modelos/<id>/index.html` | Secciones, textos, productos visibles, carrito, SEO |
| Diseño | `assets/theme-<id>.css` | 164 variables `--st-*` (color, tipografía, tamaños, grillas) |
| Motor compartido | `assets/app.js` + CSS base | Carrito, filtros, búsqueda, modal, compartir |
| Datos | `<script id="store-data">` dentro del HTML | Negocio, moneda, WhatsApp y array de productos |
| Variante visual | atributos del `<body>` | `data-impact-layout`, `data-brand`, `data-luxe`, `data-universe`… |

Las 66 comparten la misma base (`catalog-hd catalog-impact store-body template-store`); lo que cambia es el tema y los atributos de variante del `<body>`. Por eso arreglar `app.js` o `style.css` afecta a todas.

### 3.2 `store-data` (la fuente de verdad comercial)

```json
{
  "name": "ATELIER",
  "whatsapp": "51987654321",
  "currency": "S/",
  "requestMode": false,
  "employmentMode": false,
  "products": [
    {
      "id": "p1",
      "name": "Blazer verde esmeralda",
      "price": 139,
      "old": 0,
      "stock": 12,
      "category": "Blazers",
      "description": "Explora esta opción…",
      "hasPhoto": false,
      "image": "../../assets/img/remote/pexels-8400221.jpg",
      "fallback": "../../assets/img/remote/art-moda-moda-hero.webp"
    }
  ]
}
```

Reglas:

- `price` y `old`: números, sin símbolo ni comas. `old: 0` = sin oferta.
- `old` debe ser **mayor** que `price`; si no, la oferta se descarta al normalizar.
- `stock: 0` oculta la compra.
- `id` único: conecta tarjeta, carrito, ficha y modal.
- `whatsapp`: solo dígitos, formato país+número (`51987654321`).
- `image`/`fallback`: ruta relativa desde la carpeta del modelo (`../../assets/...`) o URL absoluta.

La tarjeta visible repite parte de esos datos en atributos (`data-id`, `data-name`, `data-category`, `data-price`, `data-offer`). El editor y `normalizar.mjs` los mantienen sincronizados.

### 3.3 Tema

Cada `assets/theme-<id>.css` define variables en `:root`. Las más útiles:

```css
--st-accent:#9E174B;      /* botones, precios, enlaces activos */
--st-ink:#231B29;         /* texto principal */
--st-page-bg:#FFFCFA;     /* fondo general */
--st-hero-bg:#F2D8DF;     /* fondo de portada */
--st-header-bg:#FFFFFF;   /* cabecera */
--st-footer-bg:#231B29;   /* pie */
--st-font:Georgia, serif; /* tipografía */
--st-grid-cols:4;         /* productos por fila */
```

El editor expone las 168 variables agrupadas. No edites `style.css` para cambiar colores: los tokens del tema lo sobrescriben.

### 3.4 Qué edita el editor y qué no

| Pestaña | Sí edita |
|---|---|
| **Textos** | Nombre, WhatsApp, moneda, todos los `data-theme-text`, `<title>` y meta description |
| **Diseño** | Todas las variables del tema, con selector de color |
| **Productos** | Nombre, categoría, precio, precio anterior, stock, imagen, descripción; añadir/eliminar |
| **Destacados** | Tarjetas destacadas de la portada: producto vinculado, título, categoría, precio, imagen y visibilidad de la sección |
| **Imágenes** | Hero, logo y `og:image` (URL o archivo incrustado ≤ 1.5 MB) |
| **JSON** | `store-data` completo y CSS del tema, con validación |
| **Código** | Cualquier archivo de texto del proyecto (HTML de todas las tiendas, CSS, JS, JSON, MD…), con copia `.bak` y validación de rutas |

**No edita** (requiere edición manual o pedírmelo):

- Textos estáticos del pie: “Elige tus favoritos, a tu manera.”, “Explorar categorías”, “Tu compra”, “Atención al cliente”.
- Enlaces de navegación por categoría (`data-market-category`) y sus nombres.
- La tarjeta de la galería (`index.html` de la raíz).
- La estructura de secciones ni los textos del modal de compartir.
- El logo como archivo del sistema (solo URL o incrustado).

---

## 4. Reparto de trabajo

| Tarea | Tú | Yo |
|---|---|---|
| Cambiar textos, precios, stock, fotos de una tienda | Editor visual | — |
| Cambiar colores y tipografía | Editor → Diseño | — |
| Revisar que todo esté íntegro | `npm run auditar` | Diagnóstico e informe |
| Crear una tienda nueva desde plantilla | `npm run nueva:tienda -- …` | Prepararla y revisar |
| Cambios masivos (66 tiendas, precios, WhatsApp) | — | Script + auditoría |
| Textos estáticos, navegación, galería | — | Edición asistida |
| Publicar y resolver SEO/dominio | `npm run publicar` | Configurar y verificar |
| Revertir un cambio | `git` | Recuperación |

Cuando me pidas un cambio, dime **qué tienda** (`id`), **qué campo** y **qué valor**. Ejemplo: “en `moda`, sube todos los precios 10% y pon WhatsApp 51987654321”.

---

## 5. Procesos

### P1 · Editar una plantilla existente (visual)

1. Arranca el servidor: `npm run servir`.
2. Abre <http://localhost:8099/editor.html>.
3. Elige la plantilla en el selector superior.
4. Edita en las pestañas. El panel derecho muestra la vista previa.
5. `Ctrl + S` o **Guardar cambios**.
6. Verifica: `npm run auditar`.
7. Recarga la tienda con `Ctrl + F5`.

El guardado deja `modelos/<id>/index.html.bak` y `assets/theme-<id>.css.bak`.

### P2 · Personalizar una plantilla para un cliente real

Checklist en orden:

1. **Negocio**: nombre, moneda y WhatsApp (Textos → Datos del negocio). El nombre ahora actualiza también el logo textual, `<title>`, `og:title` y el modal de compartir.
2. **Identidad**: logo (Imágenes → Logo) o inicial + subtítulo (`brand_mark`, `brand_subtitle`).
3. **Portada**: hero (Imágenes → Portada) y textos `setting_tagline`, `setting_description`, `hero_cta`.
4. **Productos**: reemplaza los 6–12 de demostración por los reales (Productos). Precios sin símbolo, stock real, categorías coherentes.
5. **Fotos**: sube las fotos reales a `assets/img/` y usa `../../assets/img/mi-foto.jpg`. Para muchas fotos, usa la pestaña Productos o el JSON.
6. **Categorías**: si cambias categorías, actualiza también los enlaces de navegación y pie (manual; avísame).
7. **Diseño**: acento, fondos, tipografía y grilla según la marca.
8. **SEO**: título y meta descripción con el negocio real.
9. **Textos estáticos del pie**: revisar que no quede texto genérico.
10. **Auditar** y **publicar**.

### P3 · Crear una tienda nueva desde una plantilla

```powershell
npm run nueva:tienda -- --base moda --id atelier --nombre "ATELIER" --whatsapp 51987654321 --categoria "Moda" --descripcion "Ropa de autor en Lima."
```

Qué hace:

- Copia `modelos/moda` → `modelos/atelier`.
- Copia `theme-moda.css` → `theme-atelier.css` y `cover-moda.jpg` → `cover-atelier.jpg`.
- Cambia `data-store-key`, la clase `template-moda`, el nombre y el WhatsApp.
- Quita los enlaces “Administrar” del sitio original.
- Añade la tarjeta a la galería y actualiza contadores.
- No toca los productos de demostración: edítalos después.

Opcional: `--sin-galeria` si no quieres que aparezca en el catálogo.

Después:

```powershell
npm run auditar
npm run servir      # editar productos/fotos
npm run publicar -- --tienda atelier
```

### P4 · Productos y precios

**Pocos cambios:** pestaña Productos.

**Cambio masivo o preciso:** pestaña JSON (`store-data`) o pedírmelo. Reglas:

- `price` y `old` numéricos; `old > price` para que haya oferta.
- No repitas `id`.
- Si añades un producto en JSON, el editor crea la tarjeta visible al sincronizar. Revisa la vista previa: la tarjeta se clona de la última.
- Para cambiar solo el precio visible sin el JSON, el carrito quedará desincronizado. Usa siempre el editor.

**Descuento masivo** (ejemplo, 10% en `moda`): pídemelo o edita el JSON. El script `normalizar.mjs` redondea y valida después.

### P5 · Fotos

- Fotos de producto: guarda en `assets/img/` (JPG/WebP, ~1200 px) y referencia `../../assets/img/archivo.jpg`.
- Reemplazo sin tocar HTML: conserva el nombre del archivo en `assets/img/remote/`.
- Las tarjetas suelen tener `src` y `srcset`; el editor elimina `srcset` al cambiar la imagen.
- El hero usa `data-theme-asset="hero"`.
- **Portada de FARO SUR (`tecnologia`) por carpeta:** las fotos de la portada ya no están fijas en el HTML; salen de `assets/img/portada/`. Deja ahí las fotos que quieras (cualquier cantidad y nombre), ejecuta `ACTUALIZAR-PORTADA.cmd` y recarga. El script recorta a 1500×1000, genera las copias en `assets/img/portada/web/` y la lista `portada.json`. Si pones `portada.mp4` en esa carpeta, la portada reproduce el video.
- La portada de la galería es `assets/cover-<id>.jpg`; para cambiarla, reemplaza el archivo conservando el nombre (o usa el mismo nombre del nuevo).
- El editor incrusta archivos ≤ 1.5 MB en base64. Para catálogos grandes, usa archivos en disco: el HTML queda liviano.

### P6 · Diseño (colores y tipografía)

1. Editor → **Diseño**.
2. Ajusta `Base` (acento, tinta, fondo, fuente) y luego las secciones.
3. Guarda y revisa en móvil (estrecha la ventana).
4. Si un cambio rompe el contraste, revierte con git.

### P7 · Validar antes de publicar

```powershell
npm run auditar
```

Revisa:

- **0 errores**.
- Advertencias esperadas: WhatsApp vacío (si aún no lo configuras) y `og:url`/`og:image` relativos (se corrigen al publicar).
- Informe completo en `informes/auditoria-<fecha>.md`.

La auditoría comprueba: JSON válido, ids únicos, tarjetas ↔ productos, precios, ofertas, stock, imágenes existentes, variables del tema, SEO, galería y enlaces.

> Si cambiaste fotos de la portada de `tecnologia`, ejecuta `ACTUALIZAR-PORTADA.cmd` antes de auditar y publicar: `dist/` copia lo que esté en `assets/img/portada/`.

### P8 · Publicar la galería completa

1. Define el dominio en `tiendas.config.json`:

```json
{
  "dominio": "https://tudominio.com",
  "whatsapp": "51987654321",
  "moneda": "S/",
  "salida": "dist",
  "limpiarMarcaDemo": true,
  "excluir": [],
  "tiendas": {}
}
```

2. Genera:

```powershell
npm run publicar
```

3. Sube **el contenido** de `dist/` (no la carpeta) al hosting.

Antes de subir, revísalo servido como quedará:

```powershell
npm run publicar
npm run previsualizar     # http://localhost:8100/
```

Qué hace el publicador:

- Copia galería, modelos, CSS, JS e imágenes.
- Excluye `editor.html`, `serve.ps1`, `tools/`, `informes/` y `.bak`.
- Inyecta el WhatsApp configurado en cada `store-data`.
- Convierte `og:url`, `og:image`, `twitter:image` y enlaces de compartir a absolutos.
- Elimina los enlaces “Administrar” del sitio original.
- Reemplaza “Catálogo demostrativo” por “Tienda oficial” y “Colección ECN” por “Inicio”.
- Genera `sitemap.xml` y `robots.txt`.
- Con `excluir: ["empleos"]` omite modelos; con `tiendas.<id>.publicar: false` también.

### P9 · Publicar una tienda individual

```json
{
  "dominio": "https://atelier.pe",
  "whatsapp": "51987654321",
  "tiendas": {
    "moda": { "slug": "atelier", "nombre": "ATELIER", "publicar": true }
  }
}
```

```powershell
npm run publicar -- --tienda moda
```

Salida: `dist/atelier/` con **solo los assets usados** (~1–2 MB), `index.html` en la raíz, rutas reescritas, WhatsApp y SEO absolutos. Sube esa carpeta como sitio independiente.

- `slug`: nombre de la carpeta/URL. Si no lo defines, usa el `id`.
- `nombre`: sobrescribe el nombre visible y `store-data`.
- `whatsapp`: por tienda; si falta, usa el global.
- `publicar: false`: la omite de la galería y de la publicación masiva.

### P10 · Actualizar y revertir

**Ver qué cambió:**

```powershell
git status
git diff
```

**Guardar una versión:**

```powershell
git add -A
git commit -m "moda: precios de temporada y WhatsApp real"
```

**Revertir un archivo no confirmado:**

```powershell
git checkout -- modelos/moda/index.html
```

**Revertir un commit:**

```powershell
git revert <hash>
```

**Recuperar un guardado del editor:** el `.bak` está junto al archivo (`index.html.bak`). Cópialo sobre el original.

### P11 · Añadir o quitar una tienda del catálogo

- **Añadir:** `npm run nueva:tienda -- …` (ver P3).
- **Quitar de la galería:** en `tiendas.config.json`, `"tiendas": { "<id>": { "publicar": false } }`. El modelo sigue en el repo pero no se publica.
- **Quitar del repo:** borra `modelos/<id>`, `assets/theme-<id>.css` y `assets/cover-<id>.jpg`, y elimina su tarjeta de `index.html`. Pídemelo y lo hago con verificación.

---

## 6. Convenciones

| Elemento | Convención |
|---|---|
| `id` de modelo | minúsculas, sin espacios: `moda`, `farmaciaexpress`, `mi-tienda` |
| Archivos de tema | `assets/theme-<id>.css` |
| Portada | `assets/cover-<id>.jpg` |
| Fotos | `assets/img/<nombre>.jpg` o `assets/img/remote/<nombre>.jpg` |
| Precios | número sin símbolo; 2 decimales máximo |
| WhatsApp | solo dígitos, país + número |
| Commits | `tienda: qué cambió` (ej. `moda: actualiza precios`) |
| Publicación | nunca subir `editor.html`, `serve.ps1`, `tools/`, `informes/` |

---

## 7. Checklist antes de publicar

- [ ] `npm run auditar` → 0 errores.
- [ ] WhatsApp real configurado y probado (agrega un producto y pulsa “Solicitar por WhatsApp”).
- [ ] Productos reales: nombre, precio, stock y categoría.
- [ ] Fotos cargan (sin imágenes rotas).
- [ ] Nombre, logo, portada y textos del negocio.
- [ ] No queda “Catálogo demostrativo” ni enlaces “Administrar”.
- [ ] Textos del pie coherentes con el negocio.
- [ ] Vista móvil revisada (ancho < 740 px).
- [ ] `dominio` correcto en `tiendas.config.json`.
- [ ] `dist/` regenerado después del último cambio.

---

## 8. Publicación por proveedor

### Cloudflare Pages (recomendado)

1. Sube el repo a GitHub o usa carga directa.
2. En Cloudflare Pages: **Create project → Direct upload** y arrastra el contenido de `dist/`.
3. O conecta el repo con:
   - Build command: `npm run publicar`
   - Output directory: `dist`
4. Dominio propio en **Custom domains**.

Ventaja: tráfico ilimitado y CDN.

### Netlify

1. <https://app.netlify.com/drop> y arrastra `dist/`.
2. O conecta el repo: build `npm run publicar`, publish `dist`.

### GitHub Pages

1. Sube el repo.
2. Publica la carpeta `dist/` en la rama `gh-pages` (o usa una Action).
3. Si el sitio cuelga de `usuario.github.io/repo/`, define `dominio` con esa subruta.

### Hosting propio / cPanel

1. Comprime el contenido de `dist/`.
2. Súbelo a `public_html/`.
3. Verifica que `index.html` esté en la raíz.

> En todos los casos: **no subas** `editor.html` ni `serve.ps1`. La API de guardado no tiene autenticación.

---

## 9. Limitaciones conocidas

1. **El editor no edita textos estáticos** del pie, navegación ni galería (ver 3.4).
2. **Añadir producto** clona la última tarjeta. Revisa siempre la vista previa; puede heredar badges.
3. **Cambiar categorías** no actualiza los enlaces de navegación (`data-market-category`). Hay que hacerlo aparte.
4. **El editor no crea ni borra tiendas**; para eso está `nueva-tienda.mjs`.
5. **El editor guarda solo en local** y sin autenticación.
6. **Los `.bak`** son la última copia, no un historial. El historial real es git.
7. **La galería tiene contadores manuales** en algunas secciones; `nueva-tienda.mjs` actualiza los globales y el de la sección, pero conviene revisar.
8. **Los textos de empleo/oferta** usan modos especiales (`employmentMode`, `requestMode`) definidos en `store-data`; no los cambies sin revisar el flujo.

---

## 10. Problemas frecuentes

| Síntoma | Causa / solución |
|---|---|
| El editor no carga modelos | No está corriendo `serve.ps1` o abriste con `file://`. |
| “Error al guardar” | Servidor cerrado, modelo inexistente o HTML inválido. Revisa la consola. |
| Cambié el precio y el carrito muestra otro | Se editó el HTML sin el JSON. Usa el editor o `normalizar.mjs`. |
| Los colores no cambian | Editaste `style.css` en vez de `theme-<id>.css`. |
| El botón de WhatsApp no hace nada | `whatsapp` vacío o con `+`, espacios o guiones. |
| La vista previa de la galería queda en blanco | Usa `serve.ps1`; algunos navegadores bloquean iframes `file://`. |
| No veo mis cambios | `Ctrl + F5`. |
| La imagen del producto no aparece | Ruta incorrecta o archivo fuera de `assets/`. Revisa con `npm run auditar`. |
| El nombre no cambia en el logo | Ya corregido: usa “Datos del negocio → Nombre”. Si persiste, revisa que el HTML tenga `data-theme-text="setting_name"`. |
| Cambié la moneda y no se refleja | Ya corregido: al cambiar moneda se resincronizan las tarjetas. Si no, guarda y recarga. |
| Quiero volver atrás | `git status` → `git checkout -- <archivo>` o `git revert`. |

---

## Anexo A · Esquema de `store-data`

| Campo | Tipo | Obligatorio | Nota |
|---|---|---|---|
| `name` | string | sí | Nombre del negocio |
| `whatsapp` | string | recomendado | Solo dígitos |
| `currency` | string | sí | Ej. `S/`, `$`, `USD` |
| `requestMode` | boolean | no | Catálogo de consulta (sin pedido) |
| `employmentMode` | boolean | no | Bolsa de empleo/vacantes |
| `products` | array | sí | Ver abajo |

Producto:

| Campo | Tipo | Nota |
|---|---|---|
| `id` | string | Único |
| `name` | string | Visible |
| `price` | number | Sin símbolo |
| `old` | number | 0 = sin oferta; si > 0 debe superar `price` |
| `stock` | integer | 0 = sin compra |
| `category` | string | Debe coincidir con la navegación si la hay |
| `description` | string | Ficha del producto |
| `image` | string | Ruta o URL |
| `fallback` | string | Imagen de respaldo |
| `hasPhoto` | boolean | Solo en algunos modos |

---

## Anexo B · Variables del tema

Las 164 variables se agrupan así en el editor:

- **Base**: acento, tinta, texto suave, fondo, tipografía, ancho, márgenes, radios.
- **Logo y marca**: colores, tamaños, radios.
- **Barra superior**: fondo, texto, alto, tamaño.
- **Cabecera**: fondo, texto, alto, separación.
- **Buscador**: ancho, alto, radio, borde, fondo.
- **Navegación**: fondo, texto, alto, tamaño, separación.
- **Portada (hero)**: fondos, títulos, tamaños, padding, imagen, CTA.
- **Promos laterales**: colores, altos, títulos.
- **Beneficios**: fondo, texto, tamaños, iconos.
- **Filtros**: tamaño, alto, fondo, activo.
- **Catálogo**: título, descripción, ancho, columnas, separación.
- **Tarjetas y productos**: fondo, borde, radios, altos, tipografías, botones.
- **Etiquetas**: badge.
- **Carrito y pago**: checkout, ancho, alto.
- **Ficha del producto**: ancho, imagen, títulos, precio.
- **Pie de página**: fondo, texto, alto, padding.

---

## Anexo C · Comandos rápidos

```powershell
# Servidor local
powershell -ExecutionPolicy Bypass -File .\serve.ps1

# Diagnóstico
node tools/auditar.mjs

# Inventario de las 66
node tools/inventario.mjs

# Normalizar datos (idempotente)
node tools/normalizar.mjs

# Crear tienda nueva
node tools/nueva-tienda.mjs --base moda --id atelier --nombre "ATELIER" --whatsapp 51987654321

# Publicar galería
node tools/publicar.mjs

# Publicar una tienda
node tools/publicar.mjs --tienda moda

# Revisar lo publicado
node tools/previsualizar.mjs
node tools/previsualizar.mjs --carpeta dist --puerto 8100

# Ver qué se publicaría
node tools/publicar.mjs --lista

# Git
git status
git add -A
git commit -m "moda: actualiza catálogo"
git log --oneline
```
