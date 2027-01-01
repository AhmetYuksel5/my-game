#!/usr/bin/env python3
"""Soft 3D üretilmiş görsellerin düz arka planını kenarlardan temizce şeffaflaştırıp .webp kaydeder.

Kullanım:
  /usr/bin/python3 tools/cutout-soft3d.py <girdi.png> <hedef.webp> [max_boyut=360] [tolerans=28]
  /usr/bin/python3 tools/cutout-soft3d.py --vesika <girdi.webp> <hedef.webp> [max_boyut=200]
"""
import sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter


def remove_bg(im: Image.Image, tol: float = 28.0) -> Image.Image:
    rgba = im.convert('RGBA')
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]

    # 4 köşeden medyan arka plan rengini bul
    p = max(6, min(18, min(h, w) // 25))
    corners = np.concatenate([
        rgb[:p, :p].reshape(-1, 3),
        rgb[:p, -p:].reshape(-1, 3),
        rgb[-p:, :p].reshape(-1, 3),
        rgb[-p:, -p:].reshape(-1, 3),
    ], axis=0)
    bg = np.median(corners, axis=0)

    # Algısal ağırlıklı RGB mesafesi
    diff = rgb - bg
    dist = np.sqrt(0.30 * diff[:, :, 0] ** 2 + 0.59 * diff[:, :, 1] ** 2 + 0.11 * diff[:, :, 2] ** 2)

    # Dış sınırlardan 8-komşulu flood-fill (içteki beyaz göz/diş/önlük korunur)
    cand = dist < tol
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not bg_mask[y, x]:
                bg_mask[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not bg_mask[y, x]:
                bg_mask[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny in (cy - 1, cy, cy + 1):
            if ny < 0 or ny >= h:
                continue
            for nx in (cx - 1, cx, cx + 1):
                if nx < 0 or nx >= w or bg_mask[ny, nx]:
                    continue
                if cand[ny, nx]:
                    bg_mask[ny, nx] = True
                    q.append((ny, nx))

    # Kenar yumuşatma (1-2 px geçiş bandı)
    alpha = np.where(bg_mask, 0.0, 255.0).astype(np.float32)
    # Arka plana komşu sınır piksellerinde renk mesafesine göre yumuşak alfa + renk sızıntısını azalt
    soft_band = (~bg_mask) & (dist < tol * 1.9)
    dilated_bg = np.zeros_like(bg_mask)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            ys = slice(max(0, dy), h + min(0, dy))
            xs = slice(max(0, dx), w + min(0, dx))
            yd = slice(max(0, -dy), h + min(0, -dy))
            xd = slice(max(0, -dx), w + min(0, -dx))
            dilated_bg[yd, xd] |= bg_mask[ys, xs]

    edge = soft_band & dilated_bg
    if np.any(edge):
        t = np.clip((dist[edge] - tol * 0.75) / (tol * 1.15), 0.0, 1.0)
        alpha[edge] = t * 255.0

    # Çok küçük 1-2 px kenar kalıntısı için alfa kanalını çok hafif yumuşat
    alpha_im = Image.fromarray(np.clip(alpha, 0, 255).astype(np.uint8), 'L')
    alpha_im = alpha_im.filter(ImageFilter.GaussianBlur(0.6))
    a_np = np.array(alpha_im, dtype=np.uint8)
    a_np[bg_mask] = 0

    out = np.dstack([arr[:, :, :3].astype(np.uint8), a_np])
    res = Image.fromarray(out, 'RGBA')
    bbox = res.getbbox()
    return res.crop(bbox) if bbox else res


def save_webp(im: Image.Image, dst: Path, longest: int = 360):
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    im.thumbnail((longest, longest), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, 'WEBP', quality=88, method=6)
    print(f'{dst.name}: {im.size[0]}x{im.size[1]} ({dst.stat().st_size // 1024} KB)')


def main():
    if sys.argv[1] == '--vesika':
        src = Path(sys.argv[2])
        dst = Path(sys.argv[3])
        longest = int(sys.argv[4]) if len(sys.argv) > 4 else 200
        im = Image.open(src).convert('RGBA')
        w, h = im.size
        crop = im.crop((round(w * 0.08), 0, round(w * 0.92), round(h * 0.74)))
        save_webp(crop, dst, longest)
        return

    src = Path(sys.argv[1])
    dst = Path(sys.argv[2])
    longest = int(sys.argv[3]) if len(sys.argv) > 3 else 360
    tol = float(sys.argv[4]) if len(sys.argv) > 4 else 28.0
    im = Image.open(src)
    cut = remove_bg(im, tol=tol)
    save_webp(cut, dst, longest)


if __name__ == '__main__':
    main()
