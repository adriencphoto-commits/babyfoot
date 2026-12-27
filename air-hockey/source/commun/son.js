class Sound {
  constructor() { this.on = true; this.last = {}; this.e = {}; }
  charger() { this.charge = Promise.all(['but', 'joie', 'bistrot', 'contre', 'hockey-frappe', 'hockey-but', 'hockey-air', 'hockey-gagne', 'hockey-gagne2', 'hockey-perdu', 'hockey-perdu2', 'salle-bravo', 'salle-explose', 'salle-oh', 'salle-rires'].map(n => fetch('../sons/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && this.ctx.decodeAudioData(b)).then(b => { if (b) this.e[n] = b; }).catch(() => { }))); }
  jouer(n, o, g = 1, r = 1) { const b = this.e[n], c = this.ctx; if (!b) return false; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a).connect(o); s.start(); return true; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.charger(); document.addEventListener('visibilitychange', () => { this.dort = document.hidden; document.hidden ? c.suspend() : c.resume(); });
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // roulement de la balle : bruit filtré, piloté par la vitesse
    const s = c.createBufferSource(); s.buffer = b; s.loop = true;
    this.rf = c.createBiquadFilter(); this.rf.type = 'bandpass'; this.rf.Q.value = 0.9;
    this.rg = c.createGain(); this.rg.gain.value = 0; this.rp = this.pan();
    s.connect(this.rf).connect(this.rg).connect(this.rp).connect(this.out); s.start();
    // glissement des barres
    const s2 = c.createBufferSource(); s2.buffer = b; s2.loop = true; s2.playbackRate.value = 0.7;
    this.sf = c.createBiquadFilter(); this.sf.type = 'bandpass'; this.sf.frequency.value = 900; this.sf.Q.value = 1.4;
    this.sg = c.createGain(); this.sg.gain.value = 0; this.sp = this.pan();
    s2.connect(this.sf).connect(this.sg).connect(this.sp).connect(this.out); s2.start();
  }
  pan() { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 0.9; p.rolloffFactor = 0.8; return p; }
  put(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
  listener(p, f, u) {
    if (!this.ctx) return; if (this.dort) { this.dort = false; this.ctx.resume(); } const l = this.ctx.listener;
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
    else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  tone(dst, f, dur, g, type = 'sine', f1) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), a = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(1e-4, t + dur);
    o.connect(a).connect(dst); o.start(t); o.stop(t + dur + 0.02);
  }
  burst(dst, f, q, dur, g, type = 'bandpass', delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain();
    s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.0015); a.gain.exponentialRampToValueAtTime(1e-4, t + dur);
    s.connect(b).connect(a).connect(dst); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  hit(k, v, pos) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime; const l = this.last[k] || (this.last[k] = { t: -9, v: 0 }), e = t - l.t; if (e < 0.035 || e < 0.14 && v < l.v * 1.25) return; l.t = t; l.v = v; // rebonds serrés : seul un choc plus fort repasse
    const g = Math.min(1, Math.pow(v / 5, 0.75)), p = this.pan(), r = 0.94 + Math.random() * 0.12; this.put(p, pos); p.connect(this.out);
    if (k === 'foot' && this.jouer('frappe', p, 1.1 * g, r)) { }
    else if (k === 'foot') { this.burst(p, 2300 * r, 1.2, 0.028, 1.1 * g); this.tone(p, 760 * r, 0.05, 0.42 * g, 'triangle', 520); this.tone(p, 1710 * r, 0.09, 0.09 * g); }
    else if (k === 'wall') { this.tone(p, 310 * r, 0.075, 0.8 * g, 'triangle', 190); this.burst(p, 1100, 0.8, 0.03, 0.7 * g); }
    else if (k === 'floor') { if (v > 0.35) this.burst(p, 420, 0.8, 0.04, 0.5 * g); }
    else if (k === 'post' || k === 'rod') { for (const [f, a] of [[1180, 0.22], [2470, 0.15], [3890, 0.08]]) this.tone(p, f * r, 0.28, a * g); this.burst(p, 2600, 1, 0.02, 0.6 * g); }
    else if (k === 'plate') { for (const [f, a, d] of [[210, 0.6, 0.22], [545, 0.34, 0.30], [1240, 0.2, 0.22], [2210, 0.1, 0.16]]) this.tone(p, f * r, d, a * (0.35 + g)); this.burst(p, 900, 0.5, 0.06, 0.9 * (0.3 + g)); }
    else if (k === 'chute') { this.tone(p, 150 * r, 0.12, 0.9 * Math.min(1, 0.3 + g), 'triangle', 92); this.burst(p, 520, 0.7, 0.06, 0.7 * Math.min(1, 0.3 + g)); } // bois creux
    else if (k === 'bumper') { this.tone(p, 130 * r, 0.07, 0.5 * Math.min(1, v), 'sine', 85); this.burst(p, 1500, 1.5, 0.05, 0.28 * Math.min(1, v)); }
    setTimeout(() => p.disconnect(), 700);
  }
  chute(pos) { // la balle descend dans le meuble
    if (!this.ctx || !this.on) return; const p = this.pan(); this.put(p, pos); p.connect(this.out);
    if (!this.jouer('hockey-but', p) && !this.jouer('but', p, 1, 0.96 + Math.random() * 0.08)) for (let i = 0; i < 9; i++) this.burst(p, 240 + 40 * (i % 3), 2, 0.09, 0.5 - i * 0.04, 'bandpass', 0.12 + i * 0.085);
    setTimeout(() => p.disconnect(), 1600);
  }
  slow(kind) { // accents du ralenti
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, o = this.out;
    if (kind === 'souffle') { const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.6); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(0.16, t + 0.45); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.75); s.connect(f).connect(a).connect(o); s.start(t); s.stop(t + 0.8); }
    else if (kind === 'tir') { this.tone(o, 105, 0.7, 0.6, 'sine', 38); this.burst(o, 700, 0.6, 0.12, 0.45); }
    else { this.tone(o, 82, 1.3, 0.7, 'sine', 30); for (const [f, a] of [[196, 0.16], [294, 0.11], [392, 0.08]]) this.tone(o, f, 1.5, a, 'triangle'); }
  }
  jingle(win) { if (!this.ctx || !this.on || this.jouer(Verdict.musique(this, win ? 'hockey-gagne' : 'hockey-perdu'), this.out, 0.8)) return; (win ? [392, 494, 587, 784] : [392, 349, 311, 262]).forEach((f, i) => setTimeout(() => this.tone(this.out, f, 0.35, 0.16, 'triangle'), i * 130)); }
  tick(hi) { if (this.ctx && this.on) this.tone(this.out, hi ? 1320 : 880, 0.06, 0.08, 'triangle'); }
  frame(speed, onFloor, pos, slide, spos) {
    if (!this.ctx) return; const t = this.ctx.currentTime, on = this.on ? 1 : 0;
    this.rg.gain.setTargetAtTime(on * (onFloor ? Math.min(0.34, speed * 0.11) : 0), t, 0.07);
    this.rf.frequency.setTargetAtTime(230 + Math.min(1500, speed * 330), t, 0.09); this.put(this.rp, pos);
    this.sg.gain.setTargetAtTime(on * Math.min(0.10, slide * 0.045), t, 0.07); this.put(this.sp, spos);
  }
}

