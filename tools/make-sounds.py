#!/usr/bin/env python3
"""Oyunun bütün seslerini ve müziğini sıfırdan üretir; dışarıdan örnek (sample) kullanılmaz.

  pip install numpy scipy numba      (ayrıca libmp3lame'li ffmpeg gerekir)
  python3 tools/make-sounds.py              hepsini public/sounds/ içine yazar
  python3 tools/make-sounds.py yay kilic    yalnızca adı verilenler
  python3 tools/make-sounds.py --rapor      var olan mp3'leri ölçer

Yeni ses: @ses(...) ile bir fonksiyon ekle, public/sound.js içindeki SOUNDS listesine adını yaz.
"""
import subprocess
import sys
import zlib
from pathlib import Path

import numpy as np
from numba import njit
from scipy.ndimage import minimum_filter1d
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'public' / 'sounds'
rng = np.random.default_rng(1)  # her ses üretilmeden önce adına göre yeniden tohumlanır


# ---- Temel araçlar ----
def T(d):
    return np.arange(int(d * SR)) / SR


def noise(d):
    return rng.standard_normal(int(d * SR))


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def lp(x, f, o=2): return filt(x, 'lowpass', f, o)
def hp(x, f, o=2): return filt(x, 'highpass', f, o)
def bp(x, lo, hi, o=2): return filt(x, 'bandpass', (lo, hi), o)
def u(a, b): return rng.uniform(a, b)


def perc(d, tau, attack=0.001):
    t = T(d)
    return (1 - np.exp(-t / attack)) * np.exp(-t / tau)


def curve(d, *points):
    """(zaman, değer) noktalarından geçen eğri"""
    return np.interp(T(d), *zip(*points))


def swell(d, peak=0.5, sharp=1.5):
    """Yükselip alçalan zarf; peak tepe noktasının yeri (0-1)"""
    p = T(d) / d
    return np.where(p < peak, np.sin(np.pi / 2 * p / peak), np.cos(np.pi / 2 * (p - peak) / (1 - peak))) ** sharp


@njit(cache=True)
def _svf(x, fc, q, sr):
    low, band = np.empty_like(x), np.empty_like(x)
    a = b = 0.0
    for i in range(len(x)):
        g = np.tan(np.pi * min(fc[i], sr * 0.45) / sr)
        h = 1 / (1 + g / q + g * g)
        v = h * (a + g * (x[i] - b))
        l = b + g * v
        a, b = 2 * v - a, 2 * l - b
        low[i], band[i] = l, v / q
    return low, band


def sweep(x, fc, q=0.7, mode='low'):
    """Kesim frekansı zamanla değişen süzgeç"""
    return _svf(x, np.broadcast_to(np.asarray(fc, float), x.shape).copy(), q, SR)[mode == 'band']


def modal(d, freqs, taus, amps):
    """Vurulan bir cismin titreşim kipleri: tahta, taş, metal, cam"""
    t = T(d)
    out = np.zeros_like(t)
    for f, tau, a in zip(freqs, np.broadcast_to(taus, len(freqs)), np.broadcast_to(amps, len(freqs))):
        if f < SR * 0.45:
            out += a * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + u(0, 0.6))
    return out * (1 - np.exp(-t / 0.0004))


@njit(cache=True)
def _string(exc, period, damp, loss, n):
    size = int(period)
    frac = period - size
    line = np.zeros(size + 2)
    out = np.empty(n)
    w, last = 0, 0.0
    for i in range(n):
        r = (w - size) % (size + 2)
        r2 = (r - 1) % (size + 2)
        s = line[r] * (1 - frac) + line[r2] * frac
        last = s * (1 - damp) + last * damp
        v = (exc[i] if i < len(exc) else 0.0) + last * loss
        line[w] = v
        out[i] = v
        w = (w + 1) % (size + 2)
    return out


def string(f, d, tau=0.8, damp=0.35, bright=5000, pos=0.18):
    """Karplus-Strong tel: tau sönüm süresi, damp tizlerin sönümü, pos çekme noktası"""
    period = SR / f - damp / (1 - damp) if damp < 0.6 else SR / f
    e = lp(rng.standard_normal(int(period) + 1), bright, 1)
    comb = np.zeros(len(e) + int(period * pos) + 1)
    comb[:len(e)] += e
    comb[-len(e):] -= e
    out = _string(comb, period, damp, np.exp(-1 / (f * tau)), int(d * SR))
    return hp(out, max(25, f * 0.6), 1)


def thump(d, f0, f1, tau, glide=0.04):
    """Alçalan perdeli kalın vuruş"""
    t = T(d)
    f = f1 + (f0 - f1) * np.exp(-t / glide)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * (1 - np.exp(-t / 0.0015))


def whoosh(d, points, q=1.2, peak=0.45, flutter=0.0):
    x = sweep(noise(d), curve(d, *points), q, 'band') + 0.25 * sweep(noise(d), curve(d, *points) * 2.2, 0.8, 'band')
    if flutter:
        x *= 1 + 0.5 * np.sin(2 * np.pi * flutter * T(d) + u(0, 6))
    return x * swell(d, peak)


