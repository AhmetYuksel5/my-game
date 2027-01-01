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
try:
    from numba import njit
except ImportError:
    def njit(*args, **kwargs):
        return lambda fn: fn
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


def drum(d=0.6, f=85, tau=0.16):
    """Deri gerili davul"""
    skin = modal(d, f * np.array([1.59, 2.14, 2.65, 3.6]), tau * np.array([.5, .35, .25, .15]), [.35, .25, .18, .1])
    return thump(d, f * 1.5, f, tau, 0.02) + skin + 0.35 * bp(noise(d), 200, 2500, 1) * perc(d, 0.012)


def midi(n):
    return 440 * 2 ** ((n - 69) / 12)


# ---- Ses tarifleri ----
# @ses(kaç çeşit, süre, yükseklik LUFS). Fonksiyon çeşit numarasını alır.
SOUNDS = {}


def wood_note(f, d, tau=0.28):
    """Yumuşak marimba / ahşap rezonans notası: sıcak, sakin, zil tınısız"""
    t = T(d)
    body = (np.sin(2 * np.pi * f * t) * np.exp(-t / tau)
            + 0.24 * np.sin(2 * np.pi * f * 2.0 * t + 0.2) * np.exp(-t / (tau * 0.36))
            + 0.08 * np.sin(2 * np.pi * f * 3.92 * t + 0.4) * np.exp(-t / (tau * 0.14)))
    mallet = lp(noise(d), min(2200, f * 4.5), 1) * perc(d, 0.008, 0.001) * 0.35
    return lp((body * (1 - np.exp(-t / 0.003)) + mallet), 2600, 1)


def ses(count=1, dur=1.0, lufs=-20, kbps=96):
    def wrap(fn):
        SOUNDS[fn.__name__.replace('_', '-')] = (fn, count, dur, lufs, kbps)
        return fn
    return wrap


UI = -26


@ses(1, 0.14, UI - 1)
def tik(v):
    x = modal(0.14, [520, 1180, 1950], [.020, .012, .007], [1, .48, .22])
    x += 0.32 * bp(noise(0.14), 900, 3800, 1) * perc(0.14, 0.003, 0.0004) + 0.9 * thump(0.14, 230, 165, 0.016)
    return room(lp(Mix(0.14).add(x).x, 3800, 1), 0.10, 0.22)


def paper(d, points, peak):
    grain = 1 + 0.55 * lp(noise(d), 220, 1) / 0.08
    return lp(whoosh(d, points, 0.75, peak) * grain, 4400, 1)


@ses(3, 0.22, UI)
def kart_sec(v):
    k = 1 + (v - 1) * 0.08
    m = Mix(0.22)
    m.add(paper(0.085, [(0, 1900 * k), (.085, 3600 * k)], 0.32), 0, 1.0, -0.12)
    m.add(bp(noise(0.05), 900, 4200, 1) * perc(0.05, 0.006), 0.055, 0.65, 0.1)
    m.add(modal(0.09, [310 * k, 680 * k, 1120], [.018, .011, .007], [1, .45, .25]), 0.058, 0.5)
    return room(lp(m.x, 4200, 1), 0.10, 0.22)


@ses(2, 0.40, UI)
def kart_at(v):
    k = 1 - v * 0.08
    m = Mix(0.40)
    m.add(paper(0.22, [(0, 3200 * k), (.22, 950 * k)], 0.35), 0, 1.2, 0.08)
    m.add(paper(0.08, [(0, 1300), (.08, 620)], 0.22), 0.18, 1.1, -0.08)
    m.add(thump(0.18, 165 * k, 92 * k, 0.032), 0.19, 0.85)
    m.add(bp(noise(0.05), 420, 2600, 1) * perc(0.05, 0.009), 0.19, 0.5)
    return room(lp(m.x, 4000, 1), 0.12, 0.26)


