# Guía rápida: editar en local y publicar (COMERCIAL FARO SUR)

Esta tienda se edita **en tu computadora** y luego se publica. La página publicada no incluye panel de administración.

## 1) Abrir la tienda en local (para editar)

1. Abre la carpeta del proyecto:
   `E:\plantillas-clone_2026-12-09_completo\plantillas-clone`
2. Haz doble clic en `serve.cmd` (o ejecuta `serve.ps1`).
3. Abre en el navegador:
   - Tienda: http://localhost:8099/modelos/tecnologia/index.html
   - Editor: http://localhost:8099/editor.html

> El editor solo funciona con `serve.cmd` abierto (porque guarda los cambios en tus archivos).

## 2) Editar productos (agregar / cambiar / eliminar)

En el **Editor** (http://localhost:8099/editor.html):

- Pestaña **Productos**:
  - Cambia nombre, precio, precio anterior (oferta), categoría, descripción, imagen, stock.
  - **Agregar producto**: botón “+ Agregar producto”.
  - **Eliminar producto**: botón rojo “Eliminar” en el producto (pide confirmación).
- Pestaña **Textos**: cambia textos/portada/botones visibles.
- Pestaña **Diseño**: colores, logo, tipografía.
- Cuando termines, pulsa **Guardar cambios**.

Los cambios se guardan en:
- `modelos/tecnologia/index.html`
- `assets/theme-tecnologia.css`

El servidor crea copias de respaldo automáticas (`index.html.bak`, `theme-tecnologia.css.bak`) antes de guardar.

## 3) Fotos de productos (para que no pese la página)

Tienes dos opciones. La recomendada para que el proyecto pese poco es usar **enlaces (URL)**.

### Opción A (recomendada): usar un enlace/URL de la foto
1. Sube la foto a un servicio de imágenes (por ejemplo Imgur, Postimages, Cloudinary o el alojamiento que uses).
2. Copia el enlace directo de la imagen (termina en `.jpg`/`.png`/`.webp`).
3. En el Editor > Productos > campo **Imagen**, pega ese enlace.

Ventaja: la página solo guarda el enlace, no el archivo pesado.

### Opción B: guardar la foto en el proyecto (local)
1. Guarda la foto en esta carpeta:
   `assets/img/productos/`
2. Usa un nombre simple, sin espacios (ejemplo: `audifono-azul.jpg`).
3. En el Editor > Productos > campo **Imagen**, escribe la ruta:
   `../../assets/img/productos/audifono-azul.jpg`

Recomendaciones si usas fotos locales:
- Formato JPG, ancho máximo ~1200 px, peso ideal < 200 KB por foto.
- Así la web carga rápido y el repositorio no crece demasiado.

> Las fotos que migré desde la web antigua están en `assets/img/migrados/`. Puedes dejarlas ahí o moverlas a `assets/img/productos/` (si las mueves, actualiza la ruta en el producto).

## 4) Fotos de la portada (las grandes del inicio)

1. Copia tus fotos a: `assets/img/portada/` (NO dentro de `web/`).
2. Ejecuta `ACTUALIZAR-PORTADA.cmd`.
3. Recarga con `Ctrl + F5`.

Para ordenar: renombra con número al inicio (`01-`, `02-`, `03-...`). El nombre del archivo se usa como etiqueta.

## 5) Revisar antes de publicar

1. Abre http://localhost:8099/modelos/tecnologia/index.html
2. Prueba: filtros por categoría, búsqueda, abrir un producto, agregar al carrito, botón de WhatsApp.
3. Revisa en celular (o achica la ventana).
4. (Opcional) Ejecuta en terminal:
   `npm run auditar`

## 6) Publicar en GitHub (GitHub Pages)

En la carpeta del proyecto, en terminal (PowerShell):

```powershell
cd "E:\plantillas-clone_2026-12-09_completo\plantillas-clone"
git status
git add -A
git commit -m "Actualiza catalogo y contenido de FARO SUR"
git push
```

Notas:
- `git push` funciona si tu repositorio ya tiene un remoto configurado. Si es la primera vez, primero crea el repo en GitHub y conéctalo (una sola vez):
  ```powershell
  git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
  git branch -M main
  git push -u origin main
  ```
- Para publicar como web con GitHub Pages: en GitHub > Settings > Pages > Deploy from a branch > `main` / `(root)`.
- La URL de la tienda será algo como:
  `https://TU-USUARIO.github.io/TU-REPO/modelos/tecnologia/index.html`

## 7) Publicar solo la tienda (carpeta lista para subir)

Si quieres una carpeta limpia con solo esta tienda:

```powershell
npm run publicar -- --tienda tecnologia
```

Esto genera `dist/` con la tienda lista. (La carpeta `dist/` no se sube al repo; es para publicar/compartir.)

## Dónde está cada cosa

- Página de la tienda: `modelos/tecnologia/index.html`
- Fotos de productos (tuyas): `assets/img/productos/`
- Fotos migradas: `assets/img/migrados/`
- Fotos de portada: `assets/img/portada/`
- Editor local: `editor.html` (usar con `serve.cmd`)
- Configuración general: `tiendas.config.json`