class Mix:
    """Stereo karıştırıcı. pan: -1 sol, 1 sağ; kulaklar arası küçük gecikme de eklenir."""

    def __init__(self, d):
        self.x = np.zeros((2, int(d * SR)))

    def add(self, sig, at=0.0, gain=1.0, pan=0.0):
        sig = np.asarray(sig, float)
        sig = np.stack([sig, sig]) if sig.ndim == 1 else sig.copy()
        r = min(int(.05 * SR), sig.shape[1] // 4)  # sönmeden kesilen katman tık sesi çıkarmasın
        sig[:, -r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
        a = (pan + 1) * np.pi / 4
        for ch, g in enumerate((np.cos(a), np.sin(a))):
            late = int(max(0, pan if ch == 0 else -pan) * 0.0005 * SR)
            i = int(at * SR) + late
            n = min(sig.shape[1], self.x.shape[1] - i)
            if n > 0:
                self.x[ch, i:i + n] += sig[ch, :n] * g * gain * 1.414
        return self


_irs = {}


def room(x, wet=0.25, rt=0.7, dark=4500, early=1.0):
    """Yapay yankı: erken yansımalar + bantlara göre farklı sürede sönen iki kanallı kuyruk"""
    x = np.stack([x, x]) if np.ndim(x) == 1 else x
    key = (rt, dark, early)
    if key not in _irs:
        r = np.random.default_rng(77)
        n = int(rt * 1.3 * SR)
        t = np.arange(n) / SR
        ir = np.zeros((2, n))
        for ch in range(2):
            w = r.standard_normal(n)
            for lo, hi, k in ((90, 400, 1.0), (400, 1800, 0.9), (1800, min(dark * 1.6, 15000), 0.55)):
                ir[ch] += bp(w, lo, hi, 1) * np.exp(-6.9 * t / (rt * k))
            ir[ch] *= 1 - np.exp(-t / 0.012)
            for _ in range(9):
                i = int(r.uniform(0.006, 0.05) * SR)
                ir[ch, i:i + 40] += early * r.uniform(-1, 1) * 9 * np.exp(-np.arange(40) / 8)
            ir[ch] = lp(ir[ch], dark, 1)
        _irs[key] = ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    ir = _irs[key]
    return x + wet * np.stack([fftconvolve(x[c], ir[c])[:x.shape[1]] for c in range(2)])


def rubble(d, count, tau, lo=300, hi=2600, size=0.018):
    """Dökülen taş parçaları"""
    m = Mix(d)
    for at in np.minimum(rng.exponential(tau, count), d - 0.06):
        f = np.exp(u(np.log(lo), np.log(hi)))
        ring = size * (600 / f) ** 0.4 * u(0.6, 1.4)
        g = modal(0.09, f * np.array([1, 1.58, 2.31, 3.4]), ring * np.array([1, .7, .5, .35]), [1, .7, .5, .3])
        g += 0.7 * bp(noise(0.09), f * 0.7, min(f * 4, 14000), 1) * perc(0.09, ring * 0.6)
        m.add(g, at, u(0.2, 1) * np.exp(-at / (tau * 3)), u(-0.8, 0.8))
    return m.x


def crackle(d, rate, lo=900, hi=7000):
    """Ateş çıtırtısı"""
    m = Mix(d)
    for at in rng.uniform(0, max(0.01, d - 0.03), int(rate * d)):
        n = 0.03
        m.add(bp(noise(n), lo, hi, 1) * perc(n, u(0.001, 0.005), 0.0002), at, u(0.15, 1) ** 2, u(-0.7, 0.7))
    return m.x


def fire(d):
    slow = lambda f: 1 + 0.9 * lp(noise(d), f, 1) / 0.03 * 0.2
    m = Mix(d)
    for pan in (-0.6, 0.6):
        m.add(lp(noise(d), 420) * slow(9) * 1.6 + bp(noise(d), 500, 2600, 1) * slow(14) * 0.35, 0, 1, pan)
    m.x += crackle(d, 38) * 1.1
    return m.x


def metal(d, f0, tau, count=26, spread=9):
    """Çelik: uyumsuz, birbirine yakın çiftler halinde kipler"""
    base = np.concatenate([f0 * np.array([1, 2.76, 5.4]), f0 * rng.uniform(1.3, spread, count)])
    f = np.concatenate([base, base * rng.uniform(1.002, 1.009, len(base))])
    taus = tau * (f0 / f) ** 0.55 * rng.uniform(0.5, 1.3, len(f))
    return modal(d, f, taus, (f0 / f) ** 0.5 * rng.uniform(0.3, 1, len(f)))


def voice(d, f0, formants, rough=0.3, breath=0.3):
    """Gırtlak titreşimi + ağız boşluğu; canavar sesleri ve koro için"""
    f0 = np.asarray(f0) * (1 + rough * 0.25 * lp(noise(d), 35, 1) / 0.04)
    ph = np.cumsum(f0) / SR
    src = 2 * (ph % 1) - 1 + rough * (2 * ((ph / 2) % 1) - 1)
    src = src * (1 + rough * np.sin(2 * np.pi * np.cumsum(f0 * 0.37) / SR)) + breath * noise(d)
    return sum(a * sweep(src, f, q, 'band') for f, q, a in formants)


def throat(d, f0, formants, loud=1.0, breath=0.04, rough=0.0):
    """Ağız sesi: f0 perde eğrisi, formants [(frekans eğrisi, genişlik, güç)], loud ses şiddeti eğrisi"""
    n = int(d * SR)
    f0 = np.broadcast_to(np.asarray(f0, float), n) * (1 + 0.012 * lp(noise(d), 18) * 30 / SR ** 0.25)
    if rough:
        f0 = f0 * (1 + rough * np.sin(2 * np.pi * 63 * T(d)))
    phase = 2 * np.pi * np.cumsum(f0) / SR
    out = np.zeros(n)
    for h in range(1, 40):
        f = h * f0
        amp = sum(g / (1 + ((f - np.broadcast_to(np.asarray(c, float), n)) / w) ** 2) for c, w, g in formants)
        out += np.where(f < 11000, amp, 0) * np.sin(h * phase) / h ** 0.75
    air = sum(g * bp(noise(d), max(80, np.mean(c) - w), np.mean(c) + w) for c, w, g in formants)
    return (out + breath * air * 4) * loud


def brass(f, d, bright=1.0, players=3, attack=0.05, release=0.12):
    """Boru: çalındıkça parlayan üst sesler, hafif farklı akortlu birkaç çalgıcı"""
    t = T(d)
    env = np.minimum(1, t / attack) * np.minimum(1, (d - t) / release) * (0.82 + 0.18 * np.exp(-t / 0.15))
    out = np.zeros((2, len(t)))
    for p in range(players):
        cents = u(-7, 7) - 45 * np.exp(-t / 0.025) + 5 * np.sin(2 * np.pi * u(4.6, 5.4) * t + u(0, 6)) * np.minimum(1, t / 0.4)
        ph = 2 * np.pi * np.cumsum(f * 2 ** (cents / 1200)) / SR + u(0, 6)
        s = np.zeros_like(t)
        for k in range(1, int(min(22, 11000 / f)) + 1):
            s += np.sin(k * ph) * np.exp(-k * f / (900 * bright) * (1.9 - 1.1 * env)) * (1 + 1.2 * np.exp(-((k * f - 650) / 350) ** 2))
        s += 0.05 * bp(noise(d), 600, 3500, 1)
        pan = (p - (players - 1) / 2) * 0.35
        out += Mix(d).add(s * env, 0, 1 / players, pan).x[:, :len(t)]
    return out


def bell(f, d, tau=0.6):
    """Çan / çelesta karışımı yumuşak tını"""
    return modal(d, f * np.array([1, 2.0, 3.01, 4.17, 5.43]), tau * np.array([1, .6, .35, .2, .12]), [1, .32, .2, .12, .07])


def drum(d=0.6, f=85, tau=0.16):
    """Deri gerili davul"""
    skin = modal(d, f * np.array([1.59, 2.14, 2.65, 3.6]), tau * np.array([.5, .35, .25, .15]), [.35, .25, .18, .1])
    return thump(d, f * 1.5, f, tau, 0.02) + skin + 0.35 * bp(noise(d), 200, 2500, 1) * perc(d, 0.012)


def midi(n):
    return 440 * 2 ** ((n - 69) / 12)


# ---- Ses tarifleri ----
# @ses(kaç çeşit, süre, yükseklik LUFS). Fonksiyon çeşit numarasını alır.
SOUNDS = {}


def ses(count=1, dur=1.0, lufs=-18, kbps=96):
    def wrap(fn):
        SOUNDS[fn.__name__.replace('_', '-')] = (fn, count, dur, lufs, kbps)
        return fn
    return wrap


UI = -25


@ses(1, 0.16, UI - 1)
def tik(v):
    x = modal(0.16, [640, 1490, 2380, 3900], [.024, .015, .009, .005], [1, .6, .35, .25])
    x += 0.5 * bp(noise(0.16), 1500, 8000, 1) * perc(0.16, 0.003, 0.0003) + 0.8 * thump(0.16, 260, 190, 0.018)
    return room(Mix(0.16).add(x).x, 0.12, 0.25)


def paper(d, points, peak):
    grain = 1 + 0.7 * lp(noise(d), 260, 1) / 0.08
    return whoosh(d, points, 0.7, peak) * grain


@ses(3, 0.24, UI)
def kart_sec(v):
    k = 1 + (v - 1) * 0.09
    m = Mix(0.24)
    m.add(paper(0.09, [(0, 2600 * k), (.09, 5600 * k)], 0.3), 0, 1.1, -0.15)
    m.add(bp(noise(0.05), 1200, 9000, 1) * perc(0.05, 0.006), 0.062, 0.8, 0.12)
    m.add(modal(0.1, [330 * k, 760 * k, 1300], [.02, .012, .008], [1, .5, .3]), 0.064, 0.55)
    return room(m.x, 0.12, 0.25)


@ses(2, 0.45, UI + 1)
def kart_at(v):
    k = 1 - v * 0.1
    m = Mix(0.45)
    m.add(paper(0.24, [(0, 4600 * k), (.24, 1100 * k)], 0.35), 0, 1.3, 0.1)
    m.add(paper(0.09, [(0, 1500), (.09, 700)], 0.2), 0.2, 1.4, -0.1)
    m.add(thump(0.2, 170 * k, 95 * k, 0.035), 0.215, 0.9)
    m.add(bp(noise(0.06), 500, 4000, 1) * perc(0.06, 0.01), 0.215, 0.6)
    return room(m.x, 0.15, 0.3)


@ses(2, 0.35, UI + 2)
def kart_koy(v):
    m = Mix(0.35)
    m.add(paper(0.07, [(0, 3000), (.07, 5000)], 0.6), 0, 0.7)
    m.add(bp(noise(0.12), 350, 6000, 1) * perc(0.12, 0.014), 0.055, 1.4)
    m.add(thump(0.25, 210 - v * 20, 115, 0.045), 0.055, 1.6)
    m.add(modal(0.2, [265, 480 + v * 30, 910, 1650], [.05, .035, .02, .01], [.7, .5, .35, .2]), 0.055, 0.7)
    return room(m.x, 0.16, 0.35)


@ses(1, 0.42, UI + 1)
def yetersiz(v):
    m = Mix(0.42)
    for at, f, g in ((0, 235, 1), (0.13, 176, 0.9)):
        m.add(modal(0.25, f * np.array([1, 2.1, 3.3, 5.2]), [.05, .03, .016, .008], [1, .45, .25, .15]), at, g)
        m.add(lp(noise(0.08), 1400) * perc(0.08, 0.012), at, 1.2 * g)
    return room(m.x, 0.14, 0.3, 2500)


@ses(1, 1.3, UI + 1)
def sira(v):
    m = Mix(1.3)
    for at, n, g, p in ((0, 74, .8, -.2), (.13, 81, 1, .2)):
        m.add(bell(midi(n), 1.1, .38), at, g * .7, p)
        m.add(string(midi(n - 12), 1.1, .5, .4, 3500), at, g * .5, p)
    return room(m.x, 0.35, 1.0)


@ses(1, 1.7, -21, 80)
def katildi(v):
    m = Mix(1.7)
    for at, d, n, g in ((0, .16, 62, .8), (.16, .16, 67, .85), (.32, .62, 71, 1), (.32, .62, 67, .6)):
        m.add(brass(midi(n), d + .1, .9, 2, .03), at, g)
    for at in (0, .16, .32):
        m.add(drum(.5, 92, .11), at, .9 if at else .7)
    return room(m.x, 0.4, 1.0)


@ses(1, 4.2, -17, 112)
def kazandin(v):
    m = Mix(4.2)
    for at, d, chord in ((0, .15, (62, 66)), (.17, .15, (62, 66)), (.34, .15, (62, 66)), (.51, .42, (62, 66, 69)),
                         (.95, .28, (64, 67, 71)), (1.25, .28, (66, 69, 73)), (1.56, 1.7, (62, 66, 69, 74))):
        for i, n in enumerate(chord):
            m.add(brass(midi(n), d + .07, 1.25, 3, .025, .3 if d > 1 else .09), at, .5, (i - 1) * .3)
    m.add(brass(midi(38), 1.8, .9, 2, .05, .4), 1.56, .6)
    for at, g in ((0, .7), (.51, 1), (.95, .6), (1.25, .7), (1.56, 1.3), (1.72, .5), (1.88, .6), (2.04, .7)):
        m.add(drum(.8, 73, .22), at, g * 1.1)
    m.add(hp(metal(1.8, 420, 1.1, 60, 26), 2200) + hp(noise(1.8), 5000) * perc(1.8, .35) * .5, 1.56, .28)
    for i, n in enumerate((74, 78, 81, 86, 90, 93, 98)):
        m.add(bell(midi(n), 1.5, .55), 1.62 + i * .075, .28, -.6 + i * .2)
    return room(m.x, 0.45, 1.5)


@ses(1, 3.8, -19, 80)
def kaybettin(v):
    m = Mix(3.8)
    for at, d, chord in ((0, .55, (57, 53, 50)), (.6, .55, (55, 52, 48)), (1.2, .55, (53, 50, 46)), (1.8, 1.5, (50, 45, 41, 38))):
        for i, n in enumerate(chord):
            m.add(brass(midi(n), d + .15, .55, 3, .09, .35), at, .6, (i - 1) * .3)
            for _ in range(2):  # yaylılar
                s = voice(d + .3, np.full(int((d + .3) * SR), midi(n + 12) * u(.996, 1.004)), [(700, .6, 1), (1900, 1, .3)], .03, .04)
                m.add(s * swell(d + .3, .3, 1), at, .16, u(-.7, .7))
    for at, g in ((0, .8), (1.2, .7), (1.8, 1.2)):
        m.add(drum(1, 58, .3), at, g)
    return room(m.x, 0.5, 1.6, 3000)


@ses(3, 0.6, -20)
def yay(v):
    k = 1 + (v - 1) * .07
    m = Mix(0.6)
    m.add(string(118 * k, .4, .07, .45, 4500, .3), 0, .8, -.1)
    m.add(string(177 * k, .3, .04, .5, 5000, .4), .002, .5, .05)
    m.add(bp(noise(.05), 900, 6500, 1) * perc(.05, .005, .0003), 0, 1.5)
    m.add(modal(.2, np.array([215, 410, 690, 1240]) * k, [.05, .035, .02, .01], [1, .7, .5, .25]), 0, .6)
    m.add(whoosh(.42, [(0, 3400 * k), (.12, 2500 * k), (.42, 1100)], 1.8, .22, 41), .02, 1.0, .25)
    return room(m.x, 0.14, 0.45)


@ses(3, 0.5, -19)
def ok_isabet(v):
    k = 1 + (v - 1) * .1
    m = Mix(0.5)
    m.add(thump(.3, 210 * k, 92 * k, .05), 0, 1.4)
    m.add(modal(.3, np.array([236, 415, 702, 1130, 1870]) * k, [.055, .04, .025, .014, .007], [1, .8, .6, .4, .3]), 0, .8)
    m.add(bp(noise(.06), 700, 7000, 1) * perc(.06, .006, .0003), 0, 1.6)
    m.add(string(150 * k, .4, .08, .3, 2500, .5) * (1 + .6 * np.sin(2 * np.pi * 27 * T(.4))), .008, .3, .15)
    return room(m.x, 0.2, 0.5)


@ses(2, 0.62, -20)
def mizrak(v):
    k = 1 - v * .1
    m = Mix(0.62)
    m.add(whoosh(.55, [(0, 500 * k), (.16, 1500 * k), (.55, 480)], 1.6, .3, 17), 0, 1.6)
    m.add(whoosh(.4, [(0, 240), (.15, 420), (.4, 200)], 1.2, .35), 0, 1.4, -.2)
    m.add(bp(noise(.05), 300, 2500, 1) * perc(.05, .009), 0, .8)
    return room(m.x, 0.14, 0.45)


@ses(3, 0.95, -19)
def kilic(v):
    f = (980, 1180, 860)[v]
    m = Mix(0.95)
    m.add(metal(.9, f, .30), 0, .5, -.25)
    m.add(metal(.9, f * 1.37, .22), .004, .4, .25)
    m.add(bp(noise(.05), 1800, 11000, 1) * perc(.05, .004, .0002), 0, 2.2)
    m.add(modal(.15, [310, 560, 890], [.03, .02, .012], [1, .7, .5]), 0, .9)
    if v:  # kılıçlar birbirinin üstünden kayar
        scrape = sweep(noise(.2), curve(.2, (0, 3200), (.2, 7400)), 5, 'band') * swell(.2, .3) * (1 + .6 * np.sin(2 * np.pi * 170 * T(.2)))
        m.add(scrape, .03, .8, .1)
    return room(lp(m.x, 11000, 1), 0.22, 0.7)


def footstep(k=1.0, weight=1.0):
    d = .16
    crunch = bp(noise(d), 260 * k, 2600 * k, 1) * perc(d, .02, .004) * (1 + lp(noise(d), 300, 1) / .08 * .8)
    toe = np.zeros(int(d * SR))
    late = int(.045 * SR)
    toe[late:] = (bp(noise(d), 500, 4200, 1) * perc(d, .012, .003))[:-late] * .5
    return crunch + toe + weight * thump(d, 130 * k, 72 * k, .03)


@ses(1, 1.15, -23)
def yuruyus(v):
    m = Mix(1.15)
    for man in range(4):
        k = u(.85, 1.2)
        for i in range(4):
            at = .02 + man * .045 + i * .245 + u(-.012, .012)
            m.add(hp(footstep(k), 110, 1), at, u(.7, 1), -.5 + man * .33)
            m.add(metal(.12, u(2300, 3600), .035, 6, 3), at + .015, .07, -.5 + man * .33)
    return room(m.x, 0.14, 0.4)


@ses(1, 1.6, -19, 80)
def boru(v):
    d = 1.15
    t = T(d)
    f = curve(d, (0, 150), (.05, 174), (.3, 175), (.38, 233), (1.15, 231))
    env = np.minimum(1, t / .06) * np.minimum(1, (d - t) / .22)
    m = Mix(1.6)
    for p in (-.4, 0, .4):
        ph = 2 * np.pi * np.cumsum(f * u(.996, 1.004) * (1 + .006 * lp(noise(d), 20, 1) / .03)) / SR
        s = sum(np.sin(k * ph) * np.exp(-k * f / 1500 * (2.2 - 1.2 * env)) * (1 + 1.5 * np.exp(-((k * f - 700) / 300) ** 2)) for k in range(1, 26))
        m.add((s + .12 * bp(noise(d), 400, 3000, 1)) * env, 0, .4, p)
    return room(np.tanh(m.x * .5), 0.5, 1.2)


@ses(1, 1.15, -20)
def nal(v):
    m = Mix(1.15)
    for horse in range(3):
        k = (1, 1.13, .9)[horse]
        for stride in range(3):
            for beat, g in ((0, .75), (.085, .85), (.175, 1)):
                at = .01 + horse * .06 + stride * .35 + beat + u(-.008, .008)
                x = modal(.12, np.array([395, 760, 1240, 2100]) * k * u(.95, 1.05), [.022, .015, .009, .005], [1, .7, .45, .25])
                x += thump(.12, 150 * k, 80 * k, .03) * 1.2 + bp(noise(.12), 300, 3500, 1) * perc(.12, .014, .002) * .9
                m.add(x, at, g * u(.75, 1), -.5 + horse * .5)
    m.x += .10 * rubble(1.15, 26, .5, 900, 4000, .008)
    return room(m.x, 0.14, 0.4)


def creak(d, rate, k=1.0):
    """Gıcırdayan tahta: tutunup bırakan sürtünme darbeleri tahtanın kiplerini çaldırır"""
    f = np.asarray(rate) * (1 + .5 * lp(noise(d), 12, 1) / .02 * .3)
    ph = np.cumsum(np.maximum(8, f)) / SR
    hits = np.diff(np.floor(ph), prepend=0) * rng.uniform(.4, 1, int(d * SR))
    body = modal(.1, np.array([330, 610, 980, 1540, 2300]) * k, [.018, .014, .01, .007, .004], [.8, 1, .8, .5, .3])
    return fftconvolve(hits, body)[:int(d * SR)] + .15 * bp(noise(d), 500, 2500, 1)


@ses(1, 0.75, -23)
def gicirti(v):
    m = Mix(0.75)
    m.add(creak(.65, curve(.65, (0, 34), (.3, 62), (.65, 40))) * swell(.65, .4, .8), 0, .5, -.2)
    m.add(creak(.5, curve(.5, (0, 70), (.5, 48)), 1.4) * swell(.5, .6, .8), .1, .25, .3)
    wheel = lp(noise(.7), 240) * (1 + .7 * np.sin(2 * np.pi * 11 * T(.7)))
    m.add(wheel * swell(.7, .4, .7), 0, 3.4)
    return room(m.x, 0.15, 0.4)


@ses(1, 1.0, -18)
def mancinik(v):
    m = Mix(1.0)
    m.add(bp(noise(.06), 800, 6000, 1) * perc(.06, .006, .0003), 0, 1.3)       # ip boşalır
    m.add(string(74, .5, .10, .5, 2500, .4), 0, .7)
    m.add(creak(.11, np.full(int(.11 * SR), 120.0), .8), 0, .5, -.2)
    at = .105                                                               # kol dayanağa çarpar
    m.add(thump(.5, 140, 62, .09), at, 2.0)
    m.add(modal(.5, [118, 205, 322, 505, 840, 1330], [.12, .09, .06, .04, .022, .012], [1, .9, .8, .6, .4, .3]), at, .9)
    m.add(bp(noise(.08), 300, 5000, 1) * perc(.08, .012, .0005), at, 1.6)
    m.add(modal(.3, [260, 470, 760], [.05, .03, .02], [1, .7, .4]), at + .09, .35, .3)
    m.add(whoosh(.75, [(0, 900), (.2, 700), (.75, 260)], 1.4, .25, 9), at, 2.0, .3)
    return room(m.x, 0.2, 0.6)


def smash(d, size, wood=0.0, k=1.0):
    """Taşa inen ağır darbe: çatlama + kalın gövde + dökülen parçalar"""
    m = Mix(d)
    for i in range(4):
        m.add(bp(noise(.09), 350, 7500, 1) * perc(.09, u(.006, .02), .0004), i * u(.006, .018), 1.7 / (1 + i * .5), u(-.4, .4))
    m.add(thump(d, 125 * k / size ** .3, 40 * k / size ** .3, .13 * size, .035), 0, 1.5)
    m.add(lp(noise(d), 260 * k) * perc(d, .10 * size, .002), 0, 2.2)
    m.add(bp(noise(d), 220 * k, 950 * k, 1) * perc(d, .075 * size, .001), 0, 3.2)  # telefon hoparlöründe duyulan gövde
    m.add(modal(.4, np.array([172, 261, 388, 545, 790, 1130, 1660]) * k, .035 * size, [1, 1, 1, .9, .7, .5, .35]), 0, 1.3)
    if wood:
        m.add(modal(.4, np.array([148, 243, 410, 655, 1020]) * k, [.09, .07, .05, .03, .015], [1, 1, .8, .5, .3]), 0, wood)
    m.x += rubble(d, int(34 * size), .17 * size) * .9
    return m.x


@ses(2, 1.35, -16)
def kaya(v):
    return room(np.tanh(smash(1.35, 1.0, k=1 + v * .12) * .5), 0.25, 0.8, 3500)


@ses(2, 0.9, -18)
def hasar_sur(v):
    x = smash(.9, .55, wood=1.2, k=1.35 + v * .2)
    return room(np.tanh(x * .45), 0.2, 0.55, 5000)


@ses(2, 1.8, -16, 80)
def hasar_kale(v):
    x = smash(1.8, 1.7, k=.92 + v * .1)
    x += Mix(1.8).add(lp(noise(1.6), 130) * swell(1.6, .15), .05, 4).x
    return room(np.tanh(x * .4), 0.35, 1.2, 2800)


@ses(1, 0.5, -24)
def fitil(v):
    m = Mix(0.5)
    hiss = bp(noise(.5), 2800, 9500, 1) * (1 + .9 * lp(noise(.5), 45, 1) / .035 * .4)
    m.add(hiss * curve(.5, (0, 0), (.03, 1), (.45, 1.2), (.5, .8)), 0, .8)
    m.x += crackle(.5, 90, 2000, 9000) * 1.6
    m.add(lp(noise(.5), 500) * swell(.5, .6), 0, .5)
    return room(m.x, 0.1, 0.3)


@ses(1, 2.5, -14, 80)
def patlama(v):
    d = 2.5
    m = Mix(d)
    for pan in (-.5, .5):
        m.add(sweep(noise(d), 110 + 7500 * np.exp(-T(d) / .09) + 500 * np.exp(-T(d) / .5), .7) * perc(d, .34, .0008), 0, 2.4, pan)
        m.add(lp(noise(d), 150) * (1 + lp(noise(d), 7, 1) / .012 * .25) * swell(d, .12, 1.3), 0, 4, pan)
    m.add(thump(d, 110, 38, .34, .06), 0, 2.2)
    m.add(bp(noise(d), 180, 900, 1) * perc(d, .22, .001), 0, 3)
    m.add(hp(noise(.08), 1200) * perc(.08, .008, .0002), 0, 2)
    late = Mix(d)
    late.x[:, int(.12 * SR):] = rubble(d, 70, .5, 250, 3000)[:, :-int(.12 * SR)]
    return room(np.tanh((m.x + late.x * .7) * .42), 0.35, 1.5, 3000)


@ses(1, 0.75, -20)
def mesale(v):
    d = .7
    m = Mix(0.75)
    flut = 1 + .7 * np.sin(2 * np.pi * np.cumsum(curve(d, (0, 26), (d, 15))) / SR)
    m.add(sweep(noise(d), curve(d, (0, 500), (.2, 1500), (d, 500)), .9) * flut * swell(d, .3), 0, 1.4, -.15)
    m.add(lp(noise(d), 260) * flut * swell(d, .35), 0, 2.4, .2)
    m.x[:, :int(d * SR)] += crackle(d, 45) * swell(d, .35, .8) * .9
    return room(m.x, 0.14, 0.4)


@ses(1, 1.8, -20, 80)
def alev(v):
    d = 1.8
    m = Mix(d)
    m.x += fire(d) * curve(d, (0, 0), (.12, 1), (1.1, .85), (d, 0))
    m.add(sweep(noise(.5), curve(.5, (0, 300), (.15, 1400), (.5, 350)), .8) * swell(.5, .3), 0, 1.4)
    return room(m.x, 0.15, 0.5)


@ses(1, 1.2, -22)
def para(v):
    m = Mix(1.2)
    for i, at in enumerate(np.sort(rng.uniform(.0, .85, 17))):
        f = u(2300, 4300)
        at = 0 if i == 0 else at
        coin = modal(.3, f * np.array([1, 1.51, 2.37, 3.1]), u(.05, .11) * np.array([1, .7, .4, .25]), [1, .8, .45, .25])
        coin += .8 * hp(noise(.3), 3500, 1) * perc(.3, .002, .0002)
        m.add(coin, at, u(.3, 1), u(-.6, .6))
    for i in range(4):
        m.add(bp(noise(.15), 180, 1600, 1) * perc(.15, .025, .006), i * .24, 1.0, u(-.2, .2))
    return room(m.x, 0.16, 0.45)


@ses(1, 0.75, -18)
def dev_adim(v):
    m = Mix(0.75)
    m.add(thump(.7, 105, 44, .12, .04), 0, 1.8)
    m.add(bp(noise(.5), 110, 700, 1) * perc(.5, .06, .003), 0, 4)
    m.add(modal(.3, [168, 255, 390, 610], .04, [1, .8, .6, .4]), 0, .9)
    m.add(bp(noise(.3), 400, 3000, 1) * perc(.3, .03, .006), .01, .8)
    m.x += rubble(.75, 16, .12, 500, 3000, .01) * .6
    return room(np.tanh(m.x * .8), 0.2, 0.6, 2500)


@ses(1, 1.7, -14.5, 80)
def dev_vurus(v):
    x = smash(1.7, 1.45, wood=1.6, k=.85)
    return room(np.tanh(x * .5), 0.3, 1.0, 3200)


@ses(1, 1.0, -20, 80)
def dev_ses(v):
    d = .95
    f = curve(d, (0, 62), (.2, 88), (.6, 74), (d, 50))
    x = voice(d, f, [(curve(d, (0, 320), (.25, 560), (d, 340)), 4, 1), (curve(d, (0, 800), (.25, 1100), (d, 780)), 5, .7), (2400, 5, .25), (170, 1.5, .8)], .8, .25)
    return room(np.tanh(Mix(1.0).add(x * swell(d, .3, .8)).x * .9), 0.3, 0.9, 3000)


@ses(1, 1.5, -17, 80)
def kukreme(v):
    d = 1.4
    m = Mix(1.5)
    for pan, k in ((-.35, 1), (.35, 1.26)):
        f = curve(d, (0, 95), (.18, 150), (.6, 128), (d, 62)) * k
        x = voice(d, f, [(curve(d, (0, 420), (.25, 900), (d, 430)), 3, 1), (curve(d, (0, 1100), (.3, 1750), (d, 950)), 4, .8),
                         (curve(d, (0, 2400), (.3, 3300), (d, 2300)), 4, .4), (160, 1.2, .9)], 1.0, .55)
        m.add(x * swell(d, .25, .7), 0, .8, pan)
    m.add(lp(noise(d), 200) * swell(d, .3), 0, 2)
    return room(np.tanh(m.x * .9), 0.4, 1.3, 4500)


@ses(1, 1.9, -17)
def ates(v):
    d = 1.8
    env = curve(d, (0, 0), (.07, 1), (.9, .9), (1.2, .5), (d, 0))
    m = Mix(1.9)
    for pan in (-.5, .5):
        cut = curve(d, (0, 500), (.12, 3200), (.8, 2300), (d, 400)) * (1 + .25 * lp(noise(d), 18, 1) / .028)
        m.add(sweep(noise(d), cut, .9) * env, 0, 1.2, pan)
        m.add(lp(noise(d), 230) * (1 + .3 * lp(noise(d), 22, 1) / .03) * env, 0, 4, pan)
    m.x[:, :int(d * SR)] += crackle(d, 55) * env * 1.0
    return room(np.tanh(m.x * .6), 0.25, 0.9, 5000)


@ses(1, 0.42, -22)
def kanat(v):
    m = Mix(0.42)
    m.add(whoosh(.36, [(0, 160), (.12, 520), (.36, 170)], .8, .35), 0, 2)
    m.add(paper(.25, [(0, 900), (.1, 1900), (.25, 700)], .4), .03, .6, .2)
    m.add(thump(.3, 95, 55, .05), .09, .8)
    return room(m.x, 0.15, 0.5)


@ses(3, 0.42, -21)
def cekic(v):
    k = (1, 1.12, .92)[v]
    m = Mix(0.42)
    m.add(modal(.4, np.array([1730, 2890, 4420, 6310, 8100]) * k, [.075, .055, .035, .02, .012], [.6, .5, .4, .25, .15]), 0, .55, .1)
    m.add(modal(.3, np.array([255, 430, 705, 1180]) * k, [.045, .035, .022, .012], [1, .8, .6, .4]), 0, 1.1)
    m.add(bp(noise(.05), 900, 9000, 1) * perc(.05, .004, .0002), 0, 1.5)
    m.add(thump(.2, 180 * k, 100, .03), 0, 1)
    return room(m.x, 0.2, 0.5)


@ses(3, 0.32, -21)
def tugla(v):
    k = (1, 1.17, .88)[v]
    m = Mix(0.32)
    for at, g in ((0, 1), (.028 + v * .008, .45)):
        m.add(modal(.15, np.array([510, 860, 1370, 2150, 3300]) * k, [.02, .018, .013, .009, .005], [1, .9, .7, .5, .3]), at, g)
        m.add(bp(noise(.08), 600, 6000, 1) * perc(.08, .007, .0004), at, 1.2 * g)
    m.add(thump(.2, 170, 90, .035), 0, 1.3)
    m.add(bp(noise(.12), 900, 3500, 1) * swell(.12, .3), .03, .25)
    return room(m.x, 0.16, 0.45)


@ses(1, 0.95, -18)
def tas_koy(v):
    m = Mix(0.95)
    m.add(thump(.6, 120, 55, .09), 0, 1.3)
    m.add(bp(noise(.4), 140, 900, 1) * perc(.4, .05, .001), 0, 2.4)
    m.add(modal(.4, [190, 305, 470, 730, 1180, 1900], .03, [1, .9, .8, .6, .4, .25]), 0, 1)
    m.add(bp(noise(.06), 500, 6000, 1) * perc(.06, .008, .0004), 0, 1.4)
    scrape = bp(noise(.3), 400, 2600, 1) * (1 + lp(noise(.3), 90, 1) / .05 * .6) * swell(.3, .25)
    m.add(scrape, .06, .6, .15)
    m.x += rubble(.95, 14, .2, 500, 2600, .012) * .4
    return room(m.x, 0.25, 0.7, 4000)


@ses(1, 1.5, -20, 80)
def gorev(v):
    m = Mix(1.5)
    m.add(drum(.7, 84, .17), 0, 1.4)
    m.add(drum(.5, 96, .11), .15, .7, .15)
    for at, n, g in ((0, 62, .9), (.02, 69, .8), (.15, 74, 1), (.17, 78, .8)):
        for det in (.999, 1.0012):
            m.add(string(midi(n) * det, 1.2, .55, .3, 5500), at, g * .55, u(-.4, .4))
    m.add(brass(midi(62), .3, .8, 2, .03, .15), 0, .3)
    m.add(brass(midi(69), .6, .9, 2, .03, .35), .15, .4)
    return room(m.x, 0.32, 1.0)


GLASS = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]


@ses(1, 0.9, -22)
def buyu_bas(v):
    m = Mix(0.9)
    m.add(sweep(noise(.4), curve(.4, (0, 700), (.08, 2600), (.4, 500)), .8) * swell(.4, .15), 0, 1.1)
    m.add(thump(.3, 170, 85, .06), 0, .9)
    for i in range(7):
        m.add(bell(midi(GLASS[i + 2]) * u(.998, 1.002), .7, .22), .03 + i * .042, .22, u(-.7, .7))
    return room(m.x, 0.4, 0.9, 6000)


@ses(1, 2.1, -21, 112)
def buyu_isilti(v):
    m = Mix(2.1)
    for i in range(30):
        at = i * .045 + u(0, .03)
        n = GLASS[int(np.clip(10 - i * .3 + u(-3, 3), 0, 10))]
        m.add(bell(midi(n) * u(.998, 1.002), .8, u(.14, .34)), at, u(.2, .6), u(-.9, .9))
    for n in (62, 66, 69, 73):  # yumuşak zemin
        x = sum(np.sin(2 * np.pi * midi(n) * det * T(1.8) + u(0, 6)) for det in (.997, 1, 1.004))
        m.add(x * swell(1.8, .3), 0, .11, u(-.5, .5))
    m.add(bp(noise(1.6), 5000, 12000, 1) * swell(1.6, .3), 0, .16)
    return room(m.x, 0.45, 1.4, 7000)


@ses(1, 0.75, -20)
def buyu_firlat(v):
    d = .65
    m = Mix(0.75)
    for pan, det in ((-.5, .99), (0, 1), (.5, 1.012)):
        f = curve(d, (0, 240), (.12, 520), (d, 330)) * det * (1 + .03 * np.sin(2 * np.pi * 13 * T(d)))
        ph = 2 * np.pi * np.cumsum(f) / SR
        m.add(np.sin(ph + 1.6 * np.sin(ph * 1.5)) * swell(d, .2), 0, .35, pan)
    m.add(whoosh(d, [(0, 700), (.15, 2400), (d, 700)], 1.3, .25), 0, 1.5)
    m.add(thump(.3, 200, 80, .06), 0, .9)
    return room(m.x, 0.35, 0.8)


@ses(1, 1.8, -18, 80)
def buyu_lanet(v):
    d = 1.6
    m = Mix(1.8)
    m.add(thump(1.2, 150, 48, .26, .08), 0, 1.2)
    m.add(sweep(noise(d), 200 + 3800 * np.exp(-T(d) / .16), 1.2) * perc(d, .3, .002), 0, 1.6)
    for i, n in enumerate((50, 53, 56, 59, 65)):  # eksik beşliler: tekinsiz tını
        f = midi(n) * (1 - .09 * T(d) / d)
        x = voice(d, f, [(curve(d, (0, 1500), (d, 380)), 2.5, 1), (420, 2, .6)], .12, .1)
        m.add(x * perc(d, .5, .02), 0, .8, -.8 + i * .4)
    m.x[:, int(.05 * SR):] += rubble(1.8, 26, .4, 1200, 5000, .02)[:, :-int(.05 * SR)] * .3
    return room(np.tanh(m.x * .6), 0.45, 1.4, 3800)


@ses(1, 2.6, -19)
def anka(v):
    m = Mix(2.6)
    for at, k, g, p in ((0, 1, 1, -.25), (.5, 1.12, .7, .3)):  # iki ötüş
        d = .5
        f = curve(d, (0, 1050), (.07, 1900), (.2, 1720), (d, 900)) * k * (1 + .018 * np.sin(2 * np.pi * 21 * T(d)))
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = np.sin(ph) + .45 * np.sin(2 * ph) + .22 * np.sin(3 * ph) + .1 * np.sin(4 * ph) + .22 * sweep(noise(d), f * 1.5, 3, 'band')
        m.add(x * swell(d, .2, 1), at, .5 * g, p)
    for i, n in enumerate((62, 66, 69, 74, 78, 81, 86, 90)):
        m.add(string(midi(n), 1.6, .7, .28, 6000), .3 + i * .1, .55, -.6 + i * .17)
        m.add(bell(midi(n + 12), 1.2, .4), .3 + i * .1, .16, .6 - i * .17)
    glow = fire(2.0) * swell(2.0, .35)
    m.x[:, :glow.shape[1]] += glow * .5
    return room(m.x, 0.45, 1.4, 6500)


@ses(2, 2.2, -16)
def simsek(v):
    d = 2.1
    m = Mix(2.2)
    for i in range(9):
        at = 0 if i == 0 else u(.004, .11)
        m.add(bp(noise(.12), 500, 12000, 1) * perc(.12, u(.004, .022), .0002), at, u(.8, 2.0) * (1.5 if i == 0 else 1), u(-.7, .7))
    for pan in (-.6, .6):
        roll = np.maximum(.15, 1 + lp(noise(d), 6 + v * 2, 1) / .012 * .45)
        m.add(sweep(noise(d), 130 + 2600 * np.exp(-T(d) / .14), .7) * roll * perc(d, .5, .004), 0, 3, pan)
        m.add(lp(noise(d), 95) * roll * perc(d, .7, .02), .02, 5, pan)
    m.add(thump(1, 90, 36, .22), .01, 2)
    return room(np.tanh(m.x * .45), 0.4, 1.7, 3500)


# ---- Hamamcan'a özel ----
@ses(1, 1.75, -16)
def lululu(v):
    """Lülülülü: tiz sesle ü tutulur, dil saniyede ~10 kez l'ye değer"""
    d = 1.7
    t = T(d)
    rate = curve(d, (0, 8.5), (0.5, 10.5), (d, 11.5))
    tongue = (0.5 - 0.5 * np.cos(2 * np.pi * np.cumsum(rate) / SR)) ** 0.7  # 0: l, 1: ü
    f0 = curve(d, (0, 330), (0.18, 430), (0.9, 470), (1.35, 455), (d, 340)) * (1 + 0.025 * tongue)
    loud = (0.28 + 0.72 * tongue) * curve(d, (0, 0), (0.05, 0.9), (0.6, 1), (1.4, 0.9), (d, 0))
    x = throat(d, f0, [(340 + 90 * (1 - tongue), 110, 1.0), (1150 + 650 * tongue, 150, 0.75), (2350, 220, 0.4), (3500, 350, 0.18)], loud, 0.03)
    return room(x, 0.16, 0.5)


@ses(1, 1.25, -17)
def ciglik(v):
    d = 1.15
    f0 = curve(d, (0, 380), (0.12, 690), (0.55, 760), (0.85, 700), (d, 420))
    loud = curve(d, (0, 0), (0.04, 1), (0.8, 0.95), (d, 0))
    x = throat(d, f0, [(930, 190, 1.0), (1500, 220, 0.8), (2900, 350, 0.5), (3900, 500, 0.25)], loud, 0.07, 0.035)
    return room(np.tanh(1.6 * x / np.abs(x).max()), 0.22, 0.7)


@ses(3, 0.4, -16)
def terlik(v):
    """Terlik şaplağı: lastik tabanın kısa patlaması, ardından tok gövde"""
    d = 0.36
    k = (1, 0.88, 1.12)[v]
    snap = bp(noise(d), 1100 * k, 6500) * perc(d, 0.011, 0.0004) * 2.2
    slap = bp(noise(d), 320 * k, 1500 * k) * perc(d, 0.032, 0.0008) * 1.7
    return room(snap + slap + 0.9 * thump(d, 260 * k, 120 * k, 0.045), 0.14, 0.3)


@ses(1, 1.1, -24)
def tipir(v):
    """Altı bacağın tıpırtısı"""
    d = 1.05
    x = np.zeros(int(d * SR))
    at = 0.02
    while at < d - 0.06:
        n = int(0.03 * SR)
        i = int(at * SR)
        tick = bp(rng.standard_normal(n), u(2200, 3400), u(5200, 8200)) * np.exp(-np.arange(n) / SR / u(0.002, 0.005))
        x[i:i + n] += tick * u(0.45, 1)
        at += u(0.016, 0.036)
    return room(x * curve(d, (0, 0.4), (0.15, 1), (0.8, 0.9), (d, 0.2)), 0.1, 0.25)


@ses(1, 1.4, -20)
def motor(v):
    """Kurye motoru: iki zamanlı, gaz verip geçer"""
    d = 1.35
    f = curve(d, (0, 62), (0.25, 118), (0.7, 132), (0.78, 96), (1.05, 125), (d, 88))
    phase = np.cumsum(f) / SR
    pulse = np.exp(-(phase % 1) * 7) - 0.14
    x = 0.8 * bp(pulse, 90, 3200) + 0.5 * bp(np.sign(np.sin(2 * np.pi * phase * 2)) * pulse, 500, 4200) + 0.12 * bp(noise(d), 700, 4000) * np.exp(-(phase % 1) * 4)
    return room(np.tanh(2.2 * x) * curve(d, (0, 0.3), (0.3, 1), (0.9, 1), (d, 0)), 0.12, 0.35)


@ses(1, 1.9, -19)
def vizilti(v):
    """Uçan böcek: pır pır kanat, kulağın dibinden geçer"""
    d = 1.8
    f = curve(d, (0, 95), (0.5, 128), (1.0, 142), (1.3, 118), (d, 84)) * (1 + 0.03 * np.sin(2 * np.pi * 7 * T(d)))
    phase = np.cumsum(f) / SR
    wing = 2 * np.abs(2 * (phase % 1) - 1) - 1
    x = bp(np.tanh(3 * wing), 180, 5200) + 0.5 * bp(noise(d), 1500, 6000) * np.maximum(0, wing) ** 2
    return room(x * swell(d, 0.55, 1.2), 0.1, 0.3)


@ses(1, 0.55, -20)
def flas(v):
    """Fotoğraf makinesi: deklanşör, sonra flaşın dolma ıslığı"""
    d = 0.5
    x = np.zeros(int(d * SR))
    for at, g in ((0.0, 1), (0.055, 0.75)):
        n = int(0.05 * SR)
        i = int(at * SR)
        x[i:i + n] += g * bp(rng.standard_normal(n), 1800, 7500) * np.exp(-np.arange(n) / SR / 0.006)
    whine = np.sin(2 * np.pi * np.cumsum(curve(d, (0, 5200), (d, 8200))) / SR) * 0.05 * swell(d, 0.6)
    return room(x + whine, 0.12, 0.3)


@ses(1, 1.15, -16)
def roket(v):
    """Omuzdan atış: patlama, sonra uzaklaşan alev"""
    d = 1.1
    jet = sweep(noise(d), curve(d, (0, 5200), (0.25, 3000), (d, 700)), 0.8) * curve(d, (0, 0), (0.012, 1), (0.2, 0.75), (d, 0))
    return room(jet + 1.4 * thump(d, 150, 45, 0.12) + 0.25 * bp(noise(d), 60, 260) * curve(d, (0, 1), (d, 0)), 0.2, 0.7)


@ses(1, 0.95, -21)
def sprey(v):
    """Böcek ilacı: iki kısa fıs"""
    d = 0.9
    env = curve(d, (0, 0), (0.02, 1), (0.22, 0.9), (0.27, 0), (0.42, 0), (0.44, 1), (0.78, 0.8), (d, 0))
    return room(hp(noise(d), 2600) * env + 0.3 * bp(noise(d), 900, 2600) * env, 0.08, 0.25)


@ses(1, 2.3, -22, 80)
def karanlik(v):
    d = 2.1
    m = Mix(2.3)
    for i, n in enumerate((38, 50, 53, 56, 62)):
        for det in (.995, 1.005):
            f = midi(n) * det * (1 + .006 * np.sin(2 * np.pi * u(4.5, 5.5) * T(d) + u(0, 6)))
            x = voice(d, f, [(curve(d, (0, 380), (d, 620)), 5, 1), (curve(d, (0, 750), (d, 1050)), 7, .6), (2600, 6, .1)], .05, .12)
            m.add(x * swell(d, .6, 1.1), 0, .4, -.8 + i * .4 + u(-.1, .1))
    m.add(bp(noise(d), 300, 1500, 1) * swell(d, .7, 1.6), 0, .5)
    return room(m.x, 0.6, 1.8, 3500)


# ---- Müzik: "Surların dibinde", re dorian, 6/8, 32 ölçü ----
BEAT = 0.3125            # sekizlik
BARS = 32
LOOP = BARS * 6 * BEAT   # tam 60 sn
PAD = 0.25               # dosyanın iki ucuna döngünün devamı eklenir; mp3 dolgusu döngüyü bozmaz

CHORDS = 'Dm Dm C Dm F C Am Dm  Dm Dm C Dm F G Am Dm  F C G Am F C G Am  Dm C Dm Am F C Am Dm'.split()
TONES = {'Dm': (38, 45, 50, 53, 57), 'C': (36, 43, 48, 52, 55), 'F': (41, 48, 53, 57, 60), 'Am': (33, 40, 45, 48, 52), 'G': (43, 50, 55, 59, 62)}
# nota:süre (sekizlik), her satır 8 ölçü
LUTE = '''A4:2 D5:1 E5:2 F5:1 | E5:2 D5:1 A4:3 | G4:2 C5:1 D5:2 E5:1 | D5:3 A4:3 | F5:2 E5:1 D5:2 C5:1 | E5:2 D5:1 C5:2 G4:1 | A4:2 C5:1 E5:2 C5:1 | D5:6
-:6 | -:3 A4:1 D5:1 F5:1 | -:6 | -:3 D5:1 C5:1 A4:1 | -:6 | -:3 B4:1 D5:1 G4:1 | -:6 | -:2 A4:1 D5:1 E5:1 F5:1
-:6 | -:3 G4:1 C5:1 E5:1 | -:6 | -:3 A4:1 C5:1 E5:1 | -:6 | -:3 E5:1 D5:1 C5:1 | -:6 | -:6
D5:3 A4:2 F4:1 | E5:3 C5:2 G4:1 | F5:2 E5:1 D5:2 E5:1 | C5:3 A4:3 | A4:2 C5:1 F5:2 E5:1 | D5:2 C5:1 G4:2 C5:1 | E5:2 D5:1 C5:1 B4:1 C5:1 | D5:3 A4:3'''
FLUTE = '''-:6 | -:6 | -:6 | -:6 | -:6 | -:6 | -:6 | -:6
A4:2 D5:1 E5:1 F5:1 G5:1 | A5:3 F5:2 D5:1 | E5:2 D5:1 C5:2 E5:1 | D5:5 -:1 | A5:2 G5:1 F5:2 E5:1 | D5:2 E5:1 G5:3 | E5:2 C5:1 B4:2 C5:1 | D5:5 -:1
C5:2 F5:1 A5:3 | G5:2 E5:1 C5:3 | B4:2 D5:1 G5:2 F5:1 | E5:5 -:1 | F5:1 G5:1 A5:1 C6:2 A5:1 | G5:2 A5:1 G5:2 E5:1 | D5:2 B4:1 D5:2 F5:1 | E5:3 C5:2 A4:1
-:6 | -:6 | A4:5 -:1 | A4:5 -:1 | C5:5 -:1 | G4:5 -:1 | C5:3 A4:3 | A4:5 -:1'''


def score(text):
    at = 0
    for item in text.replace('|', ' ').split():
        name, n = item.split(':')
        if name != '-':
            yield at, int(n), 12 * (int(name[1]) + 1) + dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)[name[0]]
        at += int(n)
    assert at == BARS * 6, at


