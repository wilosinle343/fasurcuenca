#!/usr/bin/env node
// Crea una tienda nueva a partir de una plantilla existente.
//
//   node tools/nueva-tienda.mjs --base moda --id atelier --nombre "ATELIER"
//        [--whatsapp 51999999999] [--categoria "Moda"] [--descripcion "..."]
//        [--sin-galeria]
//
// Copia modelos/<base>, su tema y su portada; ajusta el HTML, el store-data
// y (opcionalmente) añade la tarjeta a la galería.

import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_ROOT,
  MODELS_DIR,
  ASSETS_DIR,
  listModels,
  modelFile,
  readText,
  writeText,
  extractStoreData,
  replaceStoreData,
  escapeHtml,
  parseArgs,
  rel,
} from './lib.mjs';

const args = parseArgs();
const base = String(args.base || '');
const id = String(args.id || '');
const nombre = String(args.nombre || '').trim();
const whatsapp = String(args.whatsapp || '').replace(/\D/g, '');
const categoria = String(args.categoria || '').trim();
const descripcion = String(args.descripcion || '').trim();

if (!base || !listModels().includes(base)) {
  console.error('Uso: --base <modelo existente>. Ejemplo: --base moda');
  console.error('Disponibles: ' + listModels().join(', '));
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(id)) {
  console.error('El --id debe ser minúsculas, números y guiones (2-41 caracteres). Ej: mi-tienda');
  process.exit(1);
}
if (listModels().includes(id)) {
  console.error(`Ya existe modelos/${id}`);
  process.exit(1);
}
if (!nombre) {
  console.error('Falta --nombre "Nombre del negocio"');
  process.exit(1);
}

const srcDir = path.join(MODELS_DIR, base);
const dstDir = path.join(MODELS_DIR, id);
const srcHtml = readText(modelFile(base));
const { data: baseData } = extractStoreData(srcHtml);
const oldName = String(baseData?.name || '').trim();

// ---------- Copiar carpeta y assets ----------
fs.cpSync(srcDir, dstDir, { recursive: true });
const themeSrc = path.join(ASSETS_DIR, `theme-${base}.css`);
const themeDst = path.join(ASSETS_DIR, `theme-${id}.css`);
if (fs.existsSync(themeSrc)) fs.copyFileSync(themeSrc, themeDst);
const coverSrc = path.join(ASSETS_DIR, `cover-${base}.jpg`);
const coverDst = path.join(ASSETS_DIR, `cover-${id}.jpg`);
if (fs.existsSync(coverSrc)) fs.copyFileSync(coverSrc, coverDst);

// ---------- Ajustar HTML ----------
let html = readText(modelFile(id));

html = html.split(`theme-${base}.css`).join(`theme-${id}.css`);
html = html.split(`cover-${base}.jpg`).join(`cover-${id}.jpg`);
html = html.split(`modelos/${base}/index.html`).join(`modelos/${id}/index.html`);
html = html.split(`modelo%3D${base}`).join(`modelo%3D${id}`);
html = html.replace(
  new RegExp(`data-store-key="${base}"`, 'g'),
  `data-store-key="${id}"`
);
html = html.replace(new RegExp(`template-${base}\\b`, 'g'), `template-${id}`);
html = html.replace(/\sdata-admin-url="[^"]*"/gi, '');

