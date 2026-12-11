# Genera la portada de FARO SUR a partir de las fotos de una carpeta.
#
# 1. Deja tus fotos en  assets\img\portada   (cualquier nombre, cualquier cantidad)
# 2. Ejecuta ACTUALIZAR-PORTADA.cmd (o este script)
# 3. Recarga la tienda con Ctrl + F5
#
# El script recorta y optimiza cada foto, y escribe assets\img\portada\portada.json
# con la lista y el orden. La pagina lee ese archivo: lo que este en la carpeta
# es lo que se ve en la portada. Los originales no se tocan.

param(
  [string]$Carpeta = "assets\img\portada",
  [int]$Ancho      = 1500,
  [int]$Alto       = 1000,
  [int]$Calidad    = 86
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$raiz = Split-Path -Parent $PSScriptRoot
function Ruta([string]$p){
  if ([System.IO.Path]::IsPathRooted($p)) { return $p }
  return (Join-Path $raiz $p)
}

$dirIn  = Ruta $Carpeta
$dirWeb = Join-Path $dirIn "web"
$dirJson = Join-Path $dirIn "portada.json"

if (-not (Test-Path $dirIn))  { New-Item -ItemType Directory -Path $dirIn  | Out-Null }
if (-not (Test-Path $dirWeb)) { New-Item -ItemType Directory -Path $dirWeb | Out-Null }

$extensiones = @(".jpg",".jpeg",".png",".bmp",".webp",".tif",".tiff",".heic",".heif",".gif")

function TextoPlano([string]$s){
  $s = $s.Normalize([Text.NormalizationForm]::FormD)
  $sb = New-Object System.Text.StringBuilder
  foreach ($c in $s.ToCharArray()) {
    if ([Globalization.CharUnicodeInfo]::GetUnicodeCategory($c) -ne 'NonSpacingMark') { [void]$sb.Append($c) }
  }
  return $sb.ToString().Normalize([Text.NormalizationForm]::FormC)
}

function Slug([string]$s){
  $s = TextoPlano $s
  $s = $s.ToLowerInvariant() -replace "[^a-z0-9]+", "-"
  $s = $s.Trim("-")
  if (-not $s) { $s = "foto" }
  return $s
}

function Titulo([string]$s){
  $t = $s -replace "^[0-9]+[ _.-]*", "" -replace "[-_]+", " " -replace "\s+", " "
  $t = $t.Trim()
  if (-not $t) { return "Portada" }
  return $t.Substring(0,1).ToUpperInvariant() + $t.Substring(1)
}

# --- Conversion de imagen (GDI+ y, si falla, el decodificador de Windows) ---

function RotarSegunExif([System.Drawing.Image]$img){
  try {
    $pi = $img.GetPropertyItem(0x0112)
    $v = [BitConverter]::ToUInt16($pi.Value, 0)
    switch ($v) {
      2 { $img.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX) }
      3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
      4 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipX) }
      5 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipX) }
      6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
      7 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipX) }
      8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
    }
  } catch { }
}

function ConvertirConGdi([string]$origen, [string]$destino){
  $img = [System.Drawing.Image]::FromFile($origen)
  try {
    RotarSegunExif $img
    $escala = [Math]::Max($Ancho / $img.Width, $Alto / $img.Height)
    $dw = [int][Math]::Ceiling($img.Width * $escala)
    $dh = [int][Math]::Ceiling($img.Height * $escala)

    $bmp = New-Object System.Drawing.Bitmap($Ancho, $Alto)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.PixelOffsetMode   = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $g.SmoothingMode     = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $g.Clear([System.Drawing.Color]::White)
      $g.DrawImage($img, [int](($Ancho - $dw) / 2), [int](($Alto - $dh) / 2), $dw, $dh)
    } finally { $g.Dispose() }

    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
      Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
      [System.Drawing.Imaging.Encoder]::Quality, [long]$Calidad)
    $bmp.Save($destino, $codec, $ep)
    $bmp.Dispose()
  } finally {
    $img.Dispose()
  }
}

