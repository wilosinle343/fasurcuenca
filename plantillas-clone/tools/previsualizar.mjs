#!/usr/bin/env node
// Sirve una carpeta estática para revisar lo publicado, sin API de guardado.
// Uso: node tools/previsualizar.mjs [--carpeta dist] [--puerto 8100]

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { SITE_ROOT, parseArgs, rel } from './lib.mjs';

const args = parseArgs();
const folder = path.resolve(SITE_ROOT, String(args.carpeta || 'dist'));
const port = Number(args.puerto || 8100);

if (!fs.existsSync(folder)) {
  console.error(`No existe la carpeta ${folder}. Ejecuta primero: node tools/publicar.mjs`);
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const full = path.resolve(folder, '.' + pathname);
    if (!full.startsWith(folder)) {
      res.writeHead(403).end('403');
      return;
    }
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 - ' + pathname);
      return;
    }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(full).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('500 - ' + err.message);
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Vista previa de ${rel(folder)} en http://localhost:${port}/`);
  console.log('Ctrl + C para cerrar.');
});