// Fuera los enlaces al panel de administración del sitio original.
html = html.replace(
  /<a\b[^>]*data-theme-visible=["']show_admin_link["'][^>]*>[\s\S]*?<\/a>/gi,
  ''
);

// Nombre del negocio en todo el documento.
if (oldName) {
  html = html.split(oldName).join(nombre);
  html = html.split(escapeHtml(oldName)).join(escapeHtml(nombre));
}
html = html.replace(
  /(<span\b[^>]*data-theme-text=["']setting_name["'][^>]*>)[\s\S]*?(<\/span>)/i,
  (_, a, b) => a + escapeHtml(nombre) + b
);

// store-data
const { data, error } = extractStoreData(html);
if (error) {
  console.error('No se pudo leer store-data del modelo base: ' + error);
  process.exit(1);
}
data.name = nombre;
if (whatsapp) data.whatsapp = whatsapp;
if (descripcion) {
  html = html.replace(
    /(<meta\b[^>]*name=["']description["'][^>]*content=["'])[^"']*(["'])/i,
    (_, a, b) => a + escapeHtml(descripcion) + b
  );
}
html = replaceStoreData(html, data);
writeText(modelFile(id), html);

// ---------- Galería ----------
let galleryNote = '';
if (!args['sin-galeria']) {
  const galleryFile = path.join(SITE_ROOT, 'index.html');
  let gallery = readText(galleryFile);
  const cardRe = new RegExp(
    `<article\\b[^>]*class="[^"]*gallery-card[^"]*model-${base}\\b[^"]*"[^>]*>[\\s\\S]*?<\\/article>`,
    'i'
  );
  const match = gallery.match(cardRe);
  if (!match) {
    galleryNote = 'No encontré la tarjeta base en la galería; añádela a mano.';
  } else {
    let card = match[0];
    card = card.split(`model-${base}`).join(`model-${id}`);
    card = card.split(`./modelos/${base}/`).join(`./modelos/${id}/`);
    card = card.split(`cover-${base}.jpg`).join(`cover-${id}.jpg`);
    if (oldName) card = card.split(oldName).join(nombre);
    card = card.split(escapeHtml(oldName)).join(escapeHtml(nombre));
    // La tarjeta base puede traer el enlace "Administrar" del sitio original.
    card = card.replace(
      /<a\b[^>]*href="https:\/\/ecnlatamacademy\.com[^"]*"[^>]*>[\s\S]*?<\/a>/gi,
      ''
    );

    if (categoria) {
      card = card.replace(/(<h4[^>]*>)[\s\S]*?(<\/h4>)/i, (_, a, b) => a + escapeHtml(categoria) + b);
    }
    if (descripcion) {
      card = card.replace(/(<p[^>]*>)[\s\S]*?(<\/p>)/i, (_, a, b) => a + escapeHtml(descripcion) + b);
    }

    const insertAt = match.index + match[0].length;
    gallery = gallery.slice(0, insertAt) + '\n' + card + gallery.slice(insertAt);

    // Contador de la sección (el <small>N</small> más cercano antes de la tarjeta).
    const before = gallery.slice(0, match.index);
    const countRe = /<small>(\d+)<\/small>/g;
    let last = null;
    for (const m of before.matchAll(countRe)) last = m;
    if (last) {
      const updated = Number(last[1]) + 1;
      gallery =
        before.slice(0, last.index) +
        `<small>${updated}</small>` +
        before.slice(last.index + last[0].length) +
        gallery.slice(match.index);
    }

    // Totales globales.
    const total = listModels().length;
    gallery = gallery
      .replace(/\b\d+ modelos disponibles\b/g, `${total} modelos disponibles`)
      .replace(/\b\d+ MODELOS\b/g, `${total} MODELOS`)
      .replace(/los \d+ diseños\b/g, `los ${total} diseños`);

    writeText(galleryFile, gallery);
  }
}

console.log(`Tienda creada: ${rel(dstDir)}`);
console.log(`  Tema:    ${rel(themeDst)}`);
console.log(`  Portada: ${rel(coverDst)}`);
console.log(`  Nombre:  ${nombre}`);
if (whatsapp) console.log(`  WhatsApp: ${whatsapp}`);
else console.log('  WhatsApp: pendiente (edítalo en el editor o en tiendas.config.json)');
if (galleryNote) console.log('  Galería: ' + galleryNote);
console.log('');
console.log('Siguiente paso:');
console.log('  1) node tools/auditar.mjs');
console.log('  2) abre el editor y reemplaza productos/fotos por los reales');
console.log('  3) node tools/publicar.mjs --tienda ' + id);