function ConvertirConWic([string]$origen, [string]$destino){
  Add-Type -AssemblyName PresentationCore
  $w = [System.Windows.Media.Imaging.BitmapDecoder]::Create(
    $origen,
    [System.Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat,
    [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
  $src = $w.Frames[0]

  try {
    $meta = $src.Metadata
    if ($meta -and $meta.ContainsQuery("/app1/ifd/{ushort=274}")) {
      $rot = [int]$meta.GetQuery("/app1/ifd/{ushort=274}")
      $angulo = 0
      switch ($rot) { 3 { $angulo = 180 } 6 { $angulo = 90 } 8 { $angulo = 270 } }
      if ($angulo -ne 0) {
        $src = New-Object System.Windows.Media.Imaging.TransformedBitmap(
          $src, (New-Object System.Windows.Media.RotateTransform($angulo)))
      }
    }
  } catch { }

  $escala = [Math]::Max($Ancho / $src.PixelWidth, $Alto / $src.PixelHeight)
  $scaled = New-Object System.Windows.Media.Imaging.TransformedBitmap(
    $src, (New-Object System.Windows.Media.ScaleTransform($escala, $escala)))

  $x = [int](($scaled.PixelWidth  - $Ancho) / 2)
  $y = [int](($scaled.PixelHeight - $Alto) / 2)
  $crop = New-Object System.Windows.Media.Imaging.CroppedBitmap(
    $scaled, (New-Object System.Windows.Int32Rect($x, $y, $Ancho, $Alto)))

  $dv = New-Object System.Windows.Media.DrawingVisual
  $dc = $dv.RenderOpen()
  $dc.DrawRectangle([System.Windows.Media.Brushes]::White, $null,
    (New-Object System.Windows.Rect(0, 0, $Ancho, $Alto)))
  $dc.DrawImage($crop, (New-Object System.Windows.Rect(0, 0, $Ancho, $Alto)))
  $dc.Close()
  $rtb = New-Object System.Windows.Media.Imaging.RenderTargetBitmap(
    $Ancho, $Alto, 96, 96, [System.Windows.Media.PixelFormats]::Pbgra32)
  $rtb.Render($dv)

  $enc = New-Object System.Windows.Media.Imaging.JpegBitmapEncoder
  $enc.QualityLevel = $Calidad
  $enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($rtb))
  $fs = [System.IO.File]::Create($destino)
  try { $enc.Save($fs) } finally { $fs.Dispose() }
}

function ConvertirFoto([string]$origen, [string]$destino){
  try {
    ConvertirConGdi $origen $destino
  } catch {
    ConvertirConWic $origen $destino
  }
}

# --- Lectura de la carpeta ---

$fotos = @(Get-ChildItem -Path $dirIn -File |
  Where-Object { $extensiones -contains $_.Extension.ToLowerInvariant() } |
  Sort-Object `
    @{ Expression = { if ($_.BaseName -match '^(\d+)') { [int]$Matches[1] } else { [int]::MaxValue } } },
    Name)

if ($fotos.Count -eq 0) {
  Write-Host ""
  Write-Host "La carpeta esta vacia:" -ForegroundColor Yellow
  Write-Host "  $dirIn"
  Write-Host "Copia ahi tus fotos y vuelve a ejecutar."
  exit 1
}

Write-Host ""
Write-Host "Portada FARO SUR" -ForegroundColor Cyan
Write-Host ("Carpeta: {0}" -f $dirIn)
Write-Host ("Formato: {0} x {1} px, calidad {2}. Fotos encontradas: {3}" -f $Ancho, $Alto, $Calidad, $fotos.Count)
Write-Host ""

$lista = New-Object System.Collections.ArrayList
$usados = New-Object System.Collections.Generic.HashSet[string]
$n = 0

foreach ($foto in $fotos) {
  $n++
  $alt  = Titulo $foto.BaseName
  $slug = Slug $alt

  if ($foto.Extension.ToLowerInvariant() -eq ".gif") {
    # GIF animado: se copia tal cual para no perder la animacion
    $nombre = "{0:00}-{1}.gif" -f $n, $slug
    $destino = Join-Path $dirWeb $nombre
    Copy-Item $foto.FullName $destino -Force
  } else {
    $nombre = "{0:00}-{1}.jpg" -f $n, $slug
    $destino = Join-Path $dirWeb $nombre
    try {
      ConvertirFoto $foto.FullName $destino
    } catch {
      Write-Host ("  [error] {0}: {1}" -f $foto.Name, $_.Exception.Message) -ForegroundColor Red
      $n--
      continue
    }
  }

  [void]$usados.Add($nombre)
  [void]$lista.Add([pscustomobject]@{ src = "web/$nombre"; alt = $alt })
  $kb = [int]((Get-Item $destino).Length / 1KB)
  Write-Host ("  [ok] {0:00}. {1}  ({2} KB)  <- {3}" -f $n, $alt, $kb, $foto.Name) -ForegroundColor Green
}

# Video opcional: si existe portada.mp4 en la carpeta, la portada lo usa
$video = $null
if (Test-Path (Join-Path $dirIn "portada.mp4")) { $video = "portada.mp4" }

# Borrar solo las copias generadas que ya no corresponden.
# Un archivo suelto (una foto que el usuario dejo por error aqui) NO se borra.
Get-ChildItem $dirWeb -File | Where-Object { -not $usados.Contains($_.Name) } | ForEach-Object {
  if ($_.Name -match '^\d{2,}-.*\.(jpg|gif)$') {
    Remove-Item $_.FullName -Force
    Write-Host ("  [limpia] " + $_.Name)
  } else {
    Write-Host ("  [aviso] {0} esta dentro de la subcarpeta web. Las fotos van en {1}" -f $_.Name, $dirIn) -ForegroundColor Yellow
  }
}

$salida = [ordered]@{
  generado = (Get-Date).ToString("yyyy-MM-dd HH:mm")
  video    = $video
  fotos    = @($lista)
}
$json = $salida | ConvertTo-Json -Depth 5 -Compress
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($dirJson, $json, $utf8)

Write-Host ""
Write-Host ("Listo: {0} foto(s). Archivo generado: portada.json" -f $lista.Count) -ForegroundColor Green
Write-Host ("Tamano total optimizado: {0} KB" -f [int](((Get-ChildItem $dirWeb -File | Measure-Object Length -Sum).Sum) / 1KB))
Write-Host "Recarga la tienda con Ctrl + F5."
