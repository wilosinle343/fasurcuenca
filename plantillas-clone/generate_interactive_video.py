# Genera un video MP4 de portada (auriculares, celular, reloj) para FARO SUR.
# Uso:
#   python generate_interactive_video.py
#
# Requisitos (se instalan automaticamente si faltan):
#   pip install moviepy pillow
#
# Si no tienes moviepy/ffmpeg, la pagina ya funciona con la portada animada
# (slider) que usa las imagenes en assets/img/hero-tec-*.jpg.

import os, sys, subprocess, shutil

BASE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(BASE, "assets", "img")
OUT = os.path.join(BASE, "assets", "img", "hero-tecnologia.mp4")

IMAGES = [
    os.path.join(ASSETS, "hero-tec-auriculares.jpg"),
    os.path.join(ASSETS, "hero-tec-celular.jpg"),
    os.path.join(ASSETS, "hero-tec-reloj.jpg"),
]

# URLs de respaldo (Unsplash, uso libre) por si no existen las imagenes locales
URLS = [
    "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1200&h=900&q=80",
    "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&h=900&q=80",
    "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&h=900&q=80",
]

def ensure_deps():
    try:
        import moviepy  # noqa
        from PIL import Image  # noqa
        return
    except Exception:
        print("Instalando dependencias (moviepy, pillow)...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "moviepy", "pillow"])

def ensure_images():
    os.makedirs(ASSETS, exist_ok=True)
    try:
        import urllib.request
    except Exception:
        return
    for path, url in zip(IMAGES, URLS):
        if os.path.exists(path) and os.path.getsize(path) > 10000:
            print(f"OK imagen: {os.path.basename(path)}")
            continue
        print(f"Descargando: {os.path.basename(path)}")
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        with open(path, "wb") as f:
            f.write(data)
        print(f"  -> {len(data)//1024} KB")

def make_video():
    # Compatibilidad moviepy v1/v2
    try:
        from moviepy.editor import ImageClip, concatenate_videoclips
    except Exception:
        from moviepy import ImageClip, concatenate_videoclips

    clips = []
    for path in IMAGES:
        clip = ImageClip(path).set_duration(3)
        # zoom suave
        try:
            clip = clip.resize(lambda t: 1 + 0.03 * t)
        except Exception:
            pass
        clip = clip.fadein(0.4).fadeout(0.4)
        clips.append(clip)

    video = concatenate_videoclips(clips, method="compose")
    video = video.set_fps(24)
    print(f"Generando video: {OUT}")
    video.write_videofile(OUT, codec="libx264", audio=False, fps=24, preset="medium")
    print("Listo.")

def main():
    ensure_images()
    try:
        ensure_deps()
        make_video()
        print("")
        print("Video creado en:", OUT)
        print("Para usarlo en la portada, abre modelos/tecnologia/index.html y agrega")
        print('  data-video-src="../../assets/img/hero-tecnologia.mp4"')
        print('al elemento <figure id="heroMedia">.')
    except Exception as e:
        print("")
        print("No se pudo generar el MP4 automaticamente:", e)
        print("Pero la portada interactiva YA funciona con el slider de imagenes.")
        print("Archivos listos:")
        for p in IMAGES:
            print(" -", p, "(ok)" if os.path.exists(p) else "(falta)")

if __name__ == "__main__":
    main()