@ses(2, 0.30, UI + 1)
def kart_koy(v):
    m = Mix(0.30)
    m.add(paper(0.065, [(0, 2100), (.065, 3400)], 0.55), 0, 0.6)
    m.add(bp(noise(0.10), 320, 3200, 1) * perc(0.10, 0.012), 0.05, 1.15)
    m.add(thump(0.22, 195 - v * 16, 108, 0.04), 0.05, 1.55)
    m.add(modal(0.18, [255, 450 + v * 24, 840], [.042, .028, .016], [.75, .48, .28]), 0.05, 0.65)
    return room(lp(m.x, 3800, 1), 0.14, 0.30)


@ses(1, 0.38, UI)
def yetersiz(v):
    m = Mix(0.38)
    for at, f, g in ((0, 220, 1), (0.12, 168, 0.88)):
        m.add(modal(0.22, f * np.array([1, 2.05, 3.1]), [.045, .025, .014], [1, .4, .2]), at, g)
        m.add(lp(noise(0.07), 1100) * perc(0.07, 0.011), at, 1.0 * g)
    return room(lp(m.x, 2200, 1), 0.12, 0.26, 2200)


@ses(1, 0.65, -24, 80)
def katildi(v):
    """Rakip gelince iki yumuşak ahşap nota; fanfarsız, sakin"""
    m = Mix(0.65)
    m.add(wood_note(midi(62), 0.42, 0.20), 0.0, 0.85, -0.15)
    m.add(wood_note(midi(69), 0.50, 0.26), 0.14, 1.0, 0.15)
    return room(m.x, 0.22, 0.55, 2800)


@ses(1, 1.65, -21, 96)
def kazandin(v):
    """Sıcak, ölçülü ahşap akor çözülmesi; zil/fanfar/cıvıltı yok"""
    m = Mix(1.65)
    m.add(wood_note(midi(50), 1.45, 0.60), 0.0, 0.72, 0.0)
    for at, n, g, pan in ((0.0, 62, 0.78, -0.25), (0.18, 66, 0.84, 0.0), (0.36, 69, 0.95, 0.25), (0.56, 74, 0.75, 0.0)):
        m.add(wood_note(midi(n), 1.05, 0.42), at, g, pan)
    m.add(drum(0.55, 86, 0.14), 0.36, 0.32, 0.0)
    return room(lp(m.x, 2800, 1), 0.28, 0.85, 2600)


@ses(1, 1.55, -22, 80)
def kaybettin(v):
    """Sakin, alçalan sıcak ahşap çözülmesi; dramatik boru/çığlık yok"""
    m = Mix(1.55)
    m.add(wood_note(midi(45), 1.35, 0.58), 0.0, 0.65, 0.0)
    for at, n, g, pan in ((0.0, 57, 0.82, 0.2), (0.24, 53, 0.78, 0.0), (0.48, 50, 0.92, -0.2)):
        m.add(wood_note(midi(n), 1.0, 0.46), at, g, pan)
    return room(lp(m.x, 2200, 1), 0.28, 0.85, 2200)


@ses(3, 0.55, -21)
def yay(v):
    k = 1 + (v - 1) * .07
    m = Mix(0.55)
    m.add(string(118 * k, .36, .065, .48, 3600, .3), 0, .8, -.1)
    m.add(string(177 * k, .28, .038, .52, 4000, .4), .002, .45, .05)
    m.add(bp(noise(.05), 800, 4800, 1) * perc(.05, .005, .0004), 0, 1.2)
    m.add(modal(.18, np.array([215, 410, 690, 1180]) * k, [.045, .032, .018, .009], [1, .65, .45, .2]), 0, .6)
    m.add(whoosh(.38, [(0, 2600 * k), (.12, 1900 * k), (.38, 950)], 1.6, .22, 36), .02, .9, .22)
    return room(lp(m.x, 4800, 1), 0.14, 0.42)


