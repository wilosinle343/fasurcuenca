// Migra el catalogo de la web antigua (comercialfarosur) a la tienda tecnologia.
// Uso: node tools/migrar-catalogo.mjs
// - Lee los productos extraidos de la web antigua (datos/migracion/productos-farosur-web.json).
// - Conserva los productos que ya tenia la tienda y agrega los migrados (sin duplicar ids).
// - Regenera tarjetas, JSON de la tienda, navegacion, filtros y tarjetas de categoria.
// - Deja una copia del catalogo final en datos/migracion/catalogo-tecnologia.json.

import fs from 'node:fs';
import path from 'node:path';
import { SITE_ROOT, modelFile, extractStoreData, replaceStoreData, escapeHtml } from './lib.mjs';

const MODELO = 'tecnologia';
const file = modelFile(MODELO);
const fuente = path.join(SITE_ROOT, 'datos', 'migracion', 'productos-farosur-web.json');
const salida = path.join(SITE_ROOT, 'datos', 'migracion', 'catalogo-tecnologia.json');

const IMG = '../../assets/img/migrados';
const CATS = [
  { name: 'Tecnología', emoji: '🎧', slug: 'tecnologia' },
  { name: 'Hogar', emoji: '🏠', slug: 'hogar' },
  { name: 'Regalos', emoji: '🎁', slug: 'regalos' },
  { name: 'Joyería', emoji: '💎', slug: 'joyeria' },
  { name: 'Repuestos', emoji: '🔧', slug: 'repuestos' },
  { name: 'Juguetes', emoji: '🧸', slug: 'juguetes' },
  { name: 'Belleza', emoji: '💄', slug: 'belleza' },
  { name: 'Viajes y Vida', emoji: '🧳', slug: 'viajes-y-vida' },
  { name: 'Herramientas', emoji: '🛠️', slug: 'herramientas' },
];
const CAT_ORDER = CATS.map((c) => c.name);
const LEGACY = new Set(['Audio', 'Wearables', 'Accesorios', 'Computación', 'Creadores', 'Móviles']);

const fixCat = (value) => {
  const raw = String(value || '').trim();
  if (LEGACY.has(raw)) return 'Tecnología';
  if (/^joyer[ií]a$/i.test(raw)) return 'Joyería';
  if (/^hogar$/i.test(raw)) return 'Hogar';
  const hit = CATS.find((c) => c.name.toLowerCase() === raw.toLowerCase());
  return hit ? hit.name : raw || 'Hogar';
};

const fixName = (value) =>
  String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/;o\b/g, 'ño')
    .trim();