/* L'ambiance du bistrot : brouhaha, verres, percolateur, et la salle qui réagit. Tout est synthétisé. */
class Ambiance {
  constructor(snd) { this.snd = snd; this.want = false; this.next = 3; this.perco = 25; }
  async prepare() { // le brouhaha est calculé à part, une seule fois, sans gêner l'image
    if (this.started || !this.snd.ctx || !window.OfflineAudioContext) return; this.started = true; await this.snd.charge; const vrai = this.snd.e.bistrot; if (vrai) return this.poser(vrai);
    const c = this.snd.ctx, sr = 24000, D = 15, X = 1.5, o = new OfflineAudioContext(1, sr * (D + X), sr), R = (a, b) => a + Math.random() * (b - a), bus = o.createGain(), lp = o.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2100; bus.connect(lp);
    const ir = o.createBuffer(1, sr * 0.7, sr), q = ir.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-i / sr * 7); const salle = o.createConvolver(), sec = o.createGain(), mou = o.createGain(); salle.buffer = ir; sec.gain.value = 0.45; mou.gain.value = 0.8; lp.connect(sec).connect(o.destination); lp.connect(salle).connect(mou).connect(o.destination);
    const VOY = [[730, 1090], [570, 840], [300, 870], [530, 1840], [270, 2100], [440, 1020], [600, 1500]];
    for (let v = 0; v < 13; v++) {
      const s = o.createOscillator(), g = o.createGain(), f1 = o.createBiquadFilter(), f2 = o.createBiquadFilter(), g2 = o.createGain(), out = o.createGain(), f0 = v % 2 ? R(165, 225) : R(92, 135); s.type = 'sawtooth'; f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 8; g2.gain.value = 0.5; out.gain.value = R(0.35, 1); g.gain.value = 0;
      s.connect(g); g.connect(f1).connect(out); g.connect(f2).connect(g2).connect(out); out.connect(bus);
      for (let t = R(0, 1.5); t < D + X;) { const n = 3 + Math.floor(R(0, 11)), hum = R(0.9, 1.2); for (let i = 0; i < n && t < D + X; i++) { const d = R(0.10, 0.24), w = VOY[Math.floor(R(0, VOY.length))]; s.frequency.setTargetAtTime(f0 * hum * R(0.88, 1.16) * (1 - 0.12 * i / n), t, 0.04); f1.frequency.setTargetAtTime(w[0], t, 0.025); f2.frequency.setTargetAtTime(w[1], t, 0.025); g.gain.setTargetAtTime(R(0.4, 1), t, 0.02); g.gain.setTargetAtTime(0.03, t + d * 0.7, 0.03); t += d; } g.gain.setTargetAtTime(0, t, 0.05); t += R(0.3, 1.9); }
      s.start(0);
    }
    const src = await o.startRendering(), a = src.getChannelData(0), n = sr * D, b = c.createBuffer(1, n, sr), d = b.getChannelData(0), m = sr * X; let e = 0;
    for (let i = 0; i < n; i++) { d[i] = i < m ? a[i] * Math.sin(i / m * 1.5708) + a[n + i] * Math.cos(i / m * 1.5708) : a[i]; e += d[i] * d[i]; } const k = 0.1 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= k; // boucle sans couture, niveau fixe
    this.poser(b);
  }
  poser(b) {
    const c = this.snd.ctx; this.g = c.createGain(); if (b === this.snd.e.bistrot) { const d = b.getChannelData(0); let e = 0; for (let i = 0; i < d.length; i += 4) e += d[i] * d[i]; const k = 0.1 / Math.sqrt(e * 4 / d.length); for (let i = 0; i < d.length; i++) d[i] *= k; } this.g.gain.value = 0; this.g.connect(this.snd.out);
    for (const [x, z, off, r] of [[-2.6, -2.2, 0, 1], [2.8, 1.4, 6.5, 0.97]]) { const l = c.createBufferSource(), p = this.snd.pan(); l.buffer = b; l.loop = true; l.playbackRate.value = r; p.rolloffFactor = 0.3; this.snd.put(p, { x, y: 1.3, z }); l.connect(p).connect(this.g); l.start(0, off); }
  }
  frame(dt, want) {
    if (!this.snd.ctx) return; if (want && !this.started) this.prepare(); if (!this.g) return;
    const t = this.snd.ctx.currentTime; if (want !== this.want) { this.want = want; this.g.gain.setTargetAtTime(want ? 0.12 : 0, t, want ? 1.2 : 0.3); }
    if (!want) return;
    if ((this.next -= dt) < 0) { this.next = 3 + Math.random() * 9; this.verre(); }
    if ((this.perco -= dt) < 0) { this.perco = 45 + Math.random() * 60; this.vapeur(); }
  }
  coin(ms = 2500) { const p = this.snd.pan(), a = Math.random() * 6.28; p.rolloffFactor = 0.4; this.snd.put(p, { x: Math.cos(a) * 2.8, y: 1.1, z: Math.sin(a) * 2.8 }); p.connect(this.snd.out); setTimeout(() => p.disconnect(), ms); return p; }
  verre() { // deux verres qui trinquent, ou une tasse sur sa soucoupe
    const s = this.snd, p = this.coin(), tasse = Math.random() < 0.45, f = tasse ? 1500 + Math.random() * 500 : 2500 + Math.random() * 1100, n = tasse ? 2 : 1 + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) setTimeout(() => { for (const [m, a, d] of tasse ? [[1, 0.05, 0.12], [2.6, 0.03, 0.08]] : [[1, 0.035, 0.7], [2.32, 0.022, 0.45], [4.1, 0.010, 0.25]]) s.tone(p, f * m * (1 + i * 0.03), d, a); s.burst(p, tasse ? 2600 : 5200, 1.2, 0.02, 0.05); }, i * 95);
  }
  vapeur() { const s = this.snd, p = this.coin(3500), c = s.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); n.buffer = s.noise; n.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(3800, t); f.frequency.linearRampToValueAtTime(5200, t + 2); f.Q.value = 0.8; a.gain.setValueAtTime(1e-4, t); a.gain.exponentialRampToValueAtTime(0.035, t + 0.5); a.gain.setValueAtTime(0.035, t + 1.5); a.gain.exponentialRampToValueAtTime(1e-4, t + 2.4); n.connect(f).connect(a).connect(p); n.start(t); n.stop(t + 2.5); }
  verdict(me) { // fin de partie : la salle réagit selon le match
    if (!this.want || !this.g) return; if (!Verdict.salle(Verdict.par(this.snd, () => this.coin(6000))) && me) this.salle('victoire');
  }
  salle(kind) { // la salle réagit : but, but encaissé, gamelle, victoire
    if (!this.want || !this.g) return; if (kind === 'contre' && this.snd.jouer('contre', this.coin(4000), 0.8, 0.97 + Math.random() * 0.06)) return;
    if ((kind === 'but' || kind === 'victoire') && this.snd.e.joie) { this.snd.jouer('joie', this.coin(4000), kind === 'but' ? 0.7 : 1, 0.97 + Math.random() * 0.06); if (kind === 'victoire') setTimeout(() => this.snd.jouer('joie', this.coin(4000), 0.9, 0.92), 900); return; }
    const s = this.snd, c = s.ctx, t = c.currentTime + 0.12, R = (a, b) => a + Math.random() * (b - a);
    const [f1, f2, haut, bas, dur, vol] = { but: [680, 1080, 1.35, 1.05, 0.95, 0.24], contre: [480, 860, 1.0, 0.78, 0.8, 0.13], gamelle: [330, 800, 0.92, 1.3, 0.85, 0.22], victoire: [700, 1120, 1.3, 1.45, 1.6, 0.26] }[kind];
    for (let i = 0; i < 9; i++) { const o = c.createOscillator(), a = c.createGain(), b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(), p = this.coin(3500), f = (i % 2 ? R(170, 230) : R(105, 150)), t0 = t + R(0, 0.22), d = dur * R(0.75, 1.15); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * haut, t0); o.frequency.linearRampToValueAtTime(f * bas, t0 + d); b1.type = b2.type = 'bandpass'; b1.frequency.value = f1 * R(0.92, 1.08); b2.frequency.value = f2 * R(0.92, 1.08); b1.Q.value = 4; b2.Q.value = 6; a.gain.setValueAtTime(1e-4, t0); a.gain.exponentialRampToValueAtTime(vol, t0 + 0.10); a.gain.setValueAtTime(vol, t0 + d * 0.5); a.gain.exponentialRampToValueAtTime(1e-4, t0 + d); o.connect(b1).connect(a); o.connect(b2).connect(a); a.connect(p); o.start(t0); o.stop(t0 + d + 0.05); }
    const claps = kind === 'victoire' ? 70 : kind === 'but' ? 16 : 0; if (claps) { const p = this.coin(5000), q = this.coin(5000); for (let i = 0; i < claps; i++) s.burst(i % 2 ? p : q, R(1000, 2100), 1.3, 0.035, R(0.12, 0.30), 'bandpass', 0.35 + R(0, kind === 'victoire' ? 3 : 1.1)); }
  }
}

