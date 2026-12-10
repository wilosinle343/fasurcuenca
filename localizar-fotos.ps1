param(
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'plantillas-clone'
$imgDir = Join-Path $root 'assets\img\remote'
New-Item -ItemType Directory -Force -Path $imgDir | Out-Null

$pages = @(Get-Item (Join-Path $root 'index.html')) +
         @(Get-ChildItem (Join-Path $root 'modelos') -Directory | ForEach-Object { Get-Item (Join-Path $_.FullName 'index.html') })

$pexels = @{}
$endpoints = @{}

foreach ($p in $pages) {
  $t = [IO.File]::ReadAllText($p.FullName, [Text.Encoding]::UTF8)

  foreach ($m in [regex]::Matches($t, 'https://images\.pexels\.com/photos/(\d+)/[^"''\s)<>]+')) {
    $id = $m.Groups[1].Value
    if (-not $pexels.ContainsKey($id)) {
      $u = $m.Value.Replace('&amp;', '&')
      $u = [regex]::Replace($u, '([?&])w=\d+', '${1}w=1200')
      $pexels[$id] = @{ url = $u; file = "pexels-$id.jpg"; ok = $false }
    }
  }

  foreach ($m in [regex]::Matches($t, 'https://ecnlatamacademy\.com/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)(art|jobphoto|pharmphoto)=([a-z0-9\-]+)[^"''\s<>]*')) {
    $modelo = $m.Groups[1].Value
    $param  = $m.Groups[2].Value
    $value  = $m.Groups[3].Value
    $key = "$modelo|$param|$value"
    if (-not $endpoints.ContainsKey($key)) {
      $slug = ($value.ToLower() -replace '[^a-z0-9\-]', '-')
      $prefix = switch ($param) { 'art' { 'art' } 'jobphoto' { 'job' } 'pharmphoto' { 'pharm' } }
      $endpoints[$key] = @{
        url  = $m.Value.Replace('&amp;', '&')
        file = "$prefix-$modelo-$slug"
        ok   = $false
      }
    }
  }
}

Write-Host ("Imagenes detectadas: {0} Pexels + {1} endpoints = {2}" -f $pexels.Count, $endpoints.Count, ($pexels.Count + $endpoints.Count)) -ForegroundColor Cyan

$total = $pexels.Count + $endpoints.Count
$done = 0
$okCount = 0
$fail = @()

function Save-Image([string]$url, [string]$baseName) {
  for ($attempt = 1; $attempt -le 2; $attempt++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 45 -Headers @{
        'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        'Referer'    = 'https://ecnlatamacademy.com/'
      }
      $ct = [string]$r.Headers['Content-Type']
      if ($ct -notmatch '^image/') { throw "Content-Type no es imagen: $ct" }
      $ext = switch -Regex ($ct) {
        'svg'  { '.svg' }
        'png'  { '.png' }
        'webp' { '.webp' }
        'gif'  { '.gif' }
        default { '.jpg' }
      }
      $path = Join-Path $imgDir ($baseName + $ext)
      $bytes = if ($r.Content -is [byte[]]) { $r.Content } else { [Text.Encoding]::UTF8.GetBytes([string]$r.Content) }
      [IO.File]::WriteAllBytes($path, $bytes)
      return $ext
    } catch {
      if ($attempt -eq 2) { return $null }
      Start-Sleep -Milliseconds 400
    }
  }
}

foreach ($id in @($pexels.Keys)) {
  $item = $pexels[$id]
  $ext = $null
  $target = Join-Path $imgDir $item.file
  if ((Test-Path $target) -and -not $Force) {
    $ext = '.jpg'
  } else {
    $ext = Save-Image $item.url ($item.file -replace '\.jpg$', '')
  }
  if ($ext) {
    $item.file = ($item.file -replace '\.[a-z]+$', $ext)
    $item.ok = $true
    $okCount++
  } else {
    $fail += $item.url
  }
  $done++
  if ($done % 50 -eq 0) { Write-Host ("  {0}/{1} descargadas ({2} ok)" -f $done, $total, $okCount) }
}

