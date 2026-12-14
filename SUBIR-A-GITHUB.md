# Subir el proyecto a GitHub (cuando estés listo)

Este proyecto ya es un repositorio git local (rama `main`). Todavía no tiene remoto.
Cuando quieras publicarlo en GitHub:

## 1. Crear el repositorio vacío en GitHub

En <https://github.com/new>: nombre (ej. `plantillas-ecn`), **vacío** (sin README,
sin .gitignore, sin licencia), visibilidad privada o pública.

## 2. Autenticarte (una sola vez)

Elige una opción:

- **GitHub Desktop** (más fácil en Windows): inicia sesión y conecta el repositorio.
- **Token HTTPS**: GitHub → Settings → Developer settings → Personal access tokens.
  Cuando git pida contraseña, pega el token.
- **SSH**: `ssh-keygen -t ed25519` y sube la clave pública a GitHub.
- **gh CLI**: `winget install GitHub.cli` y luego `gh auth login`.

## 3. Conectar y subir

```powershell
cd "E:\plantillas-clone_2026-12-09_completo"
git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
git push -u origin main
```

(Con SSH, usa `git@github.com:TU-USUARIO/TU-REPO.git`.)

## 4. Publicar la web con GitHub Pages

El workflow `.github/workflows/publicar.yml` ya está preparado: al hacer push a
`main`, audita, genera `dist/` con `tools/publicar.mjs` y lo despliega.

1. En GitHub: **Settings → Pages → Source: GitHub Actions**.
2. Antes de publicar, define tu dominio real en `plantillas-clone/tiendas.config.json`
   (`"dominio": "https://TU-USUARIO.github.io/TU-REPO"` o tu dominio propio).
3. Cada push a `main` regenera el sitio.

## Notas

- `dist/` no se sube al repo: se regenera en cada publicación.
- `editor.html` y `serve.ps1` nunca se publican (solo sirven en local).
- El repositorio incluye las fotos locales (~119 MB), por debajo del límite de GitHub.
