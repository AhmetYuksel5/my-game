#!/usr/bin/env python3
"""render-kule.cjs çıktısını kırpar, böceklerle birleştirir ve oyunun kullandığı dosyalara yazar.

  pip install pillow
  python3 tools/pack-art.py <render-kule çıktı klasörü>
"""
import sys
from pathlib import Path
from PIL import Image

src = Path(sys.argv[1])
public = Path(__file__).resolve().parent.parent / 'public'
art = public / 'art' / 'hamamcan3d'


def load(name):
    im = Image.open(src / f'{name}.png').convert('RGBA')
    return im.crop(im.getbbox())


def scaled(im, h=None, w=None):
    k = h / im.height if h else w / im.width
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


def save(im, path, longest):
    im = im.crop(im.getbbox())
    im.thumbnail((longest, longest), Image.LANCZOS)
    im.save(path, 'WEBP', quality=86, method=6)
    print(path.name, im.size, path.stat().st_size // 1024, 'KB')


for name in ['kule', 'kacakkat', 'gokdelen', 'tuglalar', 'kamyon', 'sandik']:
    save(load(name), art / f'{name}.webp', 330)

# Bariyerden Çal: bariyeri koltuğuna sıkıştırıp götüren böcek
body = scaled(Image.open(art / 'sivil.webp').convert('RGBA'), h=600)
bar = scaled(load('bariyer'), w=520).rotate(14, expand=True, resample=Image.BICUBIC)
canvas = Image.new('RGBA', (640, 640))
x = (640 - body.width) // 2
canvas.alpha_composite(body, (x, 20))
canvas.alpha_composite(bar, ((640 - bar.width) // 2, 285))
# Öndeki kol bariyerin üstünden sarılır
cut = (round(body.width * 0.8), round(body.height * 0.42))
canvas.alpha_composite(body.crop((*cut, body.width, round(body.height * 0.66))), (x + cut[0], 20 + cut[1]))
save(canvas, art / 'calan.webp', 340)

# Logo: kulesinin tepesine çıkmış usta
tower = scaled(load('logoduz'), w=470)
hero = scaled(Image.open(art / 'usta.webp').convert('RGBA'), h=560)
logo = Image.new('RGBA', (640, 1000))
logo.alpha_composite(tower, ((640 - tower.width) // 2, 535))
logo.alpha_composite(hero, ((640 - hero.width) // 2, 0))
save(logo, public / 'logo.webp', 420)
