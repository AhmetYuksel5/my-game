// Hamamcan+ Türkçe karakter seslendirme ve prosedürel akım efekt motoru.
// Dışarıdan ses dosyası yüklemez: Web Speech API (tr-TR) + Web Audio sentez kullanır.

const PERSONAS = {
  muhittin: { pitch: 1.46, rate: 1.16, baseHz: 460 },
  komutan: { pitch: 0.64, rate: 0.96, baseHz: 195 },
  diva: { pitch: 1.66, rate: 1.02, baseHz: 560 },
  duktur: { pitch: 1.02, rate: 1.04, baseHz: 310 },
  deli: { pitch: 1.78, rate: 1.32, baseHz: 610 },
  panik: { pitch: 1.68, rate: 1.26, baseHz: 540 },
  motorcu: { pitch: 1.18, rate: 1.22, baseHz: 370 },
};

let enabled = true;
let level = 0.8;
let muted = false;
let trVoice = null;
let audioCtx = null;

function pickTurkishVoice() {
  const synth = globalThis.speechSynthesis;
  if (!synth?.getVoices) return null;
  const list = synth.getVoices();
  const tr = list.filter((v) => /^tr\b/i.test(v.lang));
  if (!tr.length) return null;
  return tr.find((v) => /google|yelda|emel|ahmet/i.test(v.name)) ?? tr[0];
}

export function initVoice() {
  const synth = globalThis.speechSynthesis;
  if (!synth) return;
  trVoice = pickTurkishVoice();
  synth.addEventListener?.('voiceschanged', () => { trVoice = pickTurkishVoice(); });
}

export function configureVoice({ on, effects, isMuted }) {
  if (on !== undefined) enabled = !!on;
  if (effects !== undefined) level = effects;
  if (isMuted !== undefined) muted = !!isMuted;
  if (!enabled || muted || !level) stopVoice();
}

export function stopVoice() {
  try { globalThis.speechSynthesis?.cancel(); } catch {}
}

function getCtx() {
  if (!globalThis.AudioContext) return null;
  if (!audioCtx) {
    try { audioCtx = new AudioContext(); } catch { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx.state === 'running' ? audioCtx : null;
}

// Akıma özel sıfır-boyutlu prosedürel Web Audio efektleri (lülülü, duktur sireni, komutan düdüğü, diva, motor, otobüs zili)
export function playMemeCue(cue, pan = 0) {
  if (!enabled || muted || !level || !cue) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const vol = Math.min(0.45, level * level * 0.42);
  const out = ctx.createGain();
  out.gain.value = vol;
  const panner = new StereoPannerNode(ctx, { pan });
  out.connect(panner).connect(ctx.destination);

  const tone = (type, f0, f1, start, dur, amp = 0.5) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now + start);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + start + dur);
    g.gain.setValueAtTime(0.0001, now + start);
    g.gain.linearRampToValueAtTime(amp, now + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
    osc.connect(g).connect(out);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  };

  if (cue === 'lululu') {
    // Hızlı "lü-lü-lü-lü!" dil titreşimi
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.linearRampToValueAtTime(520, now + 0.48);
    lfo.frequency.value = 17;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain).connect(osc.frequency);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.value = 4.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.6, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(bp).connect(g).connect(out);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.54);
    lfo.stop(now + 0.54);
  } else if (cue === 'duktur') {
    // Komik hastane/ambulans iki tonlu siren
    tone('triangle', 740, 740, 0, 0.16, 0.45);
    tone('triangle', 980, 960, 0.16, 0.18, 0.45);
    tone('triangle', 740, 720, 0.34, 0.16, 0.35);
  } else if (cue === 'komutan') {
    // Askerî düdük trili
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 2550;
    lfo.frequency.value = 34;
    lg.gain.value = 180;
    lfo.connect(lg).connect(osc.frequency);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g).connect(out);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.38);
    lfo.stop(now + 0.38);
  } else if (cue === 'diva') {
    // Parlak diva ışıltı arpeji
    [880, 1108, 1318, 1760].forEach((f, i) => tone('sine', f, f * 1.02, i * 0.055, 0.22, 0.32));
  } else if (cue === 'motor') {
    // İki zamanlı kurye motoru gaz verme ("vınn vınn!")
    tone('sawtooth', 95, 220, 0, 0.18, 0.38);
    tone('sawtooth', 120, 310, 0.2, 0.24, 0.36);
  } else if (cue === 'otobus') {
    // Belediye otobüsü "inecek var" zili
    tone('sine', 1320, 1315, 0, 0.24, 0.34);
    tone('sine', 1046, 1042, 0.12, 0.3, 0.28);
  }
}

// Tarayıcıda Türkçe ses yoksa komik böcek cıvıltısı (fallback)
function chirp(baseHz, count, pan) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = Math.min(0.28, level * level * 0.26);
  out.connect(new StereoPannerNode(ctx, { pan })).connect(ctx.destination);
  for (let i = 0; i < Math.min(count, 6); i++) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t = now + i * 0.07;
    const f = baseHz * (0.9 + ((i * 37) % 10) * 0.03);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.22, t + 0.055);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.065);
  }
}

/** Konuşma balonundaki repliği karakter kişiliğiyle Türkçe seslendirir */
export function speakLine(text, { persona = 'muhittin', side = 'me', cue = '' } = {}) {
  if (!enabled || muted || !level || !text) return;
  const pan = side === 'me' ? -0.3 : 0.3;
  if (cue) playMemeCue(cue, pan);
  const p = PERSONAS[persona] ?? PERSONAS.muhittin;
  const synth = globalThis.speechSynthesis;
  if (!synth || !globalThis.SpeechSynthesisUtterance) {
    chirp(p.baseHz, text.split(/\s+/).length, pan);
    return;
  }
  try {
    if (!trVoice) trVoice = pickTurkishVoice();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tr-TR';
    if (trVoice) u.voice = trVoice;
    u.pitch = Math.max(0.4, Math.min(2, p.pitch * (side === 'foe' ? 0.92 : 1)));
    u.rate = p.rate;
    u.volume = Math.max(0.15, Math.min(1, level));
    synth.speak(u);
  } catch {
    chirp(p.baseHz, 4, pan);
  }
}
