// Rooftop Getaway audio: synthesized sound effects, generative music and spoken radio lines.
// No audio files: everything is made with the Web Audio API, and voices use the browser's
// built-in speech (speechSynthesis), so it works offline and costs nothing.

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

export const settings = { music: true, sfx: true, voice: true, ...store.get('rg_audio', {}) };
export function setSetting(key, on) {
  settings[key] = on;
  store.set('rg_audio', settings);
  if (key === 'music') Music.apply();
  if (key === 'voice' && !on) Voice.stop();
}

let ac = null, master, sfxBus, musicBus, echo;
const rnd = (a, b) => a + Math.random() * (b - a);

function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ac.createGain(); master.gain.value = 0.9;
  master.connect(comp).connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
  // a short echo shared by coins, arps and radio blips
  echo = ac.createDelay(1); echo.delayTime.value = 0.19;
  const fb = ac.createGain(); fb.gain.value = 0.28;
  const wet = ac.createGain(); wet.gain.value = 0.3;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  echo.connect(lp).connect(fb).connect(echo); lp.connect(wet).connect(master);
}

// Browsers only allow sound after the player touches the page.
export function unlock() {
  try {
    if (!ac) build();
    if (ac.state === 'suspended') ac.resume();
    Voice.prime();
  } catch { /* no audio on this device */ }
}

// ---------------------------------------------------------------- building blocks
function osc(type, f0, f1, t, dur, vol, out = sfxBus, { attack = 0.004, toEcho = 0, filter = null } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) { const f = ac.createBiquadFilter(); f.type = filter.type; f.frequency.value = filter.freq; f.Q.value = filter.q ?? 1; node.connect(f); node = f; }
  node.connect(g).connect(out);
  if (toEcho) { const e = ac.createGain(); e.gain.value = toEcho; g.connect(e).connect(echo); }
  o.start(t); o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(t, dur, vol, { type = 'bandpass', f0 = 1200, f1 = f0, q = 1, out = sfxBus, attack = 0.005 } = {}) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}

const ready = () => ac && settings.sfx;
const now = () => ac.currentTime + 0.005;

