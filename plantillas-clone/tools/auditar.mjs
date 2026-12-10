#!/usr/bin/env node
// Auditoría de integridad y calidad de las 66 plantillas.
// Uso: node tools/auditar.mjs [--estricto]
// Sale con código 1 si hay errores (o advertencias con --estricto).

import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_ROOT,
  MODELS_DIR,
  listModels,
  modelFile,
  readText,
  extractStoreData,
  attr,
  rel,
  today,
  writeText,
  parseArgs,
} from './lib.mjs';

const args = parseArgs();
const issues = [];
const perModel = [];

function add(level, scope, message, detail = '') {
  issues.push({ level, scope, message, detail });
}

const models = listModels();
if (!models.length) {
  console.error('No se encontraron modelos en', MODELS_DIR);
  process.exit(1);
}

// ---------- Modelos ----------
for (const id of models) {
  const file = modelFile(id);
  const stat = { id, products: 0, cards: 0, images: 0, themeVars: 0, errors: 0, warnings: 0 };
  const local = (level, message, detail) => {
    add(level, id, message, detail);
    if (level === 'error') stat.errors++;
    else if (level === 'warn') stat.warnings++;
  };

  if (!fs.existsSync(file)) {
    local('error', 'Falta modelos/' + id + '/index.html');
    perModel.push(stat);
    continue;
  }

  const html = readText(file);
  const dir = path.dirname(file);

  // Datos
  const { data, error } = extractStoreData(html);
  if (error) {
    local('error', error);
    perModel.push(stat);
    continue;
  }
  if (!data || !Array.isArray(data.products)) {
    local('error', 'store-data sin array "products"');
    perModel.push(stat);
    continue;
  }

  stat.products = data.products.length;
  if (!data.name || !String(data.name).trim()) local('warn', 'Sin nombre de negocio en store-data');
  if (!data.currency) local('warn', 'Sin moneda en store-data');

  // WhatsApp
  const wa = String(data.whatsapp ?? '').trim();
  if (!wa) local('warn', 'WhatsApp vacío: el botón de pedido queda en modo demostración');
  else if (!/^\d{8,15}$/.test(wa)) local('error', `WhatsApp inválido: "${wa}" (solo dígitos, 8-15)`);

  // Productos
  const ids = new Set();
  const problemasPrecio = [];
  for (const p of data.products) {
    const pid = String(p.id ?? '');
    if (!pid) local('error', 'Producto sin id');
    else if (ids.has(pid)) local('error', `Id de producto duplicado: ${pid}`);
    ids.add(pid);

    if (!p.name || !String(p.name).trim()) local('error', `${pid || '(sin id)'}: sin nombre`);
    if (!Number.isFinite(Number(p.price)) || Number(p.price) < 0)
      local('error', `${pid}: precio inválido (${p.price})`);
    if (!Number.isFinite(Number(p.old)) || Number(p.old) < 0)
      local('error', `${pid}: precio anterior inválido (${p.old})`);
    if (!Number.isInteger(Number(p.stock)) || Number(p.stock) < 0)
      local('error', `${pid}: stock inválido (${p.stock})`);

    if (Number(p.old) > 0 && Number(p.old) <= Number(p.price))
      local('warn', `${pid}: "old" (${p.old}) no es mayor que el precio (${p.price})`);

    const raw = JSON.stringify(p);
    if (/"old":\d+\.\d{4,}/.test(raw) || /"price":\d+\.\d{4,}/.test(raw))
      problemasPrecio.push(pid);

    for (const key of ['image', 'fallback']) {
      const value = String(p[key] ?? '');
      if (!value) continue;
      if (value.startsWith('../../')) {
        const full = path.resolve(dir, value);
        if (!fs.existsSync(full)) local('error', `${pid}: imagen inexistente ${value}`);
        else stat.images++;
      }
    }
  }
  if (problemasPrecio.length)
    local('warn', `${problemasPrecio.length} precio(s) con decimales sucios (ej. 190.80000000000001)`);

  // Tarjetas visibles
  const cards = [...html.matchAll(/<article\b[^>]*\bdata-id="([^"]+)"[^>]*>/gi)].map((m) => ({
    id: m[1],
    tag: m[0],
  }));
  stat.cards = cards.length;
  if (cards.length !== data.products.length)
    local('error', `Tarjetas (${cards.length}) ≠ productos en JSON (${data.products.length})`);

  const cardById = new Map();
  for (const c of cards) {
    if (cardById.has(c.id)) local('error', `Tarjeta duplicada: data-id="${c.id}"`);
    cardById.set(c.id, c.tag);
  }

  for (const p of data.products) {
    const tag = cardById.get(String(p.id));
    if (!tag) {
      local('error', `Producto ${p.id} sin tarjeta visible`);
      continue;
    }
    const price = Number(p.price);
    const cardPrice = Number(attr(tag, 'data-price'));
    if (Math.abs(cardPrice - price) > 0.001)
      local('error', `${p.id}: data-price=${cardPrice} ≠ JSON=${price}`);

    const cardName = attr(tag, 'data-name');
    if (cardName !== undefined && cardName !== String(p.name))
      local('warn', `${p.id}: data-name no coincide con el JSON`);

    const offer = Number(p.old) > Number(p.price) ? '1' : '0';
    if (attr(tag, 'data-offer') !== offer)
      local('warn', `${p.id}: data-offer="${attr(tag, 'data-offer')}" debería ser "${offer}"`);
  }

  // Tema
  const theme = path.join(SITE_ROOT, 'assets', `theme-${id}.css`);
  if (!fs.existsSync(theme)) local('error', `Falta assets/theme-${id}.css`);
  else {
    const css = readText(theme);
    if (!css.includes(':root')) local('error', `theme-${id}.css sin bloque :root`);
    stat.themeVars = (css.match(/--st-[a-z0-9-]+\s*:/gi) || []).length;
    if (stat.themeVars < 100) local('warn', `theme-${id}.css tiene solo ${stat.themeVars} variables`);
  }

  // SEO
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!title || !title[1].trim()) local('warn', 'Sin <title>');
  const desc = html.match(/<meta\b[^>]*name=["']description["'][^>]*>/i);
  if (!desc) local('warn', 'Sin meta description');
  const ogUrl = html.match(/<meta\b[^>]*property=["']og:url["'][^>]*content=["']([^"']*)["']/i);
  if (!ogUrl) local('warn', 'Sin og:url');
  else if (!/^https?:\/\//i.test(ogUrl[1]))
    local('warn', `og:url relativo ("${ogUrl[1]}"): se corrige al publicar`);
  const ogImage = html.match(/<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["']/i);
  if (!ogImage) local('warn', 'Sin og:image');
  else if (!/^https?:\/\//i.test(ogImage[1]))
    local('warn', `og:image relativo ("${ogImage[1]}"): se corrige al publicar`);

  // Referencias a assets
  const assetRefs = new Set(
    [...html.matchAll(/(?:src|href|content)="((?:\.\.\/)+assets\/[^"]+)"/gi)].map((m) => m[1])
  );
  for (const ref of assetRefs) {
    const full = path.resolve(dir, ref);
    if (!fs.existsSync(full)) local('error', `Referencia rota: ${ref}`);
  }

  perModel.push(stat);
}

// ---------- Galería ----------
const galleryFile = path.join(SITE_ROOT, 'index.html');
if (!fs.existsSync(galleryFile)) add('error', 'galeria', 'Falta index.html de la galería');
else {
  const g = readText(galleryFile);
  const cards = [...g.matchAll(/<article\b[^>]*class="[^"]*gallery-card[^"]*"[^>]*>/gi)].map((m) => m[0]);
  if (cards.length !== models.length)
    add('warn', 'galeria', `La galería tiene ${cards.length} tarjetas y hay ${models.length} modelos`);

  const seen = new Set();
  const links = [...g.matchAll(/href="(\.\/modelos\/[^"]+\/index\.html)"/gi)].map((m) => m[1]);
  for (const href of new Set(links)) {
    const full = path.resolve(SITE_ROOT, href.replace(/^\.\//, ''));
    if (!fs.existsSync(full)) add('error', 'galeria', `Enlace roto en la galería: ${href}`);
    const m = href.match(/modelos\/([^/]+)\//);
    if (m) seen.add(m[1]);
  }

  const previews = [...g.matchAll(/data-preview-url="(\.\/modelos\/[^"]+\/index\.html)"/gi)].map((m) => m[1]);
  for (const preview of new Set(previews)) {
    const full = path.resolve(SITE_ROOT, preview.replace(/^\.\//, ''));
    if (!fs.existsSync(full)) add('error', 'galeria', `Vista previa rota: ${preview}`);
  }

  for (const id of models)
    if (!seen.has(id)) add('warn', 'galeria', `Modelo sin tarjeta en la galería: ${id}`);

  const covers = [...g.matchAll(/src="(\.\/assets\/cover-[a-z0-9-]+\.jpg)"/gi)].map((m) => m[1]);
  for (const cover of new Set(covers)) {
    const full = path.resolve(SITE_ROOT, cover.replace(/^\.\//, ''));
    if (!fs.existsSync(full)) add('error', 'galeria', `Falta la portada ${cover}`);
  }
}

// ---------- Global ----------
const externalHosts = new Map();
for (const id of models) {
  const html = readText(modelFile(id));
  for (const m of html.matchAll(/https?:\/\/([^/"'\s<>]+)/gi)) {
    externalHosts.set(m[1], (externalHosts.get(m[1]) || 0) + 1);
  }
}

// ---------- Informe ----------
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warn');

const escapeMd = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const lines = [];
lines.push(`# Auditoría de plantillas · ${today()}`);
lines.push('');
lines.push(`- Modelos auditados: **${models.length}**`);
lines.push(`- Errores: **${errors.length}**`);
lines.push(`- Advertencias: **${warnings.length}**`);
lines.push('');
lines.push('## Resumen por modelo');
lines.push('');
lines.push('| Modelo | Productos | Tarjetas | Imágenes | Variables | Errores | Avisos |');
lines.push('|---|---:|---:|---:|---:|---:|---:|');
for (const s of perModel) {
  lines.push(
    `| ${s.id} | ${s.products} | ${s.cards} | ${s.images} | ${s.themeVars} | ${s.errors} | ${s.warnings} |`
  );
}

const groups = [
  ['Errores', errors],
  ['Advertencias', warnings],
];
for (const [title, list] of groups) {
  lines.push('');
  lines.push(`## ${title}`);
  lines.push('');
  if (!list.length) {
    lines.push('Sin hallazgos.');
    continue;
  }
  const byScope = new Map();
  for (const i of list) {
    if (!byScope.has(i.scope)) byScope.set(i.scope, []);
    byScope.get(i.scope).push(i);
  }
  for (const [scope, items] of [...byScope.entries()].sort()) {
    lines.push(`### ${scope}`);
    for (const i of items) lines.push(`- ${escapeMd(i.message)}`);
    lines.push('');
  }
}

lines.push('');
lines.push('## Enlaces externos encontrados');
lines.push('');
lines.push('| Host | Apariciones |');
lines.push('|---|---:|');
for (const [host, n] of [...externalHosts.entries()].sort((a, b) => b[1] - a[1]))
  lines.push(`| ${host} | ${n} |`);

const reportDir = path.join(SITE_ROOT, 'informes');
const mdFile = path.join(reportDir, `auditoria-${today()}.md`);
const jsonFile = path.join(reportDir, `auditoria-${today()}.json`);
writeText(mdFile, lines.join('\n') + '\n');
writeText(jsonFile, JSON.stringify({ date: today(), models: perModel, issues }, null, 2));

console.log(`Auditoría: ${models.length} modelos`);
console.log(`  Errores:       ${errors.length}`);
console.log(`  Advertencias:  ${warnings.length}`);
console.log(`  Informe:       ${rel(mdFile)}`);
if (errors.length) {
  console.log('');
  console.log('Primeros errores:');
  for (const e of errors.slice(0, 15)) console.log(`  - [${e.scope}] ${e.message}`);
}
if (warnings.length) {
  console.log('');
  console.log('Primeras advertencias:');
  for (const w of warnings.slice(0, 10)) console.log(`  - [${w.scope}] ${w.message}`);
}

const fail = errors.length > 0 || (args.estricto && warnings.length > 0);
process.exit(fail ? 1 : 0);
