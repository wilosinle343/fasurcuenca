# Cómo editar las plantillas

> **Guía actualizada:** el proceso de administración, validación y publicación está en **[ADMINISTRACION.md](ADMINISTRACION.md)**. Este documento queda como referencia manual detallada.

Ruta base del clon:

```
E:\plantillas-clone_2026-12-09_completo\plantillas-clone
```

Abre la carpeta con **VS Code** (o cualquier editor de texto) y trabaja siempre sobre una copia de seguridad. Después de guardar, recarga el navegador con **Ctrl + F5** para saltar la caché.

---

## 0. Editor visual (recomendado, sin tocar código)

Incluí un editor propio con formularios y vista previa en vivo. Solo necesitas el servidor local:

```powershell
cd "E:\plantillas-clone_2026-12-09_completo\plantillas-clone"
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Se abre el catálogo en `http://localhost:8099/`. Ve al editor:

```
http://localhost:8099/editor.html
```

Qué puedes hacer ahí, por plantilla:

| Pestaña | Qué edita |
|---|---|
| **Textos** | Nombre del negocio, eslogan, descripción, botones, beneficios, buscador, SEO |
| **Diseño** | Todas las variables del tema: colores, tipografía, tamaños, radios, cabecera, hero, footer… con selector de color |
| **Productos** | Nombre, categoría, precio, precio anterior, stock, imagen, descripción; añadir o eliminar productos (sincroniza las tarjetas y el carrito) |
| **Imágenes** | Foto de portada (hero), logo y `og:image`; puedes pegar una URL o subir un archivo |
| **JSON** | Control total del `store-data` y del CSS del tema, con validación |

- Elige la plantilla en el selector superior (66 disponibles).
- Los cambios se ven al instante en el panel derecho.
- **Guardar cambios** (o `Ctrl + S`) escribe directamente en `modelos\<modelo>\index.html` y `assets\theme-<modelo>.css`.
- Antes de sobrescribir, el servidor deja una copia con extensión `.bak`.
- Al recargar la plantilla en otra pestaña verás el resultado (`Ctrl + F5`).

> Si necesitas difusión o control de versiones, sigue usando los métodos manuales de esta guía; el editor hace exactamente los mismos cambios, pero desde un formulario.

### Portada de FARO SUR: manda la carpeta, no el editor

