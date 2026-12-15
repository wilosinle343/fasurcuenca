# Publicar cambios en GitHub · paso a paso

Repositorio: https://github.com/wilosinle343/fasurcuenca
Web publicada: https://wilosinle343.github.io/fasurcuenca/

Cada vez que hagas cambios en tu computadora (con el editor o a mano),
sigue estos pasos para subirlos y republicar la web.

---

## 1. Abrir PowerShell en la carpeta del proyecto

- Abre el Explorador en `E:\plantillas-clone_2026-12-09_completo`
- Clic derecho en un espacio vacío → **Abrir en Terminal** (Windows 11)
  o **Abrir ventana de PowerShell aquí** (Windows 10)
- Alternativa: menú Inicio → escribe `powershell` → y dentro escribe:
  `cd "E:\plantillas-clone_2026-12-09_completo"`

## 2. Ver qué cambió

```powershell
git status
```

- Archivos en rojo (`modified`, `deleted`, `??`): cambios pendientes.
- Si dice **"nothing to commit, working tree clean"**: no hay nada nuevo que subir.

## 3. Preparar los cambios

```powershell
git add -A
```

## 4. Guardar una versión (commit)

```powershell
git commit -m "tecnologia: actualiza productos y fotos"
```

Usa un mensaje corto que describa el cambio.

## 5. Subir a GitHub

```powershell
git push
```

Si alguna vez pide usuario/contraseña: se abre una ventana de inicio de sesión
de GitHub; entra con tu cuenta y listo (queda guardado para la próxima vez).

## 6. Esperar la publicación automática

Al hacer push, GitHub ejecuta solo el workflow **"Publicar sitio"**:
audita, regenera el sitio y lo publica.

- Mira el progreso en: https://github.com/wilosinle343/fasurcuenca/actions
- 🟡 amarillo = ejecutándose · ✅ verde = publicado · ❌ rojo = falló
- Tarda aproximadamente medio minuto.

## 7. Revisar la web

Abre https://wilosinle343.github.io/fasurcuenca/ y recarga con **Ctrl + F5**.

---

## Deshacer cambios

```powershell
git status                              # ver archivos
git checkout -- ruta/al/archivo.html     # descartar cambios SIN subir de un archivo
git log --oneline -5                    # ver últimos commits (hash)
git revert <hash>                       # deshacer un commit ya subido (crea otro commit)
git push                                # subir la reversión
```

## Si `git push` se rechaza

Suele pasar si se editó desde dos lugares. Solución:

```powershell
git pull --rebase
git push
```

## Si el workflow falla (❌ en Actions)

1. Entra a https://github.com/wilosinle343/fasurcuenca/actions
2. Abre la ejecución roja y lee el paso con error.
3. Causa típica: `node tools/auditar.mjs` encuentra errores en alguna tienda.
   Corrígelos en local (`npm run auditar`) y repite desde el paso 3.

## Trabajar desde otra computadora

Solo la primera vez:

```powershell
git clone https://github.com/wilosinle343/fasurcuenca.git
```

Después, antes de editar, actualiza con:

```powershell
git pull
```