@ses(3, 0.45, -20)
def ok_isabet(v):
    k = 1 + (v - 1) * .09
    m = Mix(0.45)
    m.add(thump(.26, 200 * k, 88 * k, .048), 0, 1.45)
    m.add(modal(.26, np.array([230, 405, 680, 1080]) * k, [.05, .035, .022, .012], [1, .75, .55, .3]), 0, .8)
    m.add(bp(noise(.055), 600, 4600, 1) * perc(.055, .006, .0004), 0, 1.35)
    return room(lp(m.x, 4600, 1), 0.18, 0.45)


@ses(2, 0.56, -21)
def mizrak(v):
    k = 1 - v * .09
    m = Mix(0.56)
    m.add(whoosh(.50, [(0, 460 * k), (.15, 1350 * k), (.50, 440)], 1.5, .3, 15), 0, 1.5)
    m.add(whoosh(.38, [(0, 230), (.14, 400), (.38, 190)], 1.2, .35), 0, 1.35, -.18)
    m.add(bp(noise(.05), 280, 2200, 1) * perc(.05, .009), 0, .75)
    return room(lp(m.x, 4200, 1), 0.14, 0.42)


@ses(3, 0.62, -21)
def kilic(v):
    f = (860, 1020, 760)[v]
    m = Mix(0.62)
    m.add(metal(.56, f, .16, 16, 5.5), 0, .42, -.2)
    m.add(metal(.52, f * 1.31, .12, 14, 5.0), .005, .32, .2)
    m.add(bp(noise(.045), 1100, 5200, 1) * perc(.045, .004, .0003), 0, 1.5)
    m.add(modal(.14, [295, 520, 840], [.028, .018, .011], [1, .65, .42]), 0, .95)
    return room(lp(m.x, 4800, 1), 0.18, 0.50, 3600)


def footstep(k=1.0, weight=1.0):
    d = .15
    crunch = bp(noise(d), 220 * k, 1900 * k, 1) * perc(d, .018, .004) * (1 + lp(noise(d), 260, 1) / .08 * .6)
    toe = np.zeros(int(d * SR))
    late = int(.045 * SR)
    toe[late:] = (bp(noise(d), 380, 2600, 1) * perc(d, .011, .003))[:-late] * .42
    return crunch + toe + weight * thump(d, 125 * k, 70 * k, .028)


@ses(1, 1.0, -24)
def yuruyus(v):
    """Metal şıkırtısı olmayan tok, sakin yürüyüş adımları"""
    m = Mix(1.0)
    for man in range(3):
        k = u(.88, 1.14)
        for i in range(4):
            at = .02 + man * .055 + i * .23 + u(-.01, .01)
            m.add(hp(footstep(k), 95, 1), at, u(.72, 1.0), -.4 + man * .4)
    return room(lp(m.x, 2800, 1), 0.12, 0.32, 2600)


@ses(1, 1.05, -22)
def nal(v):
    m = Mix(1.05)
    for horse in range(2):
        k = (1.0, 1.12)[horse]
        for stride in range(3):
            for beat, g in ((0, .72), (.085, .85), (.175, 1.0)):
                at = .01 + horse * .065 + stride * .33 + beat + u(-.008, .008)
                x = modal(.11, np.array([360, 690, 1140]) * k * u(.96, 1.04), [.02, .014, .008], [1, .65, .38])
                x += thump(.11, 145 * k, 78 * k, .028) * 1.25 + bp(noise(.11), 260, 2400, 1) * perc(.11, .013, .002) * .75
                m.add(x, at, g * u(.78, 1), -.35 + horse * .7)
    return room(lp(m.x, 3400, 1), 0.12, 0.34, 3000)


def creak(d, rate, k=1.0):
    """Gıcırdayan tahta: tutunup bırakan sürtünme darbeleri tahtanın kiplerini çaldırır"""
    f = np.asarray(rate) * (1 + .45 * lp(noise(d), 12, 1) / .02 * .28)
    ph = np.cumsum(np.maximum(8, f)) / SR
    hits = np.diff(np.floor(ph), prepend=0) * rng.uniform(.4, 1, int(d * SR))
    body = modal(.1, np.array([300, 560, 890, 1380]) * k, [.018, .013, .009, .006], [.8, 1, .72, .4])
    return fftconvolve(hits, body)[:int(d * SR)] + .12 * bp(noise(d), 420, 1900, 1)


