// Utilidades compartidas por las herramientas de administración.
// Node 18+ · sin dependencias externas.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOLS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const SITE_ROOT = path.resolve(TOOLS_DIR, '..');
export const MODELS_DIR = path.join(SITE_ROOT, 'modelos');
export const ASSETS_DIR = path.join(SITE_ROOT, 'assets');

export function readText(file) {
  return fs.readFileSync(file, 'utf8');
}

export function writeText(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}

export function exists(file) {
  return fs.existsSync(file);
}

export function listModels() {
  if (!fs.existsSync(MODELS_DIR)) return [];
  return fs
    .readdirSync(MODELS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

export function modelFile(id, name = 'index.html') {
  return path.join(MODELS_DIR, id, name);
}

/** Devuelve el JSON de <script id="store-data"> o null si no existe/no parsea. */
export function extractStoreData(html) {
  const m = html.match(
    /<script\b[^>]*\bid=["']store-data["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (!m) return { data: null, raw: null, error: 'No existe <script id="store-data">' };
  try {
    return { data: JSON.parse(m[1]), raw: m[1], error: null };
  } catch (err) {
    return { data: null, raw: m[1], error: 'JSON inválido: ' + err.message };
  }
}

/** Reemplaza el JSON de store-data conservando el resto del HTML. */
export function replaceStoreData(html, data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const re = /(<script\b[^>]*\bid=["']store-data["'][^>]*>)([\s\S]*?)(<\/script>)/i;
  if (!re.test(html)) throw new Error('No existe <script id="store-data">');
  return html.replace(re, (_, open, _body, close) => open + json + close);
}

/** Atributos de una etiqueta HTML ya capturada. */
export function attr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return undefined;
  return m[2] ?? m[3] ?? m[4] ?? '';
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Normaliza un número a 2 decimales, sin basura de coma flotante. */
export function money2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function formatMoney(n, currency = 'S/') {
  return `${currency} ${money2(n).toFixed(2)}`;
}

export function listFilesRecursive(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
}

/** Configuración editable del proyecto. */
export function loadConfig() {
  const file = path.join(SITE_ROOT, 'tiendas.config.json');
  if (!fs.existsSync(file)) {
    throw new Error(
      'Falta tiendas.config.json. Créalo a partir de tiendas.config.example.json'
    );
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function parseArgs(argv = process.argv.slice(2)) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

export function rel(file) {
  return path.relative(SITE_ROOT, file).replace(/\\/g, '/');
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}
