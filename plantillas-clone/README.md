# Clon de ECN Commerce · Catálogo de diseños

Copia local de `https://ecnlatamacademy.com/ventas/plantillas/` con la galería y los **66 modelos** demostrativos.

> **Para administrar, editar y publicar:** lee **[ADMINISTRACION.md](ADMINISTRACION.md)**.  
> **Fichas de las 66 tiendas:** **[INVENTARIO.md](INVENTARIO.md)**.

## Contenido

```
plantillas-clone/
├─ index.html                  Galería completa (buscador y vista previa funcionales)
├─ editor.html                 Editor visual: textos, diseño, productos e imágenes
├─ serve.ps1                   Servidor local + API de guardado
├─ tiendas.config.json         Dominio, WhatsApp y reglas de publicación
├─ modelos/
│  ├─ moda/index.html          Modelo ATELIER
│  ├─ tecnologia/index.html    Modelo NEXO TECH
│  └─ … (66 carpetas, una por modelo)
├─ assets/
│  ├─ *.css / app.js           Hojas de estilo y scripts compartidos
│  ├─ gallery-marketplace.*    Estilos y JS de la galería
│  ├─ theme-<modelo>.css       Colores y tipografía de cada modelo (editable)
│  └─ cover-<modelo>.jpg       Portadas de cada modelo
├─ tools/                      Auditoría, inventario, publicación y creación
└─ dist/                       Salida de publicación (se regenera)
```

## Comandos

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1   # galería + editor
node tools/auditar.mjs                                  # diagnóstico
node tools/inventario.mjs                               # fichas de las 66
node tools/publicar.mjs                                 # sitio estático en dist/
node tools/publicar.mjs --tienda moda                   # tienda individual
```

## Editor visual (recomendado)

Con el servidor local levantado, abre:

```
http://localhost:8099/editor.html
```

Elige una plantilla y edita **textos, colores/tipografía, productos, precios, stock, WhatsApp, imágenes y SEO** con vista previa en vivo. **Guardar** escribe los cambios en el HTML y en `assets\theme-<modelo>.css` (dejando una copia `.bak`).

## Cómo editarlo a mano

Guía paso a paso en **[EDITAR.md](EDITAR.md)**: textos, logo, colores, tipografía, productos, precios, stock, WhatsApp, imágenes y cómo crear una plantilla nueva.

## Cómo verlo

**Opción 1 — doble clic:** abre `index.html`. Todo el diseño funciona sin conexión.

**Opción 2 — servidor local (recomendado):** la vista previa embebida funciona mejor por HTTP:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Abre <http://localhost:8099> y pulsa **Vista previa** en cualquier tarjeta. El buscador filtra las tarjetas al escribir.

## Qué es local y qué se carga de internet

- **Local (todo):** HTML de la galería y de los 66 modelos, CSS, JS, portadas, temas y las **893 fotografías de producto** en `assets\img\remote\`.
- **Remoto (solo enlaces, no imágenes):** los botones de administración del sitio original (`admin`) y los enlaces de WhatsApp/redes. El catálogo se ve completo sin conexión.

## Regenerar la copia

Desde la carpeta superior:

```powershell
powershell -ExecutionPolicy Bypass -File .\mirror-plantillas.ps1
```

El script vuelve a descargar la galería, los assets compartidos, las portadas y las 66 páginas, y reescribe las rutas. **Después** ejecuta esto para volver a localizar las fotos:

```powershell
powershell -ExecutionPolicy Bypass -File .\localizar-fotos.ps1
```
