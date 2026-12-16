#!/usr/bin/env node
// Publica las plantillas como sitio estático listo para hosting.
//
//   node tools/publicar.mjs                  → galería + las 66 tiendas en dist/
//   node tools/publicar.mjs --tienda moda    → tienda independiente en dist/atelier/
//   node tools/publicar.mjs --lista          → solo enumera lo que haría
//
// Lee tiendas.config.json. No modifica los archivos fuente.

import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_ROOT,
  MODELS_DIR,
  listModels,
  modelFile,
  readText,
  writeText,
  extractStoreData,
  replaceStoreData,
  loadConfig,
  parseArgs,
  escapeHtml,
  rel,
} from './lib.mjs';

const args = parseArgs();
const config = loadConfig();
const OUT = path.resolve(SITE_ROOT, config.salida || 'dist');
const DOMINIO = String(config.dominio || '').replace(/\/+$/, '');
const WHATSAPP = String(config.whatsapp || '').replace(/\D/g, '');
const MONEDA = config.moneda || '';
const warnings = [];
const built = [];

const models = listModels();
const tiendas = config.tiendas || {};

function cfg(id) {
  return tiendas[id] || {};
}

function slugOf(id) {
  const s = cfg(id).slug;
  return typeof s === 'string' ? s : id;
}

function whatsappOf(id) {
  const raw = cfg(id).whatsapp ?? WHATSAPP;
  return String(raw || '').replace(/\D/g, '');
}

function nombreOf(id, data) {
  return cfg(id).nombre || (data && data.name) || id;
}

function isPublished(id) {
  const t = cfg(id);
  if (t.publicar === false) return false;
  if (Array.isArray(config.excluir) && config.excluir.includes(id)) return false;
  return true;
}

