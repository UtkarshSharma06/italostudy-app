"""Draws the Android launcher icons and launch screen logo from the brand logo.

Run from the repo root: python3 scripts/android-icons.py

SEASON = 'winter' uses the snowy night-purple icon in scripts/icon-winter.
Set it to None and run again to go back to the normal white icon.
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

SEASON = 'winter'
RES = Path('android/app/src/main/res')
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def trimmed(image):
    return image.crop(image.getchannel('A').getbbox())


def light_logo():
    """The dark-text logo, with its white background turned transparent."""
    rgb = Image.open('public/pwa-logo.png').convert('RGB').resize((2000, 2000), Image.LANCZOS)
    r, g, b = ImageChops.invert(rgb).split()
    alpha = ImageChops.lighter(ImageChops.lighter(r, g), b)
    # Strengthen the alpha so solid letters stay solid.
    alpha = alpha.point(lambda v: 0 if v < 6 else min(255, int(v * 2)))
    logo = rgb.convert('RGBA')
    logo.putalpha(alpha)
    return trimmed(logo)


def on_canvas(logo, size, width_share, background=None):
    canvas = Image.new('RGBA', (size, size), background or (0, 0, 0, 0))
    width = round(size * width_share)
    scaled = logo.resize((width, round(logo.height * width / logo.width)), Image.LANCZOS)
    canvas.alpha_composite(scaled, ((size - scaled.width) // 2, (size - scaled.height) // 2))
    return canvas


def save(image, folder, name):
    path = RES / folder
    path.mkdir(parents=True, exist_ok=True)
    image.save(path / name, optimize=True)


def round_icon(image, size):
    mask = Image.new('L', image.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, *image.size), fill=255)
    image = image.copy()
    image.putalpha(mask)
    return image.resize((size, size), Image.LANCZOS)


def adaptive_xml(background):
    xml = f'''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="{background}"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
'''
    for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
        (RES / 'mipmap-anydpi-v26' / name).write_text(xml)


light = light_logo()
dark = trimmed(Image.open('public/logo-dark-compact.png').convert('RGBA'))

for density, scale in DENSITIES.items():
    folder = f'mipmap-{density}'
    # Android shows the middle 72 of 108 units and only promises the middle 66.
    foreground = on_canvas(light, round(108 * scale), 0.50)
    save(foreground, folder, 'ic_launcher_foreground.png')

    mono = Image.new('RGBA', foreground.size, (255, 255, 255, 0))
    mono.putalpha(foreground.getchannel('A'))
    save(mono, folder, 'ic_launcher_monochrome.png')

    size = round(48 * scale)
    save(on_canvas(light, size, 0.80, (255, 255, 255, 255)), folder, 'ic_launcher.png')
    big = on_canvas(light, size * 4, 0.70, (255, 255, 255, 255))
    save(round_icon(big, size), folder, 'ic_launcher_round.png')

save(on_canvas(light, 1152, 0.52), 'drawable-nodpi', 'splash_logo.png')
save(on_canvas(dark, 1152, 0.52), 'drawable-night-nodpi', 'splash_logo.png')

store = Path('store-listing')
store.mkdir(exist_ok=True)
on_canvas(light, 512, 0.80, (255, 255, 255, 255)).convert('RGB').save(store / 'icon-512.png', optimize=True)
adaptive_xml('@color/ic_launcher_background')

if SEASON:
    # Both layers are 108 x 108 units; phones show the middle 72.
    art = Path(f'scripts/icon-{SEASON}')
    background = Image.open(art / 'background.png').convert('RGBA')
    foreground = Image.open(art / 'foreground.png').convert('RGBA')
    whole = Image.alpha_composite(background, foreground)
    edge = whole.width // 6
    shown = whole.crop((edge, edge, whole.width - edge, whole.height - edge))
    for density, scale in DENSITIES.items():
        folder = f'mipmap-{density}'
        layer, size = round(108 * scale), round(48 * scale)
        save(background.convert('RGB').resize((layer, layer), Image.LANCZOS), folder, 'ic_launcher_background.png')
        save(foreground.resize((layer, layer), Image.LANCZOS), folder, 'ic_launcher_foreground.png')
        save(shown.convert('RGB').resize((size, size), Image.LANCZOS), folder, 'ic_launcher.png')
        save(round_icon(shown, size), folder, 'ic_launcher_round.png')
    adaptive_xml('@mipmap/ic_launcher_background')
    shown.convert('RGB').resize((512, 512), Image.LANCZOS).save(store / 'icon-512.png', optimize=True)
else:
    for density in DENSITIES:
        (RES / f'mipmap-{density}' / 'ic_launcher_background.png').unlink(missing_ok=True)