// ---------------------------------------------------------------- sound effects
let coinChain = 0, lastCoin = 0;
export const Sfx = {
  ui() { if (!ready()) return; osc('triangle', 1400, 1100, now(), 0.06, 0.06); },
  select() { if (!ready()) return; const t = now(); osc('triangle', 660, 660, t, 0.07, 0.07); osc('triangle', 990, 990, t + 0.06, 0.1, 0.06, sfxBus, { toEcho: 0.4 }); },
  jump() {
    if (!ready()) return; const t = now(), d = rnd(0.95, 1.06);
    osc('triangle', 260 * d, 720 * d, t, 0.16, 0.13);
    osc('square', 520 * d, 1100 * d, t, 0.07, 0.025);
    noise(t, 0.14, 0.05, { type: 'highpass', f0: 2500, f1: 5000 });
  },
  land() { if (!ready()) return; const t = now(); osc('sine', 140, 48, t, 0.12, 0.16); noise(t, 0.08, 0.05, { type: 'lowpass', f0: 900 }); },
  slide() { if (!ready()) return; const t = now(); noise(t, 0.34, 0.12, { type: 'bandpass', f0: 3200, f1: 700, q: 0.8 }); osc('sine', 90, 60, t, 0.2, 0.06); },
  coin() {
    if (!ready()) return; const t = now();
    coinChain = t - lastCoin < 1.4 ? Math.min(coinChain + 1, 8) : 0; lastCoin = t;
    const k = Math.pow(2, coinChain / 12 * 2); // each coin in a quick chain rings a tone higher
    osc('sine', 988 * k, 988 * k, t, 0.09, 0.1, sfxBus, { toEcho: 0.3 });
    osc('triangle', 1319 * k, 1319 * k, t + 0.07, 0.22, 0.09, sfxBus, { toEcho: 0.5 });
  },
  clean(streak = 1) {
    if (!ready()) return; const t = now();
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const f = 523 * Math.pow(2, steps[Math.min(streak - 1, steps.length - 1)] / 12); // climbs with the streak
    osc('triangle', f, f, t, 0.12, 0.08, sfxBus, { toEcho: 0.35 });
  },
  perfect() { if (!ready()) return; const t = now(); [784, 988, 1175, 1568].forEach((f, i) => osc('triangle', f, f, t + i * 0.045, 0.16, 0.07, sfxBus, { toEcho: 0.4 })); },
  charge() { if (!ready()) return; const t = now(); [523, 659, 784, 1047].forEach((f, i) => osc('square', f, f, t + i * 0.06, 0.12, 0.05, sfxBus, { toEcho: 0.5, filter: { type: 'lowpass', freq: 3000 } })); },
  dash() {
    if (!ready()) return; const t = now();
    noise(t, 0.45, 0.2, { type: 'bandpass', f0: 600, f1: 5000, q: 0.7 });
    osc('sawtooth', 110, 440, t, 0.3, 0.07, sfxBus, { filter: { type: 'lowpass', freq: 1800 } });
    osc('sine', 60, 40, t, 0.25, 0.18);
  },
  brake() { if (!ready()) return; const t = now(); noise(t, 0.35, 0.1, { type: 'bandpass', f0: 4200, f1: 1600, q: 6 }); },
  hit() {
    if (!ready()) return; const t = now();
    osc('square', 220, 55, t, 0.22, 0.12, sfxBus, { filter: { type: 'lowpass', freq: 1400 } });
    noise(t, 0.16, 0.22, { type: 'lowpass', f0: 2200, f1: 300 });
    osc('sine', 90, 40, t, 0.25, 0.2);
  },
  fall() { if (!ready()) return; const t = now(); osc('sine', 1200, 180, t, 0.7, 0.08); osc('triangle', 600, 90, t, 0.7, 0.05); },
  caught() {
    if (!ready()) return; const t = now();
    for (let i = 0; i < 3; i++) { osc('square', 960, 960, t + i * 0.22, 0.1, 0.06); osc('square', 720, 720, t + i * 0.22 + 0.11, 0.1, 0.06); }
    osc('sine', 80, 30, t, 0.6, 0.25);
  },
  flip() { if (!ready()) return; const t = now(); noise(t, 0.38, 0.12, { type: 'bandpass', f0: 500, f1: 2600, q: 1.2 }); osc('triangle', 330, 660, t, 0.3, 0.05); },
  trick(n = 1) { if (!ready()) return; const t = now(); const base = n > 1 ? 659 : 523; [0, 4, 7, 12].forEach((st, i) => { const f = base * Math.pow(2, st / 12); osc('square', f, f, t + i * 0.05, 0.14, 0.05, sfxBus, { toEcho: 0.5, filter: { type: 'lowpass', freq: 3500 } }); }); },
  sloppy() { if (!ready()) return; const t = now(); osc('sawtooth', 300, 120, t, 0.25, 0.07, sfxBus, { filter: { type: 'lowpass', freq: 1200 } }); noise(t, 0.15, 0.12, { type: 'lowpass', f0: 1200 }); },
  roll() { if (!ready()) return; const t = now(); osc('sine', 110, 50, t, 0.15, 0.16); noise(t, 0.32, 0.08, { type: 'bandpass', f0: 900, f1: 400, q: 0.8 }); },
  vault() { if (!ready()) return; const t = now(); osc('sine', 260, 120, t, 0.08, 0.12); noise(t + 0.02, 0.22, 0.07, { type: 'highpass', f0: 1800, f1: 4000 }); },
  climb() { if (!ready()) return; const t = now(); osc('sine', 120, 80, t, 0.1, 0.12); osc('sine', 150, 90, t + 0.14, 0.1, 0.1); },
  slowmo() { if (!ready()) return; const t = now(); noise(t, 1.1, 0.16, { type: 'bandpass', f0: 3200, f1: 160, q: 1.4 }); osc('sine', 520, 55, t, 1.1, 0.12); },
  gunshot() { if (!ready()) return; const t = now(); noise(t, 1.2, 0.4, { type: 'lowpass', f0: 2600, f1: 120, attack: 0.002 }); osc('sine', 140, 28, t, 1.1, 0.34, sfxBus, { attack: 0.002 }); osc('square', 90, 30, t, 0.5, 0.06, sfxBus, { toEcho: 0.7, filter: { type: 'lowpass', freq: 700 } }); },
  impact() { if (!ready()) return; const t = now(); osc('sine', 180, 36, t, 0.5, 0.3); noise(t, 0.5, 0.2, { type: 'lowpass', f0: 1800, f1: 150 }); },
  shell() { if (!ready()) return; const t = now() + 0.35; [3300, 2900, 3150].forEach((f, i) => osc('triangle', f, f * 0.98, t + i * 0.17, 0.09, 0.03 / (i + 1))); },
  chopper(dur = 2.5) { if (!ready()) return; const t = now(); for (let i = 0; i * 0.085 < dur; i++) noise(t + i * 0.085, 0.07, 0.09 * Math.min(1, (i + 2) / 8), { type: 'lowpass', f0: 260 }); },
  thunder() { if (!ready()) return; const t = now(); noise(t, 2.4, 0.22, { type: 'lowpass', f0: 520, f1: 70, attack: 0.03 }); osc('sine', 60, 30, t, 2, 0.1); },
  comboUp(m = 2) { if (!ready()) return; const t = now(); const base = 440 * Math.pow(2, (m - 2) / 6); [0, 7, 12].forEach((st, i) => osc('triangle', base * Math.pow(2, st / 12), base * Math.pow(2, st / 12), t + i * 0.05, 0.15, 0.07, sfxBus, { toEcho: 0.4 })); },
  zip() { if (!ready()) return; const t = now(); noise(t, 0.9, 0.1, { type: 'bandpass', f0: 4200, f1: 1800, q: 3 }); osc('sawtooth', 1400, 900, t, 0.8, 0.015, sfxBus, { filter: { type: 'lowpass', freq: 3000 } }); },
  alert() { if (!ready()) return; const t = now(); osc('square', 1320, 1320, t, 0.07, 0.06); osc('square', 1760, 1760, t + 0.09, 0.09, 0.06); },
  flap() { if (!ready()) return; const t = now(); for (let i = 0; i < 4; i++) noise(t + i * 0.06, 0.05, 0.05, { type: 'bandpass', f0: 1600, q: 1.5 }); },
  closeCall() { if (!ready()) return; const t = now(); noise(t, 0.4, 0.08, { type: 'highpass', f0: 1500, f1: 6000 }); osc('triangle', 440, 880, t, 0.25, 0.06); },
  heartbeat() { if (!ready()) return; const t = now(); osc('sine', 70, 45, t, 0.12, 0.22); osc('sine', 70, 45, t + 0.16, 0.12, 0.16); },
  radio() { if (!ready()) return; const t = now(); noise(t, 0.16, 0.06, { type: 'bandpass', f0: 2400, q: 3 }); osc('square', 1800, 1800, t + 0.02, 0.05, 0.02); },
  count(go) { if (!ready()) return; const t = now(); const f = go ? 988 : 494; osc('square', f, f, t, go ? 0.4 : 0.14, 0.07, sfxBus, { filter: { type: 'lowpass', freq: 2500 } }); },
  win() {
    if (!ready()) return; const t = now();
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => osc('triangle', f, f, t + i * 0.1, i === 5 ? 0.6 : 0.14, 0.09, sfxBus, { toEcho: 0.4 }));
    osc('sawtooth', 131, 131, t + 0.5, 0.6, 0.04, sfxBus, { filter: { type: 'lowpass', freq: 900 } });
  },
  lose() { if (!ready()) return; const t = now(); [392, 370, 349, 262].forEach((f, i) => osc('triangle', f, f * (i === 3 ? 0.8 : 1), t + i * 0.22, 0.3, 0.08)); },
};

