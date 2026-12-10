#!/usr/bin/env node
// Genera INVENTARIO.md: qué es cada una de las tiendas y cómo está configurada.
// Uso: node tools/inventario.mjs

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
  rel,
} from './lib.mjs';

const gallery = readText(path.join(SITE_ROOT, 'index.html'));

function galleryCard(id) {
  const re = new RegExp(
    `<article\\b[^>]*class="[^"]*gallery-card[^"]*model-${id}\\b[^"]*"[^>]*>([\\s\\S]*?)<\\/article>`,
    'i'
  );
  const m = gallery.match(re);
  if (!m) return {};
  const block = m[1];
  const h4 = (block.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i) || [])[1] || '';
  const p = (block.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '';
  return { rubro: h4.trim(), descripcion: p.trim() };
}

function themeValue(css, name) {
  const m = css.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
  return m ? m[1].trim() : '';
}

const SECTOR = {
  agro: 'Agro y campo',
  alojamientostemporales: 'Turismo y hospedaje',
  alquilereventos: 'Eventos',
  alquilervehiculos: 'Turismo y movilidad',
  asesorialegal: 'Servicios profesionales',
  barberia: 'Belleza y cuidado personal',
  boticaahorro: 'Salud y farmacia',
  boticafamiliar: 'Salud y farmacia',
  cafeteria: 'Gastronomía',
  clubes: 'Deporte y recreación',
  cocheras: 'Servicios del automotor',
  construccion: 'Construcción y oficios',
  consultorios: 'Salud y farmacia',
  contabilidad: 'Servicios profesionales',
  cosmetica: 'Belleza y cuidado personal',
  costuras: 'Oficios y confección',
  deportes: 'Comercio y retail',
  dermofarmacia: 'Salud y farmacia',
  educacion: 'Educación',
  empleoejecutivo: 'Empleo',
  empleohogar: 'Empleo',
  empleooperativo: 'Empleo',
  empleos: 'Empleo',
  energiasolar: 'Construcción y oficios',
  eventos: 'Eventos',
  farmaciadistrito: 'Salud y farmacia',
  farmaciaexpress: 'Salud y farmacia',
  farmaciaprisma: 'Salud y farmacia',
  fastfood: 'Gastronomía',
  ferreteria: 'Comercio y retail',
  flores: 'Comercio y retail',
  fotografia: 'Creativo y medios',
  gaming: 'Comercio y retail',
  gimnasio: 'Deporte y recreación',
  heladeria: 'Gastronomía',
  hotel: 'Turismo y hospedaje',
  imprentas: 'Creativo y medios',
  industrial: 'Industria y comercio',
  inmuebles: 'Inmobiliaria',
  joyeria: 'Comercio y retail',
  lavadoautos: 'Servicios del automotor',
  lavanderias: 'Servicios del hogar',
  limpieza: 'Servicios del hogar',
  manualidades: 'Comercio y retail',
  minimarket: 'Comercio y retail',
  moda: 'Comercio y retail',
  muebles: 'Comercio y retail',
  odontologia: 'Salud y farmacia',
  optica: 'Salud y farmacia',
  papeleria: 'Comercio y retail',
  pasteleria: 'Gastronomía',
  perfumeria: 'Belleza y cuidado personal',
  petshop: 'Mascotas',
  repuestos: 'Servicios del automotor',
  restaurante: 'Gastronomía',
  salonbelleza: 'Belleza y cuidado personal',
  servicios: 'Servicios profesionales',
  serviciotecnico: 'Servicios técnicos',
  spa: 'Belleza y cuidado personal',
  tallermecanico: 'Servicios del automotor',
  tecnologia: 'Comercio y retail',
  tienda: 'Comercio y retail',
  vehiculos: 'Servicios del automotor',
  veterinaria: 'Mascotas',
  viajes: 'Turismo y hospedaje',
  zapateria: 'Comercio y retail',
};

const rows = [];
const sectors = new Map();