@ses(1, 0.65, -24)
def gicirti(v):
    m = Mix(0.65)
    m.add(creak(.55, curve(.55, (0, 32), (.26, 56), (.55, 38))) * swell(.55, .4, .8), 0, .48, -.18)
    wheel = lp(noise(.6), 220) * (1 + .6 * np.sin(2 * np.pi * 10 * T(.6)))
    m.add(wheel * swell(.6, .4, .7), 0, 3.0)
    return room(lp(m.x, 2800, 1), 0.14, 0.35, 2600)


@ses(1, 0.90, -20)
def mancinik(v):
    m = Mix(0.90)
    m.add(bp(noise(.055), 600, 3800, 1) * perc(.055, .006, .0004), 0, 1.1)
    m.add(string(74, .45, .09, .52, 2200, .4), 0, .65)
    m.add(creak(.10, np.full(int(.10 * SR), 110.0), .8), 0, .45, -.18)
    at = .10
    m.add(thump(.45, 135, 60, .085), at, 2.0)
    m.add(modal(.45, [118, 205, 322, 505, 820], [.11, .08, .055, .035, .02], [1, .88, .72, .52, .32]), at, .9)
    m.add(bp(noise(.075), 280, 3600, 1) * perc(.075, .012, .0005), at, 1.4)
    m.add(whoosh(.68, [(0, 820), (.18, 640), (.68, 240)], 1.3, .25, 8), at, 1.8, .25)
    return room(lp(m.x, 3800, 1), 0.18, 0.52, 3200)


def smash(d, size, wood=0.0, k=1.0):
    """Taşa inen tok darbe: çatlama + kalın gövde + ölçülü taş dökülmesi"""
    m = Mix(d)
    for i in range(3):
        m.add(bp(noise(.08), 320, 4800, 1) * perc(.08, u(.006, .018), .0005), i * u(.006, .016), 1.5 / (1 + i * .5), u(-.35, .35))
    m.add(thump(d, 122 * k / size ** .3, 42 * k / size ** .3, .12 * size, .035), 0, 1.6)
    m.add(lp(noise(d), 250 * k) * perc(d, .09 * size, .002), 0, 2.2)
    m.add(bp(noise(d), 200 * k, 880 * k, 1) * perc(d, .07 * size, .001), 0, 3.0)
    m.add(modal(.36, np.array([168, 255, 378, 535, 760, 1080]) * k, .032 * size, [1, 1, .95, .8, .6, .4]), 0, 1.2)
    if wood:
        m.add(modal(.36, np.array([145, 238, 398, 630, 960]) * k, [.085, .065, .045, .028, .014], [1, .95, .75, .45, .25]), 0, wood)
    m.x += rubble(d, int(20 * size), .14 * size, 300, 2000, .014) * .65
    return m.x


@ses(2, 1.05, -18.5)
def kaya(v):
    return room(lp(np.tanh(smash(1.05, .92, k=1 + v * .1) * .48), 3600, 1), 0.22, 0.65, 3200)


@ses(2, 0.78, -19)
def hasar_sur(v):
    x = smash(.78, .52, wood=1.1, k=1.3 + v * .18)
    return room(lp(np.tanh(x * .44), 3800, 1), 0.18, 0.48, 3600)


@ses(2, 1.25, -18, 80)
def hasar_kale(v):
    x = smash(1.25, 1.35, k=.92 + v * .09)
    x += Mix(1.25).add(lp(noise(1.1), 130) * swell(1.1, .16), .04, 3.4).x
    return room(lp(np.tanh(x * .40), 3200, 1), 0.28, 0.90, 2800)