// ---------------------------------------------------------------- generative music
// A minor, i-VI-III-VII (Am F C G). Menu: slow pads and a soft arp.
// Levels: bass, arp and drums; tempo rises per level; intensity (Hunter distance) adds layers.
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export const Music = {
  mode: 'off', bpm: 92, step: 0, nextT: 0, timer: null, intensity: 0, ducked: false, paused: false,
  play(mode, level = 0) {
    if (!ac) return;
    this.mode = mode; this.bpm = mode === 'menu' ? 92 : [112, 122, 132][level] || 120;
    this.step = 0; this.nextT = ac.currentTime + 0.08; this.intensity = 0; this.paused = false;
    if (!this.timer) this.timer = setInterval(() => this.tick(), 25);
    this.apply();
  },
  stop() { this.mode = 'off'; this.apply(); },
  pause(p) { this.paused = p; this.apply(); },
  duck(d) { this.ducked = d; this.apply(); },
  setIntensity(v) { this.intensity = Math.max(0, Math.min(1, v)); },
  apply() {
    if (!ac) return;
    const on = settings.music && this.mode !== 'off';
    const target = !on ? 0 : this.paused ? 0.12 : this.ducked ? 0.22 : this.mode === 'menu' ? 0.5 : 0.42;
    musicBus.gain.cancelScheduledValues(ac.currentTime);
    musicBus.gain.setTargetAtTime(target, ac.currentTime, 0.15);
  },
  tick() {
    if (!ac || this.mode === 'off' || !settings.music) return;
    const spb = 60 / this.bpm / 4; // one 16th note
    while (this.nextT < ac.currentTime + 0.12) {
      if (this.nextT < ac.currentTime - 0.2) this.nextT = ac.currentTime + 0.02; // tab was hidden
      this.playStep(this.step, this.nextT, spb);
      this.nextT += spb; this.step = (this.step + 1) % 64;
    }
  },
  playStep(s, t, spb) {
    const bar = Math.floor(s / 16), i = s % 16, chord = CHORDS[bar];
    const I = this.paused ? 0 : this.intensity;
    if (this.mode === 'menu') {
      if (i === 0) chord.forEach((n) => osc('triangle', midi(n), midi(n), t, spb * 15, 0.035, musicBus, { attack: 0.4 }));
      if (i === 0 || i === 8) osc('sine', midi(chord[0] - 24), midi(chord[0] - 24), t, spb * 7, 0.09, musicBus, { attack: 0.05 });
      if (i % 2 === 0) { const n = chord[(i / 2) % 3] + 12; osc('sine', midi(n), midi(n), t, spb * 1.5, 0.025, musicBus, { toEcho: 0.5 }); }
      if (i % 4 === 2) noise(t, 0.03, 0.012, { type: 'highpass', f0: 7000, out: musicBus });
      return;
    }
    // bass: driving 8ths with an octave pop
    if (i % 2 === 0) {
      const n = chord[0] - 24 + (i % 8 === 6 ? 12 : 0);
      osc('sawtooth', midi(n), midi(n), t, spb * 1.6, 0.07, musicBus, { filter: { type: 'lowpass', freq: 420 + I * 500, q: 4 } });
    }
    // arp: 16ths over the chord, brighter when the Hunter is close
    const arp = [0, 1, 2, 1, 2, 0, 1, 2][i % 8];
    const an = chord[arp] + 12 + (i >= 8 && I > 0.5 ? 12 : 0);
    osc('square', midi(an), midi(an), t, spb * 0.9, 0.022 + I * 0.012, musicBus, { filter: { type: 'lowpass', freq: 1200 + I * 2600 }, toEcho: 0.25 });
    // drums
    if (i % 4 === 0 || (I > 0.6 && i === 14)) osc('sine', 150, 42, t, 0.18, 0.32, musicBus);
    if (i === 4 || i === 12) noise(t, 0.14, 0.09, { type: 'bandpass', f0: 1800, q: 0.7, out: musicBus });
    if (i % 2 === 1 || I > 0.35) noise(t, 0.035, i % 2 ? 0.03 : 0.015, { type: 'highpass', f0: 8000, out: musicBus });
    // alarm stab when the Hunter is very close
    if (I > 0.75 && i % 8 === 0) osc('square', midi(81), midi(80), t, spb * 2, 0.02, musicBus, { filter: { type: 'lowpass', freq: 2400 } });
  },
};