def lute(n, d, vel):
    f = midi(n)
    x = sum(string(f * det, d, 1.5 * (220 / f) ** .4, .38, 1800 + 3200 * vel, .22) for det in (.9993, 1.0009))
    body = sum(a * sweep(x, fc, q, 'band') for fc, q, a in ((125, 3, .5), (240, 3, .5), (430, 3, .35)))
    return (x + body) * vel * np.minimum(1, (d - T(d)) / .08)


def flute(n, d, vel):
    t = T(d)
    vib = 11 * np.sin(2 * np.pi * 4.9 * t + u(0, 6)) * np.clip((t - .25) / .5, 0, 1)
    f = midi(n) * 2 ** ((vib - 30 * np.exp(-t / .03)) / 1200)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, t / .07) * np.minimum(1, (d - t) / .12) * (1 + .05 * np.sin(2 * np.pi * 4.9 * t))
    air = sweep(rng.standard_normal(len(t)), f, 5, 'band') * .10 + bp(rng.standard_normal(len(t)), 2000, 6000, 1) * .022
    return (np.sin(ph) + .16 * np.sin(2 * ph) + .12 * np.sin(3 * ph) + .03 * np.sin(4 * ph) + air) * env ** 1.3 * vel


def viol(n, d, vel):
    t = T(d)
    out = np.zeros_like(t)
    for det in (.9985, 1.0012):
        f = midi(n) * det * (1 + .003 * np.sin(2 * np.pi * u(4.8, 5.5) * t + u(0, 6)))
        ph = 2 * np.pi * np.cumsum(f) / SR
        out += sum(np.sin(k * ph) / k ** 1.25 * np.exp(-k * midi(n) / 1500) for k in range(1, 15))
    return out * np.minimum(1, t / .35) * np.minimum(1, (d - t) / .45) * vel