@ses(1, 0.45, -24)
def fitil(v):
    m = Mix(0.45)
    hiss = bp(noise(.45), 900, 3000, 1) * (1 + .65 * lp(noise(.45), 35, 1) / .035 * .35)
    m.add(hiss * curve(.45, (0, 0), (.03, 1), (.40, 1.05), (.45, .6)), 0, .75)
    m.x += crackle(.45, 45, 900, 3000) * .85
    m.add(lp(noise(.45), 420) * swell(.45, .6), 0, .55)
    return room(lp(m.x, 3200, 1), 0.10, 0.26, 2600)


@ses(1, 1.4, -18, 80)
def patlama(v):
    d = 1.4
    m = Mix(d)
    for pan in (-.45, .45):
        m.add(sweep(noise(d), 100 + 4200 * np.exp(-T(d) / .08) + 380 * np.exp(-T(d) / .38), .7) * perc(d, .26, .001), 0, 2.2, pan)
        m.add(lp(noise(d), 145) * (1 + lp(noise(d), 7, 1) / .012 * .22) * swell(d, .12, 1.3), 0, 3.6, pan)
    m.add(thump(d, 108, 38, .28, .055), 0, 2.1)
    m.add(bp(noise(d), 170, 820, 1) * perc(d, .18, .001), 0, 2.8)
    late = Mix(d)
    late.x[:, int(.10 * SR):] = rubble(d, 28, .35, 250, 2100)[:, :-int(.10 * SR)]
    return room(lp(np.tanh((m.x + late.x * .55) * .42), 3400, 1), 0.28, 1.0, 2800)


@ses(1, 0.68, -21)
def mesale(v):
    d = .65
    m = Mix(0.68)
    flut = 1 + .6 * np.sin(2 * np.pi * np.cumsum(curve(d, (0, 24), (d, 14))) / SR)
    m.add(sweep(noise(d), curve(d, (0, 440), (.18, 1300), (d, 440)), .9) * flut * swell(d, .3), 0, 1.35, -.14)
    m.add(lp(noise(d), 240) * flut * swell(d, .35), 0, 2.2, .16)
    m.x[:, :int(d * SR)] += crackle(d, 32, 900, 4200) * swell(d, .35, .8) * .7
    return room(lp(m.x, 4200, 1), 0.14, 0.36)


@ses(1, 1.35, -21, 80)
def alev(v):
    d = 1.35
    m = Mix(d)
    m.x += lp(fire(d), 3800, 1) * curve(d, (0, 0), (.10, 1), (.85, .8), (d, 0))
    m.add(sweep(noise(.45), curve(.45, (0, 280), (.14, 1200), (.45, 320)), .8) * swell(.45, .3), 0, 1.25)
    return room(lp(m.x, 3800, 1), 0.14, 0.45)


@ses(1, 0.65, -20)
def dev_adim(v):
    m = Mix(0.65)
    m.add(thump(.60, 102, 44, .11, .04), 0, 1.8)
    m.add(bp(noise(.45), 100, 620, 1) * perc(.45, .055, .003), 0, 3.6)
    m.add(modal(.28, [160, 245, 375, 580], .038, [1, .78, .55, .35]), 0, .85)
    m.x += rubble(.65, 10, .10, 400, 2000, .01) * .45
    return room(lp(np.tanh(m.x * .78), 2600, 1), 0.18, 0.50, 2400)


@ses(1, 1.20, -18, 80)
def dev_vurus(v):
    x = smash(1.20, 1.25, wood=1.4, k=.85)
    return room(lp(np.tanh(x * .46), 3000, 1), 0.25, 0.80, 2800)


@ses(1, 1.35, -19)
def ates(v):
    d = 1.30
    env = curve(d, (0, 0), (.07, 1), (.65, .88), (.95, .45), (d, 0))
    m = Mix(1.35)
    for pan in (-.45, .45):
        cut = curve(d, (0, 420), (.12, 2200), (.6, 1600), (d, 360)) * (1 + .22 * lp(noise(d), 16, 1) / .028)
        m.add(sweep(noise(d), cut, .9) * env, 0, 1.15, pan)
        m.add(lp(noise(d), 220) * (1 + .28 * lp(noise(d), 20, 1) / .03) * env, 0, 3.6, pan)
    m.x[:, :int(d * SR)] += crackle(d, 35, 900, 4200) * env * .7
    return room(lp(np.tanh(m.x * .56), 3800, 1), 0.22, 0.72, 3600)


