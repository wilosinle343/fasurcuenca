param(
  [string[]]$Only = @(),
  [switch]$SkipAssets
)

$ErrorActionPreference = 'Stop'
$base = 'https://ecnlatamacademy.com'
$root = Join-Path $PSScriptRoot 'plantillas-clone'
$assets = Join-Path $root 'assets'
$models = Join-Path $root 'modelos'
New-Item -ItemType Directory -Force $assets, $models | Out-Null

$UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

function Fetch([string]$url, [string]$dest) {
  if (Test-Path -LiteralPath $dest) { return $true }
  for ($i = 1; $i -le 3; $i++) {
    try {
      Invoke-WebRequest -UseBasicParsing -Uri $url -Headers @{ 'User-Agent' = $UA } -OutFile $dest -TimeoutSec 90
      return $true
    } catch {
      if ($i -eq 3) { Write-Warning "FALLO $url : $($_.Exception.Message)"; return $false }
      Start-Sleep -Milliseconds (400 * $i)
    }
  }
}

function Read-Utf8([string]$p) { [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8) }
function Write-Utf8([string]$p, [string]$t) {
  [IO.File]::WriteAllText($p, $t, (New-Object Text.UTF8Encoding($false)))
}

# Rewrites absolute site URLs into a self-contained local tree.
# $assetPrefix: path from the HTML file to the assets folder ('' for root, '../..' for models)
# $rootPrefix : path from the HTML file to the clone root ('' for root, '../..' for models)
function Rewrite-Html([string]$html, [string]$assetPrefix, [string]$rootPrefix) {
  # 0. Normalize absolute internal URLs to root-relative so every rule below applies
  $html = $html.Replace('https://ecnlatamacademy.com/ventas/', '/ventas/')

  # 1. Dynamic endpoints that must stay online: covers (local), art/job/pharma photos, admin, theme
  # store-data JSON keeps slashes escaped (\/ventas\/...), so normalize those first
  $html = $html.Replace('"image":"\/ventas\/plantillas\/', '"image":"https:\/\/ecnlatamacademy.com\/ventas\/plantillas\/')
  $html = $html.Replace('"image":"/ventas/plantillas/', '"image":"https:\/\/ecnlatamacademy.com\/ventas\/plantillas\/')
  $html = $html.Replace('"fallback":"\/ventas\/plantillas\/', '"fallback":"https:\/\/ecnlatamacademy.com\/ventas\/plantillas\/')
  $html = $html.Replace('"fallback":"/ventas/plantillas/', '"fallback":"https:\/\/ecnlatamacademy.com\/ventas\/plantillas\/')
  $html = [regex]::Replace($html, '/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)cover=1(?:&amp;|&)v=[^"''\s>]*', 'TOKENA/cover-$1.jpg')
  $html = [regex]::Replace($html, '/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)cover=([2-9][0-9]*)(?:&amp;|&)v=[^"''\s>]*', 'TOKENA/cover-$1-$2.jpg')
  $html = $html.Replace('data-img-fallback="/ventas/plantillas/', 'data-img-fallback="TOKENFB')
  $html = [regex]::Replace($html, '/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)admin=1', 'TOKENADMIN$1')
  $html = [regex]::Replace($html, '/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)theme=1', 'TOKENA/theme-$1.css')
  # Any other photo endpoint (jobphoto, pharmphoto, ...) stays online
  $html = [regex]::Replace($html, '/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)(?!v=)([a-z]+)=([^"''\s>]+)', 'TOKENFB?modelo=$1&amp;$2=$3')

  # 2. Shared CSS / JS
  $html = [regex]::Replace($html, '/ventas/([a-zA-Z0-9\-\.]+\.(?:css|js))(?:\?[^"''\s>]*)?', 'TOKENA/$1')

  # 3. Model pages -> local files
  $html = [regex]::Replace($html, '/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:(?:&amp;|&)v=[^"''\s>]*)?', 'TOKENR/modelos/$1/index.html')

  # 4. Sector filters and gallery index
  $html = [regex]::Replace($html, '/ventas/plantillas/\?sector=([a-z]+)#catalogo', '#sector-$1')
  $html = $html.Replace('/ventas/plantillas/#catalogo', 'TOKENR/index.html#catalogo')
  $html = $html.Replace('action="/ventas/plantillas/"', 'action="TOKENR/index.html"')
  $html = $html.Replace('href="/ventas/plantillas/"', 'href="TOKENR/index.html"')

  # 5. Remove Cloudflare beacon (analytics, not part of the design)
  $html = [regex]::Replace($html, '<script[^>]*static\.cloudflareinsights\.com[^>]*>\s*</script>', '')

  # 6. Restore tokens (longer tokens first: TOKENA is a prefix of TOKENADMIN)
  $html = [regex]::Replace($html, 'TOKENADMIN([a-z0-9\-]+)', "$base/ventas/plantillas/?modelo=`$1&amp;admin=1")
  $html = $html.Replace('TOKENA', "$assetPrefix/assets")
  $html = $html.Replace('TOKENR', $rootPrefix)
  $html = $html.Replace('TOKENFB', "$base/ventas/plantillas/")
  return $html
}

