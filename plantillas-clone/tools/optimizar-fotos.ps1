param(
  [string]$Origen = "",
  [string]$Destino = "assets\img\productos",
  [int]$AnchoMax = 1200,
  [int]$Calidad = 80
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

if ([string]::IsNullOrWhiteSpace($Origen)) {
  $Origen = Read-Host "Carpeta con tus fotos originales (arrastra la carpeta aqui)"
}
$Origen = $Origen.Trim().Trim('"').Trim("'")
if (-not (Test-Path -LiteralPath $Origen -PathType Container)) {
  Write-Host "No existe la carpeta: $Origen" -ForegroundColor Red
  exit 1
}

$root = Split-Path -Parent $PSScriptRoot
$destPath = if ([IO.Path]::IsPathRooted($Destino)) { $Destino } else { Join-Path $root $Destino }
if (-not (Test-Path -LiteralPath $destPath)) { New-Item -ItemType Directory -Path $destPath -Force | Out-Null }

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

function LimpiarNombre([string]$nombre){
  $n = $nombre.Normalize([Text.NormalizationForm]::FormD)
  $n = ($n -replace '\p{Mn}', '')
  $n = $n.ToLowerInvariant() -replace '[^a-z0-9]+', '-' -replace '^-+|-+$', ''
  if (-not $n) { $n = 'foto' }
  return $n
}

$exts = @('.jpg','.jpeg','.png','.bmp','.gif','.tif','.tiff')
$fotos = @(Get-ChildItem -LiteralPath $Origen -File | Where-Object { $exts -contains $_.Extension.ToLowerInvariant() } | Sort-Object Name)
if (-not $fotos.Count) {
  Write-Host "No encontre fotos compatibles en $Origen" -ForegroundColor Yellow
  Write-Host "Formatos: JPG, PNG, BMP, GIF, TIFF. (WebP/HEIC no; exportalos como JPG primero.)"
  exit 0
}

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters(1)
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$Calidad)

Write-Host ""
Write-Host "Optimizando $($fotos.Count) foto(s) -> $destPath" -ForegroundColor Cyan
Write-Host ("Ancho maximo: {0} px · Calidad JPEG: {1}" -f $AnchoMax, $Calidad)
Write-Host ""

$totalAntes = 0; $totalDespues = 0; $n = 0
foreach ($f in $fotos) {
  try {
    $img = [System.Drawing.Image]::FromFile($f.FullName)
    RotarSegunExif $img
    $ratio = [Math]::Min(1.0, [double]$AnchoMax / [double]$img.Width)
    $w = [Math]::Max(1, [int][Math]::Round($img.Width * $ratio))
    $h = [Math]::Max(1, [int][Math]::Round($img.Height * $ratio))
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::White)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $base = LimpiarNombre ([IO.Path]::GetFileNameWithoutExtension($f.Name))
    $out = Join-Path $destPath "$base.jpg"
    $k = 2
    while (Test-Path -LiteralPath $out) { $out = Join-Path $destPath "$base-$k.jpg"; $k++ }
    $bmp.Save($out, $codec, $params)
    $bmp.Dispose(); $img.Dispose()
    $antes = $f.Length; $despues = (Get-Item -LiteralPath $out).Length
    $totalAntes += $antes; $totalDespues += $despues; $n++
    Write-Host ("  {0} -> {1}  ({2:N0} KB -> {3:N0} KB)" -f $f.Name, (Split-Path -Leaf $out), ($antes / 1KB), ($despues / 1KB))
  } catch {
    Write-Host ("  {0}: no se pudo procesar ({1})" -f $f.Name, $_.Exception.Message) -ForegroundColor Yellow
  }
}

Write-Host ""
Write-Host ("{0} foto(s) optimizada(s): {1:N1} MB -> {2:N1} MB" -f $n, ($totalAntes / 1MB), ($totalDespues / 1MB)) -ForegroundColor Green
Write-Host ("Guardadas en: {0}" -f $destPath)
Write-Host "Ahora en el editor puedes elegirlas en la lista del campo Imagen."