$done = $pexels.Count
foreach ($key in @($endpoints.Keys)) {
  $item = $endpoints[$key]
  $ext = $null
  $existing = Get-ChildItem $imgDir -Filter ($item.file + '.*') -File -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($existing -and -not $Force) {
    $ext = $existing.Extension
  } else {
    $ext = Save-Image $item.url $item.file
    Start-Sleep -Milliseconds 120
  }
  if ($ext) {
    $item.file = $item.file + $ext
    $item.ok = $true
    $okCount++
  } else {
    $fail += $item.url
  }
  $done++
  if ($done % 50 -eq 0) { Write-Host ("  {0}/{1} descargadas ({2} ok)" -f $done, $total, $okCount) }
}

Write-Host ("Descargadas: {0}/{1} | fallidas: {2}" -f $okCount, $total, $fail.Count) -ForegroundColor Green

# ---------- Reescribir paginas ----------
$pexJson = 'https:\\/\\/images\.pexels\.com\\/photos\\/(\d+)\\/[^"]*'
$pexHtml = 'https://images\.pexels\.com/photos/(\d+)/[^"''\s)<>]*'
$epJson  = 'https:\\/\\/ecnlatamacademy\.com\\/ventas\\/plantillas\\/\?modelo=([a-z0-9\-]+)(?:\\u0026|&amp;|&)(art|jobphoto|pharmphoto)=([a-z0-9\-]+)[^"]*'
$epHtml  = 'https://ecnlatamacademy\.com/ventas/plantillas/\?modelo=([a-z0-9\-]+)(?:&amp;|&)(art|jobphoto|pharmphoto)=([a-z0-9\-]+)[^"''\s<>]*'

$changed = 0
foreach ($p in $pages) {
  $t = [IO.File]::ReadAllText($p.FullName, [Text.Encoding]::UTF8)
  $orig = $t
  $isModel = $p.Directory.Name -ne 'plantillas-clone'
  $prefix = if ($isModel) { '../../assets/img/remote/' } else { './assets/img/remote/' }

  $t = [regex]::Replace($t, $pexJson, {
    param($m)
    $id = $m.Groups[1].Value
    if ($pexels.ContainsKey($id) -and $pexels[$id].ok) { $prefix + $pexels[$id].file } else { $m.Value }
  })

  $t = [regex]::Replace($t, $pexHtml, {
    param($m)
    $id = $m.Groups[1].Value
    if ($pexels.ContainsKey($id) -and $pexels[$id].ok) { $prefix + $pexels[$id].file } else { $m.Value }
  })

  $t = [regex]::Replace($t, $epJson, {
    param($m)
    $key = "$($m.Groups[1].Value)|$($m.Groups[2].Value)|$($m.Groups[3].Value)"
    if ($endpoints.ContainsKey($key) -and $endpoints[$key].ok) { $prefix + $endpoints[$key].file } else { $m.Value }
  })

  $t = [regex]::Replace($t, $epHtml, {
    param($m)
    $key = "$($m.Groups[1].Value)|$($m.Groups[2].Value)|$($m.Groups[3].Value)"
    if ($endpoints.ContainsKey($key) -and $endpoints[$key].ok) { $prefix + $endpoints[$key].file } else { $m.Value }
  })

  if ($t -ne $orig) {
    [IO.File]::WriteAllText($p.FullName, $t, (New-Object Text.UTF8Encoding($false)))
    $changed++
  }
}

Write-Host ("Paginas reescritas: {0}" -f $changed) -ForegroundColor Cyan

$remaining = 0
foreach ($p in $pages) {
  $t = [IO.File]::ReadAllText($p.FullName, [Text.Encoding]::UTF8)
  $remaining += ([regex]::Matches($t, 'https://images\.pexels\.com')).Count
  $remaining += ([regex]::Matches($t, 'ecnlatamacademy\.com/ventas/plantillas/\?modelo=[a-z0-9\-]+(?:&amp;|&)(art|jobphoto|pharmphoto)=')).Count
}
$size = (Get-ChildItem $imgDir -File | Measure-Object Length -Sum).Sum
Write-Host ("Referencias remotas restantes: {0} | imagenes locales: {1} ({2:N1} MB)" -f $remaining, (Get-ChildItem $imgDir -File).Count, ($size / 1MB)) -ForegroundColor Yellow

if ($fail.Count) {
  $fail | Select-Object -First 10 | ForEach-Object { Write-Host ("  FALLO: " + $_) -ForegroundColor Red }
  $fail | Set-Content (Join-Path $PSScriptRoot 'fallos-descarga.txt') -Encoding UTF8
}