# --- 1. Gallery page ---
$tmpGallery = Join-Path $env:TEMP 'ecn-gallery.html'
if (Test-Path $tmpGallery) { Remove-Item $tmpGallery -Force }
if (-not (Fetch "$base/ventas/plantillas/" $tmpGallery)) { throw 'No se pudo descargar la galería' }
$gallery = Read-Utf8 $tmpGallery
$ids = [regex]::Matches($gallery, 'modelo=([a-z0-9\-]+)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique

if ($Only.Count -gt 0) { $ids = $ids | Where-Object { $Only -contains $_ } }

Write-Host "Modelos detectados: $($ids.Count)" -ForegroundColor Cyan

# --- 2. Shared assets ---
$shared = @{
  'style.css'                 = "$base/ventas/style.css?v=2"
  'studio.css'                = "$base/ventas/studio.css?v=2"
  'catalog-impact.css'        = "$base/ventas/catalog-impact.css?v=2"
  'catalog-brand.css'         = "$base/ventas/catalog-brand.css?v=2"
  'catalog-luxe.css'          = "$base/ventas/catalog-luxe.css?v=3"
  'catalog-signature.css'     = "$base/ventas/catalog-signature.css?v=5"
  'professional-collection.css' = "$base/ventas/professional-collection.css?v=6"
  'brand-universe.css'        = "$base/ventas/brand-universe.css?v=4"
  'storefront-pro.css'        = "$base/ventas/storefront-pro.css?v=1"
  'sector-experience.css'     = "$base/ventas/sector-experience.css?v=20261209g"
  'pharmacy-collection.css'   = "$base/ventas/pharmacy-collection.css"
  'app.js'                    = "$base/ventas/app.js?v=19"
  'gallery-marketplace.css'   = "$base/ventas/gallery-marketplace.css?v=1"
  'brand-universe-gallery.css'= "$base/ventas/brand-universe-gallery.css?v=2"
  'gallery-marketplace.js'    = "$base/ventas/gallery-marketplace.js?v=1"
}
if (-not $SkipAssets) {
  foreach ($name in $shared.Keys) {
    $ok = Fetch $shared[$name] (Join-Path $assets $name)
    Write-Host ("  asset {0,-32} {1}" -f $name, $(if ($ok) { 'ok' } else { 'ERROR' }))
  }
}

# --- 3. Covers ---
foreach ($id in $ids) {
  $cover = Join-Path $assets "cover-$id.jpg"
  if (-not (Test-Path $cover)) {
    $ok = Fetch "$base/ventas/plantillas/?modelo=$id&cover=1&v=20261208universe" $cover
    Write-Host ("  cover {0,-32} {1}" -f $id, $(if ($ok) { 'ok' } else { 'ERROR' }))
  }
}
# Cover variants (e.g. cover=3 for one gallery card)
$coverVariants = [regex]::Matches($gallery, 'modelo=([a-z0-9\-]+)(?:&amp;|&)cover=([0-9]+)') | ForEach-Object { "$($_.Groups[1].Value)|$($_.Groups[2].Value)" } | Sort-Object -Unique
foreach ($key in $coverVariants) {
  $parts = $key.Split('|'); $id = $parts[0]; $n = $parts[1]
  if ($n -eq '1') { continue }
  $file = Join-Path $assets "cover-$id-$n.jpg"
  if (-not (Test-Path $file)) {
    $ok = Fetch "$base/ventas/plantillas/?modelo=$id&cover=$n&v=20261208universe" $file
    Write-Host ("  cover {0,-26} #{1} {2}" -f $id, $n, $(if ($ok) { 'ok' } else { 'ERROR' }))
  }
}

# --- 3b. Theme tokens per model (editable CSS variables) ---
foreach ($id in $ids) {
  $theme = Join-Path $assets "theme-$id.css"
  if (-not (Test-Path $theme)) {
    $ok = Fetch "$base/ventas/plantillas/?modelo=$id&theme=1" $theme
    Write-Host ("  theme {0,-32} {1}" -f $id, $(if ($ok) { 'ok' } else { 'ERROR' }))
  }
}

# --- 4. Model pages ---
$i = 0
foreach ($id in $ids) {
  $i++
  $dir = Join-Path $models $id
  New-Item -ItemType Directory -Force $dir | Out-Null
  $tmp = Join-Path $env:TEMP "ecn-$id.html"
  $dest = Join-Path $dir 'index.html'
  if (-not (Test-Path $dest)) {
    if (Test-Path $tmp) { Remove-Item $tmp -Force }
    if (-not (Fetch "$base/ventas/plantillas/?modelo=$id" $tmp)) { Write-Warning "Sin página: $id"; continue }
    $raw = Read-Utf8 $tmp
    $out = Rewrite-Html $raw '../..' '../..'
    Write-Utf8 $dest $out
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
  }
  Write-Host ("  [{0}/{1}] modelo {2}" -f $i, $ids.Count, $id)
}

# --- 5. Gallery ---
if ($Only.Count -eq 0) {
  $galleryOut = Rewrite-Html $gallery '.' '.'
  $searchJs = @'
<script>
(function(){
  var form=document.querySelector('.market-search');
  var input=document.getElementById('market-search');
  if(!form||!input)return;
  function apply(){
    var q=(input.value||'').trim().toLowerCase();
    var cards=document.querySelectorAll('.gallery-card');
    var visible=0;
    cards.forEach(function(card){
      var match=!q||card.textContent.toLowerCase().indexOf(q)!==-1;
      card.style.display=match?'':'none';
      if(match)visible++;
    });
    document.querySelectorAll('.market-collection').forEach(function(sec){
      var any=sec.querySelectorAll('.gallery-card').length && Array.prototype.some.call(sec.querySelectorAll('.gallery-card'),function(c){return c.style.display!=='none';});
      sec.style.display=any?'':'none';
    });
    var count=document.querySelector('.market-list-header p');
    if(count)count.textContent=q?visible+' modelos para "'+input.value.trim()+'"':'66 modelos disponibles';
  }
  form.addEventListener('submit',function(e){e.preventDefault();apply();var cat=document.getElementById('catalogo');if(cat)cat.scrollIntoView({behavior:'smooth'});});
  input.addEventListener('input',apply);
})();
</script>
'@
  $galleryOut = $galleryOut.Replace('</body>', "$searchJs</body>")
  Write-Utf8 (Join-Path $root 'index.html') $galleryOut
  Write-Host 'Galería guardada en plantillas-clone\index.html' -ForegroundColor Green
}
Write-Host 'Listo.' -ForegroundColor Green