En `tecnologia` la portada se arma sola con las fotos de `assets\img\portada\`:

1. Copia ahí las fotos que quieras mostrar (las que sean, con el nombre que quieras).
2. Doble clic en `ACTUALIZAR-PORTADA.cmd`.
3. `Ctrl + F5` en la tienda.

El script recorta a 1500 × 1000, ordena por nombre (usa prefijos `01-`, `02-`…) y escribe `portada.json`. La etiqueta sobre la foto sale del nombre del archivo. En esa carpeta, la pestaña **Imágenes** del editor no manda: la portada siempre refleja la carpeta.

---

## 1. Qué archivo tocar según lo que quieras cambiar

| Quiero cambiar… | Archivo |
|---|---|
| Nombre, eslogan, textos, botones | `modelos\<modelo>\index.html` |
| Colores, tipografía, tamaños | `assets\theme-<modelo>.css` |
| Productos, precios, stock, WhatsApp | `modelos\<modelo>\index.html` (bloque `store-data`) |
| Fotos de productos / hero | `modelos\<modelo>\index.html` + carpeta `assets\img\` |
| Tarjetas de la galería | `index.html` (raíz) + `assets\cover-<modelo>.jpg` |
| Lógica del carrito | `assets\app.js` (solo si sabes JavaScript) |

> Cada modelo es independiente. Si editas `modelos\moda`, solo cambia ATELIER; los otros 65 siguen igual.

---

## 2. Nombre, logo y textos

En `modelos\<modelo>\index.html`, busca el atributo `data-theme-text` y cambia el texto que está justo después del `>`:

```html
<span data-theme-text="setting_name">ATELIER</span>
<span data-theme-text="brand_subtitle">ROPA Y MODA</span>
<span data-theme-text="setting_tagline">Viste a tu manera.</span>
<span data-theme-text="setting_description">Siluetas, texturas y color...</span>
<span data-theme-text="hero_cta">Explora la colección</span>
```

Claves habituales:

- `setting_name` → nombre del negocio
- `brand_mark` → inicial que aparece dentro del logo
- `brand_subtitle` → rubro o subtítulo
- `setting_tagline` → titular del hero
- `setting_description` → descripción del hero
- `hero_kicker`, `hero_cta` → texto pequeño superior y botón principal
- `benefit1_title` … `benefit4_desc` → franja de beneficios
- `catalog_title`, `catalog_desc` → título de la sección de productos

También cambia el `<title>`, la `<meta name="description">` y las etiquetas `og:` del `<head>` (afectan a cómo se ve al compartir el enlace).

**Para usar un logo con imagen:** localiza `<img data-theme-asset="logo" ...>` cerca del header y asígnale la ruta:

```html
<img data-theme-asset="logo" src="../../assets/img/logo.png" alt="Mi negocio">
```

---

## 3. Colores, tipografía y medidas

Cada modelo trae su propio archivo de variables en `assets\theme-<modelo>.css`:

```css
:root{
  --st-accent:#9E174B;      /* color principal: botones, precios, enlaces activos */
  --st-ink:#231B29;         /* texto principal */
  --st-page-bg:#FFFCFA;     /* fondo general */
  --st-hero-bg:#F2D8DF;     /* fondo de la portada */
  --st-header-bg:#FFFFFF;   /* cabecera */
  --st-footer-bg:#231B29;   /* pie de página */
  --st-font:Georgia, serif; /* tipografía */
  --st-hero-title-size:64px;
  --st-grid-cols:4;         /* productos por fila en escritorio */
}
```

Cambia solo el valor de la derecha. Ejemplo para pasar de borgoña a verde:

```css
--st-accent:#0F7A5A;
--st-hero-bg:#E3F2EC;
```

Los nombres de archivo siguen el identificador del modelo: `theme-moda.css`, `theme-tecnologia.css`, `theme-boticaahorro.css`, etc.

> No edites `style.css` para cambiar colores: ese archivo es la base común y los tokens de `theme-<modelo>.css` lo sobrescriben al cargarse al final.

---

## 4. Productos, precios y stock

Los datos del producto están **en tres sitios** que deben coincidir. Si cambias solo uno, el catálogo y el carrito se desincronizan.

### a) Bloque JSON `store-data` (cerca del final del HTML)

```html
<script type="application/json" id="store-data">{
  "name":"ATELIER",
  "whatsapp":"",
  "currency":"S/",
  "products":[
    {"id":"p1","name":"Blazer verde esmeralda","price":139,"old":0,"stock":12,
     "category":"Blazers","description":"...","image":"https://...","fallback":"..."}
  ]
}</script>
```

- `price` y `old` son números, sin símbolo ni comas.
- `old` es el precio tachado; usa `0` si no hay oferta.
- `stock` en `0` oculta la compra.
- `id` debe ser único; conecta la tarjeta con el carrito, el detalle y el modal.

### b) Tarjeta visible (`<article class="product ...">`)

```html
<article class="product sg-product" data-id="p1" data-category="Blazers"
         data-name="Blazer verde esmeralda" data-price="139" data-offer="0">
