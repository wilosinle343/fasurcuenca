# Reemplaza las 5 fotos de la portada de FARO SUR (tecnologia)
# Uso: deja tus fotos en assets\img\nuevas (cualquier nombre, jpg/png) y ejecuta
#      REEMPLAZAR-FOTOS-PORTADA.cmd  o  este script.
# Las recorta al formato de la portada, las rota segun EXIF y las guarda con el
# nombre exacto que espera index.html.

param(
  [string]$Carpeta = "assets\img\nuevas",
  [string]$Salida  = "assets\img",
  [int]$Ancho      = 1500,
  [int]$Alto       = 1000,
  [int]$Calidad    = 88
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$raiz = Split-Path -Parent $PSScriptRoot
function Ruta([string]$p){
  if ([System.IO.Path]::IsPathRooted($p)) { return $p }
  return (Join-Path $raiz $p)
}

$dirIn  = Ruta $Carpeta
$dirOut = Ruta $Salida
if (-not (Test-Path $dirIn))  { New-Item -ItemType Directory -Path $dirIn  | Out-Null }
if (-not (Test-Path $dirOut)) { New-Item -ItemType Directory -Path $dirOut | Out-Null }

# Orden de la portada. "Claves" sirve para emparejar por nombre de archivo.
$destinos = @(
  [pscustomobject]@{ Archivo = "hero-tec-audifonos.jpg";       Claves = @("audifon","auricular","headphone","headset") },
  [pscustomobject]@{ Archivo = "hero-tec-reloj.jpg";           Claves = @("reloj","watch","smartwatch") },
  [pscustomobject]@{ Archivo = "hero-tec-plancha.jpg";         Claves = @("plancha","planchita","plancha-ropa","iron") },
  [pscustomobject]@{ Archivo = "hero-tec-plancha-cabello.jpg"; Claves = @("cabello","pelo","hair","rizador") },
  [pscustomobject]@{ Archivo = "hero-tec-radio-mp4.jpg";       Claves = @("radio","mp4","parlante","bocina","altavoz","speaker") }
)

$extensiones = @(".jpg",".jpeg",".png",".bmp",".webp",".tif",".tiff",".heic",".heif")
$fotos = @(Get-ChildItem -Path $dirIn -File |
  Where-Object { $extensiones -contains $_.Extension.ToLowerInvariant() } |
  Sort-Object Name)

$ignoradas = @(Get-ChildItem -Path $dirIn -File |
  Where-Object { $extensiones -notcontains $_.Extension.ToLowerInvariant() })

if ($fotos.Count -eq 0) {
  Write-Host ""
  Write-Host "No hay fotos en: $dirIn" -ForegroundColor Yellow
  Write-Host "Copia ahi tus fotos (JPG o PNG) y vuelve a ejecutar."
  Write-Host "Formatos ideales: horizontal, al menos 1500 x 1000 px."
  exit 1
}

function TextoNormalizado([string]$s){
  $s = $s.ToLowerInvariant()
  $s = $s -replace "[áàäâ]", "a" -replace "[éèëê]", "e" -replace "[íìïî]", "i"
  $s = $s -replace "[óòöô]", "o" -replace "[úùüû]", "u" -replace "[ñ]", "n"
  return ($s -replace "[^a-z0-9]+", " ")
}

# 1) Asignar por palabra clave en el nombre.
# Orden de prioridad: lo mas especifico primero (cabello antes que plancha,
# porque "plancha de cabello" contiene las dos palabras).
$prioridad = @(3, 2, 0, 1, 4)
$asignadas = @{}
foreach ($foto in $fotos) {
  $nombre = TextoNormalizado $foto.BaseName
  foreach ($i in $prioridad) {
    if ($asignadas.ContainsKey($i)) { continue }
    foreach ($clave in $destinos[$i].Claves) {
      if ($nombre.Contains($clave)) {
        $asignadas[$i] = $foto
        break
      }
    }
    if ($asignadas.ContainsKey($i)) { break }
  }
}

# 2) Completar los huecos en orden
$restantes = @($fotos | Where-Object { $asignadas.Values -notcontains $_ })
foreach ($i in 0..($destinos.Count - 1)) {
  if ($asignadas.ContainsKey($i)) { continue }
  if ($restantes.Count -gt 0) {
    $asignadas[$i] = $restantes[0]
    $restantes = @($restantes | Select-Object -Skip 1)
  }
}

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

function GenerarFotoWic([string]$origen, [string]$destino){
  # Plan B para formatos que GDI+ no lee (WebP, HEIC, TIFF...).
  # Usa el decodificador de Windows (WIC).
  try { Add-Type -AssemblyName PresentationCore -ErrorAction Stop } catch { throw "No se pudo cargar el convertidor de imagenes de Windows." }
  $w = [System.Windows.Media.Imaging.BitmapDecoder]::Create(
    $origen,
    [System.Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat,
    [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
  $src = $w.Frames[0]

  # Orientacion EXIF (fotos de celular giradas)
  try {
    $meta = $src.Metadata
    if ($meta -and $meta.ContainsQuery("/app1/ifd/{ushort=274}")) {
      $rot = [int]$meta.GetQuery("/app1/ifd/{ushort=274}")
      $angulo = 0
      switch ($rot) { 3 { $angulo = 180 } 6 { $angulo = 90 } 8 { $angulo = 270 } }
      if ($angulo -ne 0) {
        $t = New-Object System.Windows.Media.RotateTransform($angulo)
        $src = New-Object System.Windows.Media.Imaging.TransformedBitmap($src, $t)
      }
    }
  } catch { }

  # Escalar tipo cover
  $escala = [Math]::Max($Ancho / $src.PixelWidth, $Alto / $src.PixelHeight)
  $st = New-Object System.Windows.Media.ScaleTransform($escala, $escala)
  $scaled = New-Object System.Windows.Media.Imaging.TransformedBitmap($src, $st)

  $x = [int](($scaled.PixelWidth  - $Ancho) / 2)
  $y = [int](($scaled.PixelHeight - $Alto) / 2)
  $rect = New-Object System.Windows.Int32Rect($x, $y, $Ancho, $Alto)
  $crop = New-Object System.Windows.Media.Imaging.CroppedBitmap($scaled, $rect)

  # Fondo blanco (por si la foto tiene transparencia) y recorte final
  $dv = New-Object System.Windows.Media.DrawingVisual
  $dc = $dv.RenderOpen()
  $dc.DrawRectangle([System.Windows.Media.Brushes]::White, $null, (New-Object System.Windows.Rect(0, 0, $Ancho, $Alto)))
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

function GenerarFoto([string]$origen, [string]$destino){
  try {
    GenerarFotoGdi $origen $destino
  } catch {
    # Si GDI+ no puede (WebP, HEIC...), se intenta con el decodificador de Windows
    GenerarFotoWic $origen $destino
  }
}

function GenerarFotoGdi([string]$origen, [string]$destino){
  $img = [System.Drawing.Image]::FromFile($origen)
  try {
    RotarSegunExif $img

    # Recorte tipo "cover": llena el marco sin deformar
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

Write-Host ""
Write-Host "Portada FARO SUR - reemplazo de fotos" -ForegroundColor Cyan
Write-Host ("Recorte: {0} x {1} px, calidad {2}" -f $Ancho, $Alto, $Calidad)
Write-Host ""

$hechas = 0
for ($i = 0; $i -lt $destinos.Count; $i++) {
  $destino = $destinos[$i]
  $rutaDestino = Join-Path $dirOut $destino.Archivo
  if (-not $asignadas.ContainsKey($i)) {
    Write-Host ("  [falta] {0}  (no hay foto para esta posicion)" -f $destino.Archivo) -ForegroundColor Yellow
    continue
  }
  $foto = $asignadas[$i]
  try {
    GenerarFoto $foto.FullName $rutaDestino
    $hechas++
    Write-Host ("  [ok]    {0}  <-  {1}" -f $destino.Archivo, $foto.Name) -ForegroundColor Green
  } catch {
    Write-Host ("  [error] {0}: {1}" -f $foto.Name, $_.Exception.Message) -ForegroundColor Red
  }
}

if ($ignoradas.Count -gt 0) {
  Write-Host ""
  Write-Host "Archivos no usados (formato no soportado):" -ForegroundColor Yellow
  $ignoradas | ForEach-Object { Write-Host ("  - " + $_.Name) }
  Write-Host "  Convierte a JPG o PNG (HEIC/WEBP no se pueden leer aqui)."
}

Write-Host ""
if ($hechas -gt 0) {
  Write-Host "Listo: $hechas foto(s) actualizada(s)." -ForegroundColor Green
  Write-Host "Abre o recarga la tienda con Ctrl + F5."
} else {
  Write-Host "No se genero ninguna foto." -ForegroundColor Yellow
}