@ses(1, 0.40, -23)
def kanat(v):
    m = Mix(0.40)
    m.add(whoosh(.34, [(0, 150), (.11, 480), (.34, 160)], .8, .35), 0, 1.9)
    m.add(paper(.22, [(0, 750), (.09, 1500), (.22, 600)], .4), .03, .5, .18)
    m.add(thump(.26, 92, 54, .048), .08, .75)
    return room(lp(m.x, 3000, 1), 0.14, 0.42)


@ses(3, 0.34, -22)
def cekic(v):
    """Tiz metalik çınlaması olmayan tok tahta/taş tokmak vuruşu"""
    k = (1, 1.10, .92)[v]
    m = Mix(0.34)
    m.add(modal(.28, np.array([250, 420, 690, 1120, 1780]) * k, [.042, .032, .020, .012, .007], [1, .82, .58, .35, .18]), 0, 1.15)
    m.add(bp(noise(.045), 700, 3800, 1) * perc(.045, .004, .0003), 0, 1.25)
    m.add(thump(.18, 175 * k, 96, .028), 0, 1.15)
    return room(lp(m.x, 3400, 1), 0.16, 0.40, 3000)


@ses(3, 0.28, -22)
def tugla(v):
    """Temiz, tok ASMR tuğla yerleştirme sesi"""
    k = (1, 1.14, .89)[v]
    m = Mix(0.28)
    for at, g in ((0, 1.0), (.026 + v * .006, .42)):
        m.add(modal(.14, np.array([460, 790, 1240, 1920]) * k, [.019, .015, .010, .006], [1, .82, .58, .32]), at, g)
        m.add(bp(noise(.07), 520, 3800, 1) * perc(.07, .007, .0004), at, 1.05 * g)
    m.add(thump(.18, 165, 88, .032), 0, 1.35)
    return room(lp(m.x, 3800, 1), 0.14, 0.36, 3200)


@ses(1, 0.78, -20)
def tas_koy(v):
    """Kule veya duvar yükselince oturan ağır, tok taş sesi"""
    m = Mix(0.78)
    m.add(thump(.52, 118, 54, .085), 0, 1.4)
    m.add(bp(noise(.36), 130, 820, 1) * perc(.36, .048, .001), 0, 2.3)
    m.add(modal(.36, [185, 295, 455, 705, 1120], .028, [1, .88, .72, .5, .3]), 0, 1.05)
    m.add(bp(noise(.055), 420, 3600, 1) * perc(.055, .008, .0004), 0, 1.2)
    scrape = bp(noise(.25), 350, 1900, 1) * (1 + lp(noise(.25), 80, 1) / .05 * .5) * swell(.25, .25)
    m.add(scrape, .05, .48, .12)
    m.x += rubble(.78, 10, .16, 420, 2000, .011) * .32
    return room(lp(m.x, 3200, 1), 0.22, 0.58, 3000)


@ses(1, 0.58, -23)
def buyu_bas(v):
    """Zilsiz, sakin rüzgâr nefesi + yumuşak ahşap/taş tınısı"""
    m = Mix(0.58)
    m.add(whoosh(.48, [(0, 320), (.14, 1150), (.48, 340)], 1.2, .28), 0, 1.35)
    m.add(thump(.26, 155, 84, .055), 0, .85)
    m.add(wood_note(midi(57), 0.44, 0.22), 0.03, 0.55)
    return room(lp(m.x, 2600, 1), 0.22, 0.58, 2400)


@ses(1, 1.05, -23, 96)
def buyu_isilti(v):
    """Bozuk para/zil şıngırtısı olmayan sıcak, alçak tonlu iksir/büyü nefesi"""
    m = Mix(1.05)
    m.add(whoosh(.85, [(0, 280), (.30, 920), (.85, 360)], 1.1, .35), 0, 1.1)
    for at, n, g, pan in ((0.05, 57, 0.55, -0.25), (0.18, 62, 0.65, 0.0), (0.32, 66, 0.58, 0.25)):
        m.add(wood_note(midi(n), 0.65, 0.30), at, g, pan)
    return room(lp(m.x, 2200, 1), 0.28, 0.78, 2200)