```

### c) Texto visible de la tarjeta

```html
<h3>Blazer verde esmeralda</h3>
<strong data-money="139">S/ 139.00</strong>
```

- **Añadir producto:** duplica un `<article>` completo, cámbiale el `data-id` y añade su objeto al array `products` con el mismo `id`.
- **Eliminar producto:** borra el `<article>` y su objeto en el JSON.
- **Oferta:** en el JSON usa `old` con el precio anterior y en el `<article>` pon `data-offer="1"`; añade el `<del>` con el precio tachado como en las demás tarjetas.

---

## 5. Activar pedidos por WhatsApp

En el bloque `store-data`:

```json
"whatsapp":"51934442063"
```

Formato: código de país + número, sin `+`, espacios ni guiones. Con eso, el botón del carrito abre WhatsApp con el pedido armado.

Los enlaces de contacto del pie y del header también se editan directamente en el HTML:

```html
<a href="https://wa.me/51934442063" target="_blank" rel="noopener noreferrer">…</a>
```

---

## 6. Cambiar imágenes

1. Crea `assets\img\` si no existe.
2. Copia allí tus fotos (JPG/WebP optimizados, ~1200 px de ancho).
3. Desde una página de modelo, la ruta relativa es `../../assets/img/mi-foto.jpg`.

```html
<img src="../../assets/img/blazer-verde.jpg" alt="Blazer verde esmeralda">
```

> Las 893 fotos actuales del catálogo ya están descargadas en `assets\img\remote\`. Puedes reemplazar un archivo conservando su nombre (por ejemplo `pexels-8400221.jpg`) sin tocar el HTML.

- Las tarjetas suelen tener `src` **y** `srcset`: reemplaza ambos o elimina el `srcset` para usar una sola imagen.
- El hero usa `<img data-theme-asset="hero" ...>`; cambia su `src`.
- Las portadas de la galería son `assets\cover-<modelo>.jpg`: reemplaza el archivo conservando el nombre.

Para usar una imagen dentro del JSON (`"image":"..."`), usa la misma ruta relativa `../../assets/img/...`.

---

## 7. Editar la galería (`index.html` de la raíz)

Cada tarjeta es un `<article class="gallery-card model-<modelo>">`:

- `href` y `data-preview-url` → `./modelos/<modelo>/index.html`
- `src` → `./assets/cover-<modelo>.jpg`
- `alt`, nombre en `market-card-label`, `<h4>` (rubro) y `<p>` (descripción)
- `data-preview-title` → nombre que aparece en el modal

Si añades un modelo nuevo, agrégalo también en la sección de su rubro y actualiza los contadores de la barra lateral si quieres que cuadren.

---

## 8. Crear una plantilla nueva a partir de otra

1. Copia la carpeta: `modelos\moda` → `modelos\mi-negocio`.
2. En su `index.html`, cambia `data-store-key="moda"` por `data-store-key="mi-negocio"` (así el carrito no se mezcla).
3. Edita textos, tema y productos como se explica arriba.
4. En la galería, duplica una tarjeta, apunta los enlaces a `./modelos/mi-negocio/index.html` y añade `assets\cover-mi-negocio.jpg`.

---

## 9. Reemplazar un texto en todos los modelos a la vez

PowerShell, desde la carpeta `plantillas-clone` (haz copia antes):

```powershell
Get-ChildItem .\modelos -Recurse -Filter index.html | ForEach-Object {
  $t = Get-Content $_.FullName -Raw -Encoding UTF8
  $t.Replace('51934442063','51999999999') | Set-Content $_.FullName -Encoding UTF8 -NoNewline
}
```

---

## 10. Problemas frecuentes

| Síntoma | Causa / solución |
|---|---|
| Cambié el producto en el HTML pero el carrito muestra otro nombre | Falta actualizar el JSON `store-data`. |
| El precio del modal no coincide | Edita `price` en el JSON (`data-money` solo cambia lo visible). |
| Los colores no cambian | Edita `assets\theme-<modelo>.css`, no `style.css`. |
| El botón de WhatsApp no hace nada | `whatsapp` está vacío o tiene `+`/espacios. |
| La vista previa de la galería queda en blanco | Abre con `serve.ps1`; algunos navegadores bloquean iframes `file://`. |
| No veo mis cambios | Ctrl + F5, o el servidor sigue entregando caché. |

Cuando termines, puedes volver a abrir con:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```
