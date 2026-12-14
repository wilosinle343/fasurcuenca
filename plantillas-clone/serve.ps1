param([int]$Port = 8099, [switch]$NoOpen, [switch]$Editor)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$modelsDir = Join-Path $root 'modelos'
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()

$types = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.png'  = 'image/png'
  '.webp' = 'image/webp'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.json' = 'application/json'
}

function Write-Utf8([string]$path, [string]$text) {
  [IO.File]::WriteAllText($path, $text, (New-Object Text.UTF8Encoding($false)))
}

function Send-Json($ctx, $obj, [int]$code = 200) {
  $json = $obj | ConvertTo-Json -Depth 12 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $ctx.Response.StatusCode = $code
  $ctx.Response.ContentType = 'application/json; charset=utf-8'
  $ctx.Response.ContentLength64 = $bytes.Length
  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $ctx.Response.OutputStream.Close()
}

$url = "http://localhost:$Port/"
Write-Host "Clon disponible en $url" -ForegroundColor Green
Write-Host "Editor disponible en ${url}editor.html" -ForegroundColor Cyan
if (-not $NoOpen) { Start-Process $(if ($Editor) { "${url}editor.html" } else { $url }) }

while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    $method = $ctx.Request.HttpMethod

    # ---------- API: listar modelos ----------
    if ($path -eq 'api/modelos' -and $method -eq 'GET') {
      $list = @()
      if (Test-Path $modelsDir) {
        $list = @(Get-ChildItem $modelsDir -Directory | Sort-Object Name | ForEach-Object { $_.Name })
      }
      Send-Json $ctx @{ modelos = $list }
      continue
    }

    # ---------- API: listar archivos de texto editables (o imágenes con ?tipo=imagenes) ----------
    if ($path -eq 'api/archivos' -and $method -eq 'GET') {
      $tipo = [string]$ctx.Request.QueryString['tipo']
      if ($tipo -eq 'imagenes') {
        $extsOk = @('.jpg','.jpeg','.png','.webp','.gif','.svg')
      } else {
        $extsOk = @('.html','.css','.js','.mjs','.json','.md','.txt','.ps1','.cmd','.yml','.yaml','.xml','.svg')
      }
      $rootFull = [IO.Path]::GetFullPath($root)
      $files = @(Get-ChildItem $rootFull -Recurse -File -Force | Where-Object {
        $rel = $_.FullName.Substring($rootFull.Length).TrimStart('\','/').Replace('\','/')
        ($extsOk -contains $_.Extension.ToLowerInvariant()) -and
        ($rel -notmatch '^\.git/') -and ($rel -notmatch '^dist/') -and ($rel -notmatch '/\.git/') -and
        ($rel -notmatch '^node_modules/') -and ($rel -notmatch '\.bak$') -and
        ($tipo -ne 'imagenes' -or $rel -match '^assets/')
      } | ForEach-Object {
        $_.FullName.Substring($rootFull.Length).TrimStart('\','/').Replace('\','/')
      } | Sort-Object)
      Send-Json $ctx @{ archivos = $files }
      continue
    }

    # ---------- API: guardar HTML y tema ----------
    if ($path -eq 'api/guardar' -and $method -eq 'POST') {
      if ($ctx.Request.ContentLength64 -gt 20MB) {
        Send-Json $ctx @{ ok = $false; error = 'El contenido supera 20 MB' } 413
        continue
      }
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
      $raw = $reader.ReadToEnd()
      $reader.Close()
      try { $payload = $raw | ConvertFrom-Json } catch {
        Send-Json $ctx @{ ok = $false; error = 'JSON inválido' } 400
        continue
      }
      $id = [string]$payload.modelo
      if ($id -notmatch '^[a-z0-9\-]{1,60}$') {
        Send-Json $ctx @{ ok = $false; error = 'Modelo inválido' } 400
        continue
      }
      $htmlPath = Join-Path $root "modelos\$id\index.html"
      $themePath = Join-Path $root "assets\theme-$id.css"
      if (-not (Test-Path -LiteralPath $htmlPath)) {
        Send-Json $ctx @{ ok = $false; error = "No existe el modelo $id" } 404
        continue
      }

      $html = [string]$payload.html
      $tema = [string]$payload.tema

      if ($html.Length -gt 0) {
        if ($html -notmatch '<html[\s>]') {
          Send-Json $ctx @{ ok = $false; error = 'El HTML no parece válido' } 400
          continue
        }
        Copy-Item $htmlPath "$htmlPath.bak" -Force
        Write-Utf8 $htmlPath $html
      }
      if ($tema.Length -gt 0) {
        if ($tema -notmatch '--st-') {
          Send-Json $ctx @{ ok = $false; error = 'El tema no parece un CSS de variables' } 400
          continue
        }
        if (Test-Path -LiteralPath $themePath) { Copy-Item $themePath "$themePath.bak" -Force }
        Write-Utf8 $themePath $tema
      }
      Send-Json $ctx @{ ok = $true; hora = (Get-Date).ToString('HH:mm:ss') }
      continue
    }

    # ---------- API: guardar cualquier archivo de texto del proyecto ----------
    if ($path -eq 'api/guardar-archivo' -and $method -eq 'POST') {
      if ($ctx.Request.ContentLength64 -gt 20MB) {
        Send-Json $ctx @{ ok = $false; error = 'El contenido supera 20 MB' } 413
        continue
      }
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
      $raw = $reader.ReadToEnd()
      $reader.Close()
      try { $payload = $raw | ConvertFrom-Json } catch {
        Send-Json $ctx @{ ok = $false; error = 'JSON inválido' } 400
        continue
      }
      $rel = ([string]$payload.ruta).Replace('\','/').TrimStart('/')
      $contenido = [string]$payload.contenido
      if ($rel -notmatch '^[\w\-./ ]{1,240}$' -or $rel -match '(^|/)\.\.(/|$)') {
        Send-Json $ctx @{ ok = $false; error = 'Ruta inválida' } 400
        continue
      }
      $rootFull = [IO.Path]::GetFullPath($root)
      $full = [IO.Path]::GetFullPath((Join-Path $rootFull $rel))
      if (-not $full.StartsWith($rootFull + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        Send-Json $ctx @{ ok = $false; error = 'Ruta fuera del proyecto' } 403
        continue
      }
      $relNorm = $full.Substring($rootFull.Length).TrimStart('\','/').Replace('\','/')
      $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
      $extsOk = @('.html','.css','.js','.mjs','.json','.md','.txt','.ps1','.cmd','.yml','.yaml','.xml','.svg')
      if ($extsOk -notcontains $ext) {
        Send-Json $ctx @{ ok = $false; error = "Extensión no editable: $ext" } 400
        continue
      }
      if ($relNorm -match '^\.git/' -or $relNorm -match '^dist/' -or $relNorm -match '(^|/)\.git/') {
        Send-Json $ctx @{ ok = $false; error = 'Esa carpeta está protegida' } 403
        continue
      }
      if ($ext -eq '.html' -and $contenido -notmatch '<html[\s>]') {
        Send-Json $ctx @{ ok = $false; error = 'El HTML no parece válido (falta <html>)' } 400
        continue
      }
      $dir = Split-Path -Parent $full
      if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
      if (Test-Path -LiteralPath $full) { Copy-Item -LiteralPath $full -Destination "$full.bak" -Force }
      Write-Utf8 $full $contenido
      Send-Json $ctx @{ ok = $true; ruta = $relNorm; hora = (Get-Date).ToString('HH:mm:ss') }
      continue
    }

    # ---------- API: subir una imagen desde el navegador ----------
    if ($path -eq 'api/subir-imagen' -and $method -eq 'POST') {
      if ($ctx.Request.ContentLength64 -gt 30MB) {
        Send-Json $ctx @{ ok = $false; error = 'La imagen supera 30 MB' } 413
        continue
      }
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
      $raw = $reader.ReadToEnd()
      $reader.Close()
      try { $payload = $raw | ConvertFrom-Json } catch {
        Send-Json $ctx @{ ok = $false; error = 'JSON inválido' } 400
        continue
      }
      $nombre = [string]$payload.nombre
      $data = [string]$payload.data
      $m = [regex]::Match($data, '^data:image/([a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$')
      if (-not $m.Success) {
        Send-Json $ctx @{ ok = $false; error = 'La imagen no llegó en formato válido' } 400
        continue
      }
      $mime = $m.Groups[1].Value.ToLowerInvariant()
      $bytes = [Convert]::FromBase64String($m.Groups[2].Value)
      if ($bytes.Length -gt 12MB) {
        Send-Json $ctx @{ ok = $false; error = 'La imagen supera 12 MB; optimízala antes' } 413
        continue
      }
      $extMap = @{ 'jpeg' = '.jpg'; 'jpg' = '.jpg'; 'png' = '.png'; 'webp' = '.webp'; 'gif' = '.gif'; 'svg+xml' = '.svg'; 'bmp' = '.bmp' }
      $ext = $extMap[$mime]
      if (-not $ext) {
        Send-Json $ctx @{ ok = $false; error = "Formato no soportado: $mime" } 400
        continue
      }
      $base = [IO.Path]::GetFileNameWithoutExtension($nombre)
      $norm = $base.Normalize([Text.NormalizationForm]::FormD)
      $norm = ($norm -replace '\p{Mn}', '').ToLowerInvariant() -replace '[^a-z0-9]+', '-'
      $norm = $norm.Trim('-')
      if (-not $norm) { $norm = 'imagen' }

      $dirDest = Join-Path $root 'assets\img\productos'
      if (-not (Test-Path -LiteralPath $dirDest)) { New-Item -ItemType Directory -Path $dirDest -Force | Out-Null }
      $finalName = "$norm$ext"
      $k = 2
      while (Test-Path -LiteralPath (Join-Path $dirDest $finalName)) { $finalName = "$norm-$k$ext"; $k++ }
      $outPath = Join-Path $dirDest $finalName

      $optimizada = $false
      if (($ext -eq '.jpg' -or $ext -eq '.png') -and $bytes.Length -gt 200KB) {
        try {
          Add-Type -AssemblyName System.Drawing
          $ms = New-Object IO.MemoryStream(, $bytes)
          $img = [System.Drawing.Image]::FromStream($ms)
          try {
            $pi = $img.GetPropertyItem(0x0112)
            $v = [BitConverter]::ToUInt16($pi.Value, 0)
            switch ($v) {
              3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
              6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
              8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
            }
          } catch { }
          $ratio = [Math]::Min(1.0, [double]1200 / [double]$img.Width)
          if ($ratio -lt 1) {
            $w = [int][Math]::Max(1, [Math]::Round($img.Width * $ratio))
            $h = [int][Math]::Max(1, [Math]::Round($img.Height * $ratio))
            $bmp = New-Object System.Drawing.Bitmap($w, $h)
            $g = [System.Drawing.Graphics]::FromImage($bmp)
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            if ($ext -eq '.jpg') { $g.Clear([System.Drawing.Color]::White) }
            $g.DrawImage($img, 0, 0, $w, $h)
            $g.Dispose()
            if ($ext -eq '.jpg') {
              $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
              $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
              $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]82)
              $bmp.Save($outPath, $codec, $ep)
            } else {
              $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
            }
            $bmp.Dispose()
            $optimizada = $true
          }
          $img.Dispose()
          $ms.Dispose()
        } catch { $optimizada = $false }
      }
      if (-not $optimizada) { [IO.File]::WriteAllBytes($outPath, $bytes) }

      $finalBytes = (Get-Item -LiteralPath $outPath).Length
      Send-Json $ctx @{ ok = $true; ruta = "assets/img/productos/$finalName"; bytes = $finalBytes; optimizada = $optimizada }
      continue
    }

    if ($method -ne 'GET') {
      Send-Json $ctx @{ ok = $false; error = 'Método no permitido' } 405
      continue
    }

    # ---------- Archivos estáticos ----------
    if ([string]::IsNullOrWhiteSpace($path)) { $path = 'index.html' }
    if ($path.EndsWith('/')) { $path += 'index.html' }

    $file = Join-Path $root $path
    $full = [IO.Path]::GetFullPath($file)
    if (-not $full.StartsWith([IO.Path]::GetFullPath($root), [StringComparison]::OrdinalIgnoreCase)) {
      $ctx.Response.StatusCode = 403
      $ctx.Response.OutputStream.Close()
    } elseif (Test-Path -LiteralPath $full -PathType Leaf) {
      $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
      $ctx.Response.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      $bytes = [IO.File]::ReadAllBytes($full)
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $ctx.Response.OutputStream.Close()
    } else {
      $ctx.Response.StatusCode = 404
      $msg = [Text.Encoding]::UTF8.GetBytes("404 - No encontrado: $path")
      $ctx.Response.OutputStream.Write($msg, 0, $msg.Length)
      $ctx.Response.OutputStream.Close()
    }
  } catch {
    try {
      if ($ctx.Response.OutputStream.CanWrite) {
        $bytes = [Text.Encoding]::UTF8.GetBytes('Error del servidor: ' + $_.Exception.Message)
        $ctx.Response.StatusCode = 500
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        $ctx.Response.OutputStream.Close()
      }
    } catch { }
  }
}
