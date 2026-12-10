param([int]$Port = 8099, [switch]$NoOpen)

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
if (-not $NoOpen) { Start-Process $url }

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