const num = (value) => {
  const clean = String(value ?? '')
    .replace(/[^\d.,-]/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.');
  const n = Number.parseFloat(clean);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

const money = (n) => '$ ' + Number(n || 0).toFixed(2);
const catSlug = (name) => (CATS.find((c) => c.name === name) || { slug: 'hogar' }).slug;
const placeholder = (name) => `${IMG}/_cat/${catSlug(name)}.svg`;
const attr = (value) => escapeHtml(String(value ?? ''));

const html = fs.readFileSync(file, 'utf8');
const prev = extractStoreData(html);
if (!prev.data) throw new Error(prev.error || 'La tienda no tiene store-data');

const byId = new Map(prev.data.products.map((p) => [p.id, { ...p }]));

const source = JSON.parse(fs.readFileSync(fuente, 'utf8'));
let added = 0;
let dropped = 0;
for (const raw of source) {
  const name = fixName(raw.name);
  if (!name || /^nuevo producto$/i.test(name)) {
    dropped++;
    continue;
  }
  if (byId.has(raw.id)) continue;

  const category = fixCat(raw.category);
  const images = [raw.image, ...(Array.isArray(raw.extraImages) ? raw.extraImages : [])]
    .filter(Boolean)
    .map((f) => `${IMG}/${String(f).replace(/\.[^.]+$/, '')}.jpg`);
  const price = num(raw.price);
  const old = num(raw.oldPrice);
  const desc = String(raw.specs || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' · ');

  byId.set(raw.id, {
    id: raw.id,
    name,
    price,
    old: old > price ? old : 0,
    stock: 20,
    category,
    description: desc || `Explora esta opción de ${category} y consulta disponibilidad con el negocio.`,
    hasPhoto: images.length > 0,
    image: images[0] || placeholder(category),
    ...(images.length > 1 ? { images } : {}),
  });
  added++;
}

// Los productos originales de la plantilla eran de tecnologia.
for (const p of byId.values()) {
  if (LEGACY.has(String(p.category))) p.category = 'Tecnología';
  if (!Array.isArray(p.images) && p.image) p.images = [p.image];
}

const products = [...byId.values()].sort((a, b) => {
  const ca = CAT_ORDER.indexOf(a.category);
  const cb = CAT_ORDER.indexOf(b.category);
  if (ca !== cb) return (ca < 0 ? 99 : ca) - (cb < 0 ? 99 : cb);
  return 0;
});

const counts = new Map();
for (const p of products) counts.set(p.category, (counts.get(p.category) || 0) + 1);
const total = products.length;

const data = { ...prev.data, products };
const json = JSON.stringify(data).replace(/</g, '\\u003c');

/* ---------- Tarjetas ---------- */
const VIEW_SVG =
  '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"></path></svg>';
const ADD_SVG =
  '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"></path></svg>';

function card(p) {
  const off = p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
  const img = `<img loading="lazy" src="${attr(p.image)}" alt="${attr(p.name)}"${p.hasPhoto === false ? ' width="800" height="600"' : ''} referrerpolicy="no-referrer" decoding="async"${p.fallback ? ` data-img-fallback="${attr(p.fallback)}"` : ''}>`;
  const badge = off > 0 ? `<span class="sg-badge" data-theme-visible="show_discount">-${off}%</span>` : '';
  const old = p.old > p.price ? `<del data-money="${p.old}" data-theme-visible="show_old">${money(p.old)}</del>` : '';
  return (
    `<article class="product sg-product" data-id="${attr(p.id)}" data-category="${attr(p.category)}" data-name="${attr(p.name)}" data-price="${p.price}"${off > 0 ? ' data-offer="1"' : ''}>
 <button class="sg-product-media" type="button" data-detail="${attr(p.id)}" aria-label="Ver ${attr(p.name)}">${img}${badge}<span class="sg-view">${VIEW_SVG}</span></button>
 <div class="sg-product-body"><span class="sg-product-cat">${escapeHtml(p.category)}</span><button class="sg-product-title" type="button" data-detail="${attr(p.id)}"><h3>${escapeHtml(p.name)}</h3></button><div class="sg-product-action"><div class="sg-price"><strong data-money="${p.price}">${money(p.price)}</strong>${old}</div><span class="sg-stock " data-theme-visible="show_stock" hidden=""><i></i>${Number(p.stock) || 0} disponibles</span><button type="button" class="sg-add" data-add="${attr(p.id)}" aria-label="Agregar ${attr(p.name)}">${ADD_SVG}<span data-theme-text="product_add_label">Agregar al carrito</span></button></div></div>
</article>`
  );
}

/* ---------- Navegacion y filtros ---------- */
const navLinks = CAT_ORDER.filter((c) => counts.has(c))
  .map((c) => `<a href="#catalogo" data-market-category="${attr(c)}">${escapeHtml(c)}</a>`)
  .join('');
const chips = CAT_ORDER.filter((c) => counts.has(c))
  .map((c) => `<button class="filter" data-category="${attr(c)}">${escapeHtml(c)}</button>`)
  .join('');
const footerLinks = CAT_ORDER.filter((c) => counts.has(c))
  .map((c) => `<li><a href="#catalogo" data-market-category="${attr(c)}">${escapeHtml(c)}</a></li>`)
  .join('');
const catCards = CAT_ORDER.filter((c) => counts.has(c))
  .map((name, i) => {
    const sample = products.find((p) => p.category === name && p.hasPhoto !== false);
    const img = sample ? sample.image : placeholder(name);
    return `<a class="un-cat" href="#catalogo" data-market-category="${attr(name)}"><img src="${attr(img)}" alt="" loading="lazy" width="450" height="338"><span><small>${String(i + 1).padStart(2, '0')} / ${counts.get(name)} opciones</small><b>${escapeHtml(name)}</b></span>${VIEW_SVG}</a>`;
  })
  .join('');

/* ---------- Reemplazos ---------- */
function swap(source, pattern, replacer, label) {
  if (!pattern.test(source)) throw new Error('No se encontro el bloque: ' + label);
  return source.replace(pattern, replacer);
}

let out = html;
out = swap(out, /(<div class="categories" id="categories">)[\s\S]*?(<\/div>)/, (_, a, b) => a + `<button class="filter active" data-category=""><span data-theme-text="filter_all">Todos</span></button>` + chips + `<button class="filter offer-filter" data-category="__offers"><span data-theme-text="filter_offers">En oferta</span></button>` + b, 'filtros');

out = swap(out, /(<nav class="un-nav"[^>]*><div class="un-wrap">)([\s\S]*?)(<\/div><\/nav>)/, (_, a, _body, b) => {
  const all = /<a href="#catalogo" data-market-category=""><svg[\s\S]*?<\/svg><b><span data-theme-text="nav_products">Todos los productos<\/span><\/b><\/a>/.exec(_body);
  const help = /<a class="un-help"[\s\S]*?<\/a>/.exec(_body);
  return a + (all ? all[0] : '') + navLinks + (help ? help[0] : '') + b;
}, 'navegacion');

out = swap(out, /(<div class="un-cat-grid">)[\s\S]*?(<\/div><\/section>)/, (_, a, b) => a + catCards + b, 'tarjetas de categoria');

out = swap(out, /(<h3>Explorar categorías<\/h3><ul>)[\s\S]*?(<\/ul>)/, (_, a, b) => a + footerLinks + b, 'categorias del pie');

out = swap(out, /(<div id="grid"[^>]*>)[\s\S]*?(<\/div><p class="empty")/, (_, a, b) => a + products.map(card).join('\n') + '\n' + b, 'tarjetas de producto');

out = out.replace(/(<span id="templateResultCount"[^>]*>)\d+ resultados(<\/span>)/, `$1${total} resultados$2`);

out = replaceStoreData(out, data);

/* ---------- Textos generales ---------- */
const TEXTS = [
  ['Audio, dispositivos y accesorios para crear tu propio ecosistema.', 'Hogar, tecnología, belleza, juguetes y más. Productos importados con entrega en Cuenca y todo el país.'],
  ['Audio, wearables y accesorios para crear tu propio ecosistema.', 'Hogar, tecnología, belleza, juguetes y más. Productos importados con entrega en Cuenca y todo el país.'],
  ['TECNOLOGíA', 'TIENDA'],
  ['Digital y conectado', 'Importados y con entrega'],
  ['DIGITAL Y CONECTADO', 'IMPORTADOS · ENTREGA RÁPIDA'],
  ['Todo tu mundo, mejor conectado.', 'Todo para tu hogar y tu familia.'],
  ['Encuentra tu dispositivo', 'Ver catálogo'],
  ['Audio · Wearables · Accesorios', 'Hogar · Tecnología · Regalos · Belleza'],
  ['NEXO TECH', 'FARO SUR'],
  ['COLLECTION / ECN', 'CATÁLOGO / ECN'],
  ['Encuentra tu próximo upgrade', 'Todo lo que buscas, en un solo lugar'],
  ['Explora por dispositivo y compara tus opciones.', 'Toca un producto y agrégalo a tu pedido.'],
  ['Explora por ecosistema', 'Explora por categoría'],
  ['Portada de NEXO TECH', 'Portada de COMERCIAL FARO SUR'],
  ['es_PE', 'es_EC'],
  ['NEXO%20TECH', 'COMERCIAL%20FARO%20SUR'],
];
for (const [from, to] of TEXTS) out = out.split(from).join(to);

/* ---------- Galeria de fotos en la ficha ---------- */
const GALLERY = `<!-- Galeria de fotos extra en la ficha del producto -->
<script>
(function () {
  var node = document.getElementById('store-data');
  if (!node) return;
  var data;
  try { data = JSON.parse(node.textContent); } catch (e) { return; }
  var byId = new Map(data.products.map(function (p) { return [p.id, p]; }));
  var media = document.querySelector('#detail .detail-media');
  var main = document.getElementById('detailImage');
  if (!media || !main) return;
  var strip = document.createElement('div');
  strip.id = 'detailThumbs';
  strip.setAttribute('style', 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px');
  media.appendChild(strip);
  function select(src) {
    main.src = src;
    Array.prototype.forEach.call(strip.children, function (b) {
      var on = b.dataset.src === src;
      b.style.borderColor = on ? '#17475c' : 'transparent';
      b.style.opacity = on ? '1' : '.62';
    });
  }
  function render(id) {
    var p = byId.get(id);
    if (!p) return;
    var imgs = (Array.isArray(p.images) && p.images.length) ? p.images : [p.image];
    strip.replaceChildren();
    if (imgs.length < 2) return;
    imgs.forEach(function (src) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.src = src;
      b.setAttribute('aria-label', 'Ver otra foto');
      b.style.cssText = 'width:62px;height:62px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:#eef2f6;cursor:pointer';
      var im = document.createElement('img');
      im.src = src;
      im.alt = '';
      im.loading = 'lazy';
      im.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
      b.appendChild(im);
      strip.appendChild(b);
    });
    select(imgs[0]);
  }
  document.querySelectorAll('[data-detail]').forEach(function (btn) {
    btn.addEventListener('click', function () { render(btn.dataset.detail); });
  });
  strip.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    ev.preventDefault();
    select(b.dataset.src);
  });
})();
</script>`;
if (!out.includes('Galeria de fotos extra en la ficha del producto')) {
  out = out.replace(/(<script src="\.\.\/\.\.\/assets\/app\.js" defer=""><\/script>)/, (m) => m + '\n' + GALLERY);
}

fs.writeFileSync(file, out, 'utf8');
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, JSON.stringify({ generado: new Date().toISOString(), productos: products }, null, 2), 'utf8');

console.log(`Productos: ${prev.data.products.length} previos + ${added} migrados = ${total}`);
console.log(`Descartados (sin datos): ${dropped}`);
console.log('Por categoria:', [...counts.entries()].map(([c, n]) => `${c} ${n}`).join(' · '));
console.log('Catalogo:', path.relative(SITE_ROOT, salida));