@ses(1, 0.56, -22)
def buyu_firlat(v):
    """Sade, pürüzsüz rüzgâr savurma sesi"""
    d = .52
    m = Mix(0.56)
    m.add(whoosh(d, [(0, 360), (.14, 1450), (d, 380)], 1.35, .26), 0, 1.55)
    m.add(thump(.26, 175, 76, .055), 0, .95)
    return room(lp(m.x, 3000, 1), 0.20, 0.50, 2600)


@ses(1, 0.85, -21, 80)
def buyu_lanet(v):
    """Robotik ses olmadan tok, boğuk karanlık darbe"""
    d = .80
    m = Mix(0.85)
    m.add(thump(.72, 138, 46, .20, .065), 0, 1.45)
    m.add(sweep(noise(d), 160 + 1600 * np.exp(-T(d) / .14), 1.1) * perc(d, .22, .003), 0, 1.45)
    m.add(wood_note(midi(45), 0.65, 0.28), 0.02, 0.62, -0.2)
    m.add(wood_note(midi(48), 0.65, 0.26), 0.05, 0.50, 0.2)
    return room(lp(m.x, 2200, 1), 0.28, 0.75, 2200)


@ses(2, 1.45, -19)
def simsek(v):
    d = 1.40
    m = Mix(1.45)
    for i in range(5):
        at = 0 if i == 0 else u(.006, .08)
        m.add(bp(noise(.10), 420, 4600, 1) * perc(.10, u(.005, .018), .0003), at, u(.7, 1.5) * (1.3 if i == 0 else 1), u(-.5, .5))
    for pan in (-.5, .5):
        roll = np.maximum(.2, 1 + lp(noise(d), 6 + v * 2, 1) / .012 * .4)
        m.add(sweep(noise(d), 110 + 1700 * np.exp(-T(d) / .13), .7) * roll * perc(d, .38, .004), 0, 2.7, pan)
        m.add(lp(noise(d), 95) * roll * perc(d, .52, .02), .02, 4.4, pan)
    m.add(thump(.85, 88, 36, .18), .01, 1.8)
    return room(lp(np.tanh(m.x * .44), 4000, 1), 0.30, 1.0, 2800)


# ---- Hamamcan+ temasına özel yumuşak sesler ----
@ses(1, 1.15, -23)
def motor(v):
    """Yumuşak, alçak geçiren filtreli araç uğultusu; cızırtı/vızıltı yok"""
    d = 1.12
    t = T(d)
    f = curve(d, (0, 42), (0.28, 64), (0.72, 68), (0.86, 56), (d, 46))
    ph = 2 * np.pi * np.cumsum(f) / SR
    hum = 0.72 * np.sin(ph) + 0.42 * np.sin(2 * ph + 0.3) + 0.18 * np.sin(3 * ph + 0.6)
    road = bp(noise(d), 110, 520, 1) * 0.55
    env = curve(d, (0, 0), (0.12, 1), (0.82, 0.92), (d, 0))
    return room(lp(Mix(1.15).add((hum + road) * env).x, 620, 2), 0.12, 0.28, 1200)


@ses(1, 0.70, -23)
def sprey(v):
    """Yumuşak mat fıs sesi; keskin beyaz gürültü yok"""
    d = 0.66
    env = curve(d, (0, 0), (0.04, 1), (0.24, 0.85), (0.32, 0.15), (0.42, 0.85), (0.58, 0.65), (d, 0))
    mist = bp(noise(d), 1100, 3600, 2) * env + 0.35 * bp(noise(d), 500, 1400, 1) * env
    return room(lp(Mix(0.70).add(mist).x, 3800, 1), 0.10, 0.24, 2800)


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