def music():
    n = round(LOOP * SR)
    dry = np.zeros((2, n))

    def add(sig, at, gain, pan):  # döngü sonundan taşan ses başa sarılır
        m = Mix(len(sig) / SR + .002).add(sig, 0, gain, pan).x
        i = (round(at * SR) + np.arange(m.shape[1])) % n
        dry[:, i] += m

    human = lambda: u(-.007, .007)
    for bar, chord in enumerate(CHORDS):
        t0 = bar * 6 * BEAT
        tones = TONES[chord]
        shape = (0, 2, 3, 4, 3, 2) if bar % 2 == 0 else (0, 2, 4, 3, 2, 1)
        for i, s in enumerate(shape):
            if bar % 8 == 7 and i in (4, 5):
                continue
            add(lute(tones[s], 2.2 if i else 2.8, (.62 if i == 0 else .4 if i == 3 else .32) * u(.88, 1.1)), t0 + i * BEAT + human(), .5, -.32)
        soft = .55 if bar < 8 or bar >= 28 else 1
        add(viol(tones[0] + (12 if tones[0] < 38 else 0), 6 * BEAT + .45, .16 * soft), t0, 1, .1)
        add(viol(tones[1] + (12 if tones[1] < 44 else 0), 6 * BEAT + .45, .085 * soft), t0, 1, .4)
        if 8 <= bar < 30:
            add(drum(.7, 78, .15), t0 + human(), .30 * u(.9, 1.1), .12)
            for i, g in ((3, .13), (5, .08)):
                tek = modal(.2, [330, 520, 790, 1250], [.035, .025, .016, .01], [1, .8, .5, .3]) + .5 * bp(noise(.2), 900, 5000, 1) * perc(.2, .008)
                add(tek, t0 + i * BEAT + human(), g * u(.85, 1.1), .2)
    for at, d, note in score(LUTE):
        add(lute(note, min(2.6, d * BEAT + 1.1), .62 * u(.9, 1.08)), at * BEAT + human(), .62, .22)
    for at, d, note in score(FLUTE):
        quiet = .55 if at >= 24 * 6 else 1
        add(flute(note, d * BEAT + .05, quiet * u(.92, 1.05)), at * BEAT + .01, .26, .05)

    # Yankı da dairesel uygulanır, böylece son ölçünün kuyruğu ilk ölçüde duyulur
    probe = np.zeros((2, int(2.6 * SR)))
    probe[:, 0] = 1
    ir = room(probe, 0.42, 1.9, 4200)
    wet = np.fft.irfft(np.fft.rfft(dry, axis=1) * np.fft.rfft(ir, n, axis=1), n, axis=1)
    # Süzgeçler de iki tur çalıştırılır ki başlangıç geçişi döngüye karışmasın
    wet = lp(hp(np.tile(wet, 2), 40), 13000, 1)[:, n:]
    return wet


