#!/usr/bin/env node
// Normaliza los datos de las 66 plantillas sin tocar el diseño:
//   - redondea price/old a 2 decimales (elimina 190.80000000000001)
//   - corrige data-name contaminado con la descripción
//   - sincroniza data-category / data-price / data-offer con store-data
//   - desactiva ofertas inválidas (old <= price)
// Uso: node tools/normalizar.mjs [--dry-run]

import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_ROOT,
  listModels,
  modelFile,
  readText,
  writeText,
  extractStoreData,
  replaceStoreData,
  attr,
  escapeHtml,
  money2,
  parseArgs,
  rel,
} from './lib.mjs';

const args = parseArgs();
const dry = Boolean(args['dry-run']);
const changes = [];

function setAttr(tag, name, value) {
  const re = new RegExp(`\\b${name}\\s*=\\s*"[^"]*"`, 'i');
  const next = `${name}="${value}"`;
  if (re.test(tag)) return tag.replace(re, next);
  return tag.replace(/\s*>$/, ` ${next}>`);
}

let totalModels = 0;
let totalCards = 0;
let totalFloats = 0;

for (const id of listModels()) {
  const file = modelFile(id);
  const before = readText(file);
  let html = before;
  const { data, error } = extractStoreData(html);
  if (error || !data || !Array.isArray(data.products)) {
    console.warn(`  ! ${id}: ${error || 'sin productos'}`);
    continue;
  }

  let touched = false;
  let floats = (html.match(/"(?:price|old)"\s*:\s*\d+\.\d{4,}/g) || []).length;

  for (const p of data.products) {
    const price = money2(p.price);
    let old = money2(p.old);

    // Una oferta solo tiene sentido si el precio anterior es mayor.
    if (old > 0 && old <= price) old = 0;

    const changed =
      Number(p.price) !== price || Number(p.old) !== old;
    p.price = price;
    p.old = old;
    if (changed) touched = true;

    const pid = String(p.id);
    const re = new RegExp(
      `(<article\\b[^>]*\\bdata-id="${pid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>)`,
      'i'
    );
    const m = html.match(re);
    if (!m) continue;
    let tag = m[1];
    const nextTag = [
      ['data-name', escapeHtml(p.name || '')],
      ['data-category', escapeHtml(p.category || '')],
      ['data-price', String(price)],
      ['data-offer', old > price ? '1' : '0'],
    ].reduce((acc, [k, v]) => setAttr(acc, k, v), tag);

    if (nextTag !== tag) {
      html = html.replace(tag, () => nextTag);
      touched = true;
    }
    totalCards++;
  }

  if (floats) {
    totalFloats += floats;
    touched = true;
  }

  if (touched) {
    html = replaceStoreData(html, data);
    totalModels++;
    changes.push({ id, floats });
    if (!dry) writeText(file, html);
  }
}

console.log(dry ? 'SIMULACIÓN (--dry-run): no se escribió nada' : 'Normalización aplicada');
console.log(`  Plantillas modificadas: ${totalModels}`);
console.log(`  Tarjetas sincronizadas: ${totalCards}`);
console.log(`  Precios con decimales sucios corregidos: ${totalFloats}`);
if (changes.length) {
  console.log('');
  console.log('  Detalle:');
  for (const c of changes) console.log(`   - ${c.id}: ${c.floats} precio(s)`);
}