for (const id of listModels()) {
  const html = readText(modelFile(id));
  const { data } = extractStoreData(html);
  const themeFile = path.join(SITE_ROOT, 'assets', `theme-${id}.css`);
  const css = fs.existsSync(themeFile) ? readText(themeFile) : '';
  const card = galleryCard(id);

  const products = data?.products || [];
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const prices = products.map((p) => Number(p.price)).filter(Number.isFinite);
  const min = prices.length ? Math.min(...prices) : 0;
  const max = prices.length ? Math.max(...prices) : 0;
  const layout = (html.match(/data-impact-layout="([^"]*)"/) || [])[1] || '';
  const brand = (html.match(/data-brand="([^"]*)"/) || [])[1] || '';
  const rubro = card.rubro || '—';

  rows.push({
    id,
    nombre: data?.name || id,
    sector: SECTOR[id] || 'Otros',
    rubro,
    descripcion: card.descripcion || '',
    productos: products.length,
    categorias: categories,
    min,
    max,
    moneda: data?.currency || 'S/',
    whatsapp: String(data?.whatsapp || ''),
    acento: themeValue(css, '--st-accent'),
    fuente: themeValue(css, '--st-font'),
    layout,
    brand,
  });

  if (!sectors.has(SECTOR[id] || 'Otros')) sectors.set(SECTOR[id] || 'Otros', []);
  sectors.get(SECTOR[id] || 'Otros').push(id);
}

const totalProductos = rows.reduce((a, r) => a + r.productos, 0);
const sorted = [...rows].sort(
  (a, b) =>
    a.sector.localeCompare(b.sector, 'es') ||
    a.rubro.localeCompare(b.rubro, 'es') ||
    a.nombre.localeCompare(b.nombre, 'es')
);

const lines = [];
lines.push('# Inventario de las 66 tiendas');
lines.push('');
lines.push(`Generado automáticamente desde las plantillas. No editar a mano: \`node tools/inventario.mjs\`.`);
lines.push('');
lines.push(`- Tiendas: **${rows.length}**`);
lines.push(`- Productos de demostración: **${totalProductos}**`);
lines.push(`- Con WhatsApp configurado: **${rows.filter((r) => r.whatsapp).length}**`);
lines.push('');
lines.push('## Por sector');
lines.push('');
lines.push('| Sector | Tiendas | Ejemplos |');
lines.push('|---|---:|---|');
for (const [sector, ids] of [...sectors.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'es'))) {
  const ejemplos = ids.slice(0, 4).map((id) => rows.find((r) => r.id === id)?.nombre || id).join(', ');
  lines.push(`| ${sector} | ${ids.length} | ${ejemplos}${ids.length > 4 ? '…' : ''} |`);
}
lines.push('');
lines.push('## Fichas');
lines.push('');
lines.push('| # | id | Nombre | Sector | Rubro | Prod. | Categorías | Precio | Acento | Layout |');
lines.push('|---:|---|---|---|---|---:|---|---|---|---|');
sorted.forEach((r, i) => {
  const price = r.min === r.max ? `${r.moneda} ${r.min}` : `${r.moneda} ${r.min}–${r.max}`;
  lines.push(
    `| ${i + 1} | \`${r.id}\` | ${r.nombre} | ${r.sector} | ${r.rubro} | ${r.productos} | ${r.categorias.join(', ') || '—'} | ${price} | ${r.acento || '—'} | ${r.layout || '—'} |`
  );
});
lines.push('');
lines.push('## Detalle por tienda');
lines.push('');
for (const r of sorted) {
  lines.push(`### ${r.nombre} · \`${r.id}\``);
  if (r.descripcion) lines.push(`> ${r.descripcion}`);
  lines.push('');
  lines.push(`- Sector: ${r.sector}`);
  lines.push(`- Rubro: ${r.rubro}`);
  lines.push(`- Productos: ${r.productos} en ${r.categorias.length} categoría(s): ${r.categorias.join(', ') || '—'}`);
  lines.push(`- Precios: ${r.moneda} ${r.min}–${r.max}`);
  lines.push(`- WhatsApp: ${r.whatsapp || 'sin configurar'}`);
  lines.push(`- Tema: acento \`${r.acento}\`, fuente \`${r.fuente}\``);
  lines.push(`- Layout: \`${r.layout}\` · familia \`${r.brand || '—'}\``);
  lines.push(`- Archivos: \`modelos/${r.id}/index.html\` + \`assets/theme-${r.id}.css\` + \`assets/cover-${r.id}.jpg\``);
  lines.push('');
}

const out = path.join(SITE_ROOT, 'INVENTARIO.md');
writeText(out, lines.join('\n'));
console.log(`Inventario generado: ${rel(out)}`);
console.log(`  ${rows.length} tiendas · ${totalProductos} productos`);