function setMetaContent(html, key, value) {
  const re = new RegExp(
    `<meta\\b[^>]*(?:property|name)=["']${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`,
    'i'
  );
  if (!re.test(html)) return html;
  return html.replace(re, (tag) =>
    /content=["']/i.test(tag)
      ? tag.replace(/content=["'][^"']*["']/i, `content="${escapeHtml(value)}"`)
      : tag.replace(/\s*\/?>$/, ` content="${escapeHtml(value)}">`)
  );
}

function setBodyAttr(html, name, value) {
  const re = new RegExp(`(<body\\b[^>]*\\b${name}=)["'][^"']*["']`, 'i');
  if (re.test(html)) return html.replace(re, `$1"${escapeHtml(value)}"`);
  return html.replace(/<body\b/i, `<body ${name}="${escapeHtml(value)}"`);
}

function removeAdminLinks(html) {
  html = html.replace(
    /<a\b[^>]*data-theme-visible=["']show_admin_link["'][^>]*>[\s\S]*?<\/a>/gi,
    ''
  );
  html = html.replace(/\sdata-admin-url=["'][^"']*["']/gi, '');
  return html;
}

function rewriteShare(html, { url, image, name, description }) {
  // data-* del diálogo de compartir
  html = html.replace(/(data-url=)"[^"]*"/i, `$1"${escapeHtml(url)}"`);
  html = html.replace(/(data-image=)"[^"]*"/i, `$1"${escapeHtml(image)}"`);
  html = html.replace(/(data-title=)"[^"]*"/i, `$1"${escapeHtml(name)}"`);
  if (description) html = html.replace(/(data-description=)"[^"]*"/i, `$1"${escapeHtml(description)}"`);

  // Enlaces de WhatsApp / Facebook del modal
  const wa = 'https://wa.me/?text=' + encodeURIComponent(`${name} — ${url}`);
  const fb = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
  html = html.replace(
    /(<a\b[^>]*href=")https:\/\/wa\.me\/\?text=[^"]*(")/gi,
    (_, a, b) => a + wa + b
  );
  html = html.replace(
    /(<a\b[^>]*href=")https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=[^"]*(")/gi,
    (_, a, b) => a + fb + b
  );

  // Pie del modal: dominio mostrado
  let host = '';
  try {
    host = new URL(url).host;
  } catch {
    host = '';
  }
  if (host) html = html.replace(/ecnlatamacademy\.com/g, host);
  else {
    html = html.replace(/<span>\s*ecnlatamacademy\.com\s*<\/span>/gi, '');
    html = html.replace(/ecnlatamacademy\.com/g, '');
  }
  return html;
}

function cleanDemoBrand(html) {
  html = html.replace(/Catálogo demostrativo/gi, 'Tienda oficial');
  html = html.replace(/Colección ECN/gi, 'Inicio');
  return html;
}

function absolutize(html, id, { url, image, name, description }, mode) {
  html = setMetaContent(html, 'og:url', url);
  html = setMetaContent(html, 'og:image', image);
  html = setMetaContent(html, 'og:image:secure_url', image);
  html = setMetaContent(html, 'twitter:image', image);
  html = setMetaContent(html, 'og:title', name);
  html = setMetaContent(html, 'twitter:title', name);
  if (description) {
    html = setMetaContent(html, 'og:description', description);
    html = setMetaContent(html, 'twitter:description', description);
  }
  html = rewriteShare(html, { url, image, name, description });
  return html;
}

function transform(html, id, mode) {
  const { data, error } = extractStoreData(html);
  if (error) warnings.push(`${id}: ${error}`);
  const wa = whatsappOf(id);
  if (!wa) warnings.push(`${id}: WhatsApp vacío (el pedido quedará en modo demostración)`);
  if (!DOMINIO) warnings.push(`${id}: sin "dominio" en la configuración; og:url quedará relativo`);

  if (data) {
    if (wa) data.whatsapp = wa;
    if (MONEDA) data.currency = MONEDA;
    const nombre = cfg(id).nombre;
    if (nombre) data.name = nombre;
    html = replaceStoreData(html, data);
  }

  const name = nombreOf(id, data);
  const description =
    (data && (cfg(id).descripcion || '')) ||
    (html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i) || [])[1] ||
    '';

  if (cfg(id).nombre) {
    html = html.replace(
      /(<span\b[^>]*data-theme-text=["']setting_name["'][^>]*>)[\s\S]*?(<\/span>)/i,
      (_, a, b) => a + escapeHtml(cfg(id).nombre) + b
    );
  }

  const slug = slugOf(id);
  const rootUrl = DOMINIO ? (slug ? `${DOMINIO}/${slug}/` : `${DOMINIO}/`) : '';
  const url = DOMINIO
    ? mode === 'standalone'
      ? rootUrl
      : `${DOMINIO}/modelos/${id}/index.html`
    : '';
  const image = DOMINIO
    ? mode === 'standalone'
      ? `${rootUrl}assets/cover-${id}.jpg`
      : `${DOMINIO}/assets/cover-${id}.jpg`
    : '';

  if (DOMINIO) html = absolutize(html, id, { url, image, name, description }, mode);
  else {
    // Sin dominio, al menos deja rutas coherentes dentro del sitio publicado.
    if (mode === 'standalone') {
      html = setMetaContent(html, 'og:url', './');
      html = setMetaContent(html, 'og:image', `assets/cover-${id}.jpg`);
      html = setMetaContent(html, 'og:image:secure_url', `assets/cover-${id}.jpg`);
      html = setMetaContent(html, 'twitter:image', `assets/cover-${id}.jpg`);
    }
    // Aun sin dominio, deja el modal de compartir coherente con el nombre.
    html = rewriteShare(html, { url: `./`, image: `./assets/cover-${id}.jpg`, name, description });
  }

  html = removeAdminLinks(html);
  if (config.limpiarMarcaDemo !== false) html = cleanDemoBrand(html);

  if (mode === 'standalone') {
    html = html.split('../../assets/').join('assets/');
    html = html.split('../../modelos/' + id + '/index.html').join('index.html');
    const galleryUrl = DOMINIO ? `${DOMINIO}/` : './';
    html = html.split('../../index.html').join(galleryUrl);
  }

  return html;
}

// ---------- Copia ----------
const SKIP = new Set([
  '.git',
  'node_modules',
  'tools',
  'informes',
  'dist',
  'editor.html',
  'serve.ps1',
  'tiendas.config.json',
]);

function copyFilter(src) {
  const base = path.basename(src);
  if (SKIP.has(base) || base.endsWith('.bak')) return false;
  return true;
}

function copyDir(src, dest) {
  fs.cpSync(src, dest, { recursive: true, filter: copyFilter });
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function moduleAssets(html, id) {
  const refs = new Set();
  const add = (value) => {
    const clean = String(value || '').split(/[?#]/)[0].trim();
    if (clean.startsWith('assets/')) refs.add(clean);
  };
  for (const m of html.matchAll(/(?:src|href)="([^"]*assets\/[^"]+)"/gi)) add(m[1]);
  for (const m of html.matchAll(/content="([^"]*assets\/[^"]+)"/gi)) add(m[1]);
  for (const m of html.matchAll(/(?:srcset)="([^"]+)"/gi)) {
    for (const part of m[1].split(',')) add(part.trim().split(/\s+/)[0]);
  }
  // Imagenes del catalogo (principal y galeria) declaradas en store-data
  try {
    const sd = html.match(/<script[^>]*id="store-data"[^>]*>([\s\S]*?)<\/script>/i);
    if (sd) {
      const data = JSON.parse(sd[1]);
      for (const p of data.products || []) {
        for (const v of [p.image, ...(Array.isArray(p.images) ? p.images : [])]) {
          add(String(v || '').replace(/^\.\.\/\.\.\//, ''));
        }
      }
    }
  } catch {
    warnings.push(`[${id}] store-data ilegible: no se pudieron copiar sus imagenes`);
  }
  // Portada usada por OG y por el modal.
  refs.add(`assets/cover-${id}.jpg`);

  // Portada por carpeta: el HTML solo referencia portada.json; hay que copiar
  // tambien las fotos que ese archivo lista (y el video si lo hay).
  if (html.includes('assets/img/portada/portada.json')) {
    const manifest = path.join(SITE_ROOT, 'assets/img/portada/portada.json');
    refs.add('assets/img/portada/portada.json');
    if (fs.existsSync(manifest)) {
      try {
        const data = JSON.parse(readText(manifest));
        const addPortada = (rel) => {
          const clean = String(rel || '').replace(/^\.?\//, '');
          if (clean) refs.add(`assets/img/portada/${clean}`);
        };
        for (const foto of data.fotos || []) addPortada(foto && foto.src);
        addPortada(data.video);
      } catch {
        warnings.push(`[${id}] portada.json invalido: no se copiaron las fotos de la portada`);
      }
    }
  }
  return [...refs];
}

function buildGallery() {
  if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  const galleryHtml = readText(path.join(SITE_ROOT, 'index.html'));
  const cleanedGallery = galleryHtml
    .replace(/<a\b[^>]*href="https:\/\/ecnlatamacademy\.com[^"]*"[^>]*>[\s\S]*?<\/a>/gi, '');
  const removedAdmin = (galleryHtml.match(/ecnlatamacademy\.com/gi) || []).length
    - (cleanedGallery.match(/ecnlatamacademy\.com/gi) || []).length;
  if (removedAdmin > 0) {
    warnings.push(`galería: se quitaron ${removedAdmin} enlace(s) de administración externos`);
  }
  writeText(path.join(OUT, 'index.html'), cleanedGallery);
  copyDir(path.join(SITE_ROOT, 'assets'), path.join(OUT, 'assets'));
  copyDir(path.join(MODELS_DIR), path.join(OUT, 'modelos'));

  for (const id of models) {
    if (!isPublished(id)) {
      fs.rmSync(path.join(OUT, 'modelos', id), { recursive: true, force: true });
      continue;
    }
    const file = path.join(OUT, 'modelos', id, 'index.html');
    if (!fs.existsSync(file)) continue;
    writeText(file, transform(readText(file), id, 'gallery'));
    built.push(`modelos/${id}/index.html`);
  }

  if (DOMINIO) {
    const urls = models
      .filter(isPublished)
      .map((id) => `${DOMINIO}/modelos/${id}/index.html`);
    const sitemap = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      `  <url><loc>${DOMINIO}/</loc></url>`,
      ...urls.map((u) => `  <url><loc>${u}</loc></url>`),
      '</urlset>',
      '',
    ].join('\n');
    writeText(path.join(OUT, 'sitemap.xml'), sitemap);
    writeText(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${DOMINIO}/sitemap.xml\n`);
  }
}

function buildStandalone(id) {
  const src = modelFile(id);
  if (!fs.existsSync(src)) throw new Error(`No existe el modelo ${id}`);
  const slug = slugOf(id);
  const dir = slug ? path.join(OUT, slug) : OUT;
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  const html = transform(readText(src), id, 'standalone');
  writeText(path.join(dir, 'index.html'), html);

  for (const ref of moduleAssets(html, id)) {
    const source = path.join(SITE_ROOT, ref);
    if (!fs.existsSync(source)) {
      warnings.push(`${id}: falta ${ref}`);
      continue;
    }
    copyFile(source, path.join(dir, ref));
  }

  // Tema: el HTML ya apunta a assets/theme-<id>.css
  const theme = path.join(SITE_ROOT, 'assets', `theme-${id}.css`);
  if (fs.existsSync(theme)) copyFile(theme, path.join(dir, 'assets', `theme-${id}.css`));

  built.push(`${slug}/index.html`);
  if (DOMINIO) {
    writeText(path.join(dir, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  }
}

// ---------- Ejecución ----------
const target = args.tienda;

if (args.lista) {
  console.log('Dominio:', DOMINIO || '(sin configurar)');
  console.log('Salida: ', rel(OUT));
  for (const id of models) {
    console.log(
      `  ${isPublished(id) ? 'PUBLICAR' : 'excluida'}  ${id.padEnd(24)} → ${slugOf(id)}` +
        (whatsappOf(id) ? '' : '  (sin WhatsApp)')
    );
  }
  process.exit(0);
}

fs.mkdirSync(OUT, { recursive: true });

if (target) {
  if (!models.includes(target)) {
    console.error(`Modelo desconocido: ${target}`);
    process.exit(1);
  }
  buildStandalone(target);
  console.log(`Tienda publicada: ${rel(path.join(OUT, slugOf(target)))}`);
} else {
  buildGallery();
  console.log(`Galería publicada en ${rel(OUT)} (${built.length} páginas)`);
}

if (warnings.length) {
  const unique = [...new Set(warnings)];
  console.log('');
  console.log(`Avisos (${unique.length}):`);
  for (const w of unique.slice(0, 30)) console.log('  - ' + w);
  if (unique.length > 30) console.log(`  ... y ${unique.length - 30} más`);
}

if (!DOMINIO) {
  console.log('');
  console.log('Siguiente paso: define "dominio" en tiendas.config.json y vuelve a publicar');
  console.log('para que og:url, og:image y los enlaces de compartir queden absolutos.');
}
