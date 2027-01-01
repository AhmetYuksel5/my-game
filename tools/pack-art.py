#!/usr/bin/env python3
"""render-kule.cjs çıktısını kırpar, böceklerle birleştirir ve oyunun kullandığı dosyalara yazar.

  pip install pillow
  python3 tools/pack-art.py <render-kule çıktı klasörü>
"""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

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


for name in ['kule', 'kacakkat', 'gokdelen', 'tuglalar', 'elarabasi', 'sandik', 'silah', 'alcakduvar', 'ortaduvar', 'yuksekduvar',
             'kiriktugla', 'kiriksilah', 'kirikiksir', 'harc', 'yangin', 'buyuyenkule']:
    save(load(name), art / f'{name}.webp', 330)

# Duvardan Çal: duvarın bir parçasını koltuğuna sıkıştırıp götüren böcek
body = scaled(Image.open(art / 'sivil.webp').convert('RGBA'), h=600)
bar = scaled(load('duvarparcasi'), w=430).rotate(14, expand=True, resample=Image.BICUBIC)
canvas = Image.new('RGBA', (640, 640))
x = (640 - body.width) // 2
canvas.alpha_composite(body, (x, 20))
canvas.alpha_composite(bar, ((640 - bar.width) // 2, 265))
# Öndeki kol parçanın üstünden sarılır
cut = (round(body.width * 0.8), round(body.height * 0.42))
canvas.alpha_composite(body.crop((*cut, body.width, round(body.height * 0.66))), (x + cut[0], 20 + cut[1]))
save(canvas, art / 'calan.webp', 340)



def roach(name, k=2):
    im = Image.open(art / f'{name}.webp').convert('RGBA')
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


# Şaşkın böcek: gövdeye başka bir yüz takılır, boyu uzatılıp kısaltılır
def dopey(face, h, stretch, tilt=0, tool=None, size=0, grip=0.8, lean=-12):
    body = roach('sivil')
    d = ImageDraw.Draw(body)
    d.rectangle((0, 0, body.width, 112), fill=(0, 0, 0, 0))  # kendi antenleri gider, yeni kafa gelir
    head = roach(face, 1.32)
    mask = Image.new('L', head.size, 0)
    md = ImageDraw.Draw(mask)
    md.rectangle((0, 0, head.width, head.height * 0.3), fill=255)
    md.ellipse((head.width * 0.5 - 68, head.height * 0.08, head.width * 0.5 + 68, head.height * 0.8), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1.5))
    head.putalpha(Image.composite(head.getchannel('A'), Image.new('L', head.size, 0), mask))
    out = Image.new('RGBA', (620, 1000))
    if tool:  # alet arkada durur, sağ el sapını kavrar
        t = scaled(load(tool), h=size).rotate(lean, expand=True, resample=Image.BICUBIC)
        turn = math.radians(-lean)
        off = (grip - 0.5) * size
        out.alpha_composite(t, (round(305 - t.width / 2 + off * math.sin(turn)), round(725 - t.height / 2 - off * math.cos(turn))))
    out.alpha_composite(body, (50, 270))
    out.alpha_composite(head, (50 + 148 - head.width // 2, 270 + 180 - round(head.height * 0.45)))
    out = out.crop(out.getbbox())
    out = out.resize((round(out.width * h / out.height / stretch), h), Image.LANCZOS)
    return out.rotate(tilt, expand=True, resample=Image.BICUBIC)


# Motor saldırısı: kasanın üstüne doluşmuş iki şaşkın yolcu ve sürücü
canvas = Image.new('RGBA', (760, 900))
ox, oy = 130, 170
third = dopey('ifade_bayik', 470, 1.1, 6)
second = scaled(roach('ifade_sirit'), h=300).rotate(13, expand=True, resample=Image.BICUBIC)
canvas.alpha_composite(third, (ox + 20, oy - 160))
canvas.alpha_composite(second, (ox - 75, oy + 15))
canvas.alpha_composite(roach('motor'), (ox, oy))
save(canvas, art / 'motor3.webp', 360)

# Yayan baskın: sırık gibi uzun, orta boy ve bücür
tall = dopey('ifade_bayik', 720, 1.25, tool='supurge', size=560, grip=0.68)
mid = dopey('ifade_sirit', 540, 1, tool='tava', size=230, grip=0.9, lean=-20)
small = dopey('ifade_panik', 400, 0.85, tool='oklava', size=420, grip=0.66, lean=-16)
for name, im in [('averel', tall), ('ortanca', mid), ('bucur', small)]:
    save(im, art / f'{name}.webp', 360)
canvas = Image.new('RGBA', (1100, 760))
for im, x in [(tall, 0), (mid, 275), (small, 585)]:
    canvas.alpha_composite(im, (x, 740 - im.height))
save(canvas, art / 'yayan.webp', 360)

# Hırsız: siyah maske, bere ve sırtında çuval
thief = Image.new('RGBA', (560, 660))
bag = scaled(load('cuval'), h=300).rotate(-24, expand=True, resample=Image.BICUBIC)
thief.alpha_composite(bag, (20, 190))
thief.alpha_composite(roach('sivil'), (170, 10))
K = 4
over = Image.new('RGBA', (560 * K, 660 * K))
d = ImageDraw.Draw(over)
at = lambda *pts: [((170 + x) * K, (10 + y) * K) for x, y in pts]
d.polygon(at((80, 150), (100, 140), (150, 146), (196, 136), (203, 146), (203, 168), (192, 184), (170, 184), (153, 176), (138, 192), (108, 194), (86, 180), (74, 186), (66, 176), (76, 168)), fill='#1d1b26')
for x, y, q in [(125, 164, 21), (181, 160, 18)]:
    d.ellipse([c for pt in at((x - q, y - q), (x + q, y + q)) for c in pt], fill=(0, 0, 0, 0))
d.pieslice([c for pt in at((84, 72), (202, 196)) for c in pt], 190, 352, fill='#2b2838')
d.line(at((86, 128), (112, 124), (150, 126), (200, 120)), fill='#c9403a', width=15 * K, joint='curve')
d.ellipse([c for pt in at((130, 54), (158, 82)) for c in pt], fill='#c9403a')
thief.alpha_composite(over.resize(thief.size, Image.LANCZOS))
save(thief, art / 'hirsiz.webp', 350)

# Karttaki Usta ve Asker, Doktor gibi göğüsten yukarı
for name, source, end in [('usta', 'usta', 0.5), ('asker', 'asker_selam', 0.47)]:
    im = Image.open(art / f'{source}.webp').convert('RGBA')
    save(im.crop((0, 0, im.width, round(im.height * end))), art / f'{name}_yakin.webp', 200)

# Vesikalıklar: üretici satırlarındaki küçük resimde yüz belli olsun
for name, source, (x0, y0, x1, y1) in [
    ('usta', 'usta', (0.2, 0.09, 0.8, 0.43)),
    ('asker', 'asker', (0.16, 0.06, 0.84, 0.41)),
    ('doktor', 'doktor_yakin', (0.08, 0.14, 0.92, 0.72)),
]:
    im = Image.open(art / f'{source}.webp').convert('RGBA')
    save(im.crop((round(im.width * x0), round(im.height * y0), round(im.width * x1), round(im.height * y1))), art / f'vesika_{name}.webp', 200)

# Logo: kulesinin tepesine çıkmış usta
tower = scaled(load('logoduz'), w=470)
hero = scaled(Image.open(art / 'usta.webp').convert('RGBA'), h=560)
logo = Image.new('RGBA', (640, 1000))
logo.alpha_composite(tower, ((640 - tower.width) // 2, 535))
logo.alpha_composite(hero, ((640 - hero.width) // 2, 0))
save(logo, public / 'logo.webp', 420)