# ---- Ölçüm ve bitiş işlemleri ----
def k_weight(x):
    def biquad(f0, q, gain=None):
        w = 2 * np.pi * f0 / SR
        al, c = np.sin(w) / (2 * q), np.cos(w)
        if gain is None:
            return [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]
        A = 10 ** (gain / 40)
        s = 2 * np.sqrt(A) * al
        return ([A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s)],
                [A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s])
    for b, a in (biquad(1681.97, .7072, 4.0), biquad(38.135, .5003)):
        x = lfilter(np.array(b) / a[0], np.array(a) / a[0], x)
    return x


def loudness(x, whole=False):
    """LUFS: kısa seslerde en yüksek 400 ms'lik pencere, müzikte tüm parça"""
    p = (k_weight(np.pad(x, ((0, 0), (0, int(.4 * SR))))) ** 2).sum(axis=0)
    if whole:
        return -0.691 + 10 * np.log10(p[:x.shape[1]].mean() + 1e-12)
    w = int(.4 * SR)
    c = np.cumsum(np.pad(p, (w, 0)))
    return -0.691 + 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)


def true_peak(x):
    return 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=1)).max() + 1e-12)


def limit(x, db):
    ceil = 10 ** (db / 20)
    w = int(.003 * SR) | 1
    need = np.minimum(1, ceil / np.maximum(np.abs(x).max(axis=0), 1e-9))
    win = np.hanning(w + 2)[1:-1]
    g = np.convolve(np.pad(minimum_filter1d(need, w), w // 2, mode='edge'), win / win.sum(), 'valid')
    return x * g


def finish(x, dur, lufs, ceiling=-2.5):
    x = hp(x, 28)[:, :int(dur * SR)]
    n = x.shape[1]
    a, r = int(.0012 * SR), int(min(.35, dur * .35) * SR)
    x[:, :a] *= np.linspace(0, 1, a)
    x[:, n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    for _ in range(4):
        x = limit(x * 10 ** ((lufs - loudness(x)) / 20), ceiling)
    return x


def encode(x, path, *quality):
    pcm = (np.clip(x, -1, 1).T * 32767 + rng.uniform(-.5, .5, x.T.shape)).round().astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', *quality, '-joint_stereo', '1', str(path)], input=pcm, check=True)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).T.astype(float)


def seed(name):
    global rng
    rng = np.random.default_rng(zlib.crc32(name.encode()))


def build(names):
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (fn, count, dur, lufs, kbps) in SOUNDS.items():
        if names and name not in names:
            continue
        for v in range(count):
            file = f'{name}-{v + 1}' if count > 1 else name
            seed(file)
            x = np.pad(finish(fn(v), dur, lufs), ((0, 0), (int(.006 * SR), 0)))  # mp3 ön yankısı sessizliğe düşsün
            encode(x, OUT / f'{file}.mp3', '-b:a', f'{kbps}k')
            print(file)
    if not names or 'muzik' in names:
        seed('muzik')
        x = music()
        x = limit(x * 10 ** ((-19 - loudness(x, True)) / 20), -2.5)
        p = int(PAD * SR)
        encode(np.concatenate([x[:, -p:], x, x[:, :p]], axis=1), OUT / 'muzik.mp3', '-b:a', '80k')
        print('muzik')


def report():
    print(f'{"dosya":16}{"sn":>7}{"tepe dBTP":>11}{"LUFS":>8}{"DC":>9}{"ilk":>8}{"son":>8}{"kB":>7}')
    total = 0
    for f in sorted(OUT.glob('*.mp3')):
        x = decode(f)
        kb = f.stat().st_size / 1000
        total += kb
        print(f'{f.stem:16}{x.shape[1] / SR:7.2f}{true_peak(x):11.1f}{loudness(x, f.stem == "muzik"):8.1f}{x.mean():9.5f}'
              f'{np.abs(x[:, :3]).max():8.4f}{np.abs(x[:, -3:]).max():8.4f}{kb:7.1f}')
    print(f'toplam {total:.0f} kB')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--rapor' not in sys.argv:
        build(args)
    report()