// ---------------------------------------------------------------- voices
// The Hunter speaks his taunts in a low voice. Tips come from your getaway driver.
export const Voice = {
  voices: [], primed: false, queue: [], speaking: false,
  load() {
    if (!('speechSynthesis' in window)) return;
    this.voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  },
  prime() {
    if (this.primed || !('speechSynthesis' in window)) return;
    this.primed = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* ignore */ }
    this.load();
    speechSynthesis.onvoiceschanged = () => this.load();
  },
  pick(who) {
    const want = who === 'hunter'
      ? [/daniel/i, /rishi/i, /google uk english male/i, /arthur/i, /fred/i, /alex/i, /male/i]
      : [/samantha/i, /veena/i, /karen/i, /google us english/i, /moira/i, /tessa/i, /female/i];
    for (const re of want) { const v = this.voices.find((x) => re.test(x.name)); if (v) return v; }
    return this.voices[0] || null;
  },
  say(text, who = 'hunter') {
    if (!settings.voice || !text || !('speechSynthesis' in window)) return;
    if (this.queue.length > 1) this.queue.shift(); // never fall far behind the action
    this.queue.push({ text, who });
    if (!this.speaking) this.next();
  },
  next() {
    const item = this.queue.shift();
    if (!item) { this.speaking = false; Music.duck(false); return; }
    this.speaking = true; Music.duck(true);
    const u = new SpeechSynthesisUtterance(item.text);
    const v = this.pick(item.who); if (v) u.voice = v;
    u.pitch = item.who === 'hunter' ? 0.55 : 1.15;
    u.rate = item.who === 'hunter' ? 0.98 : 1.08;
    u.volume = 1;
    u.onend = u.onerror = () => setTimeout(() => this.next(), 120);
    Sfx.radio();
    speechSynthesis.speak(u);
  },
  stop() {
    this.queue = []; this.speaking = false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    Music.duck(false);
  },
};
