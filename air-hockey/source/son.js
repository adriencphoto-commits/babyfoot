/* Les bruits propres à l'air hockey : soufflerie, glisse, chocs de résine et de laiton. */
class SonHockey extends Sound {
  init() {
    const neuf = !this.ctx; super.init(); if (!neuf || !this.ctx) return; const c = this.ctx;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = this.air = c.createGain(), p = this.airP = this.pan(), o = c.createOscillator(), og = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0; o.type = 'triangle'; o.frequency.value = 98; og.gain.value = 0.10; s.connect(f).connect(g); o.connect(og).connect(g); g.connect(p).connect(this.out); s.start(); o.start();
    this.charge.then(() => { const b = this.e['hockey-air']; if (!b) return; const v = c.createBufferSource(); v.buffer = b; v.loop = true; v.connect(g); v.start(); s.stop(); o.stop(); }); // la vraie soufflerie remplace le bruit filtré
  }
  hit(k, v, pos) {
    if (!this.ctx || !this.on) return; const t = this.ctx.currentTime, l = this.last[k] || (this.last[k] = { t: -9, v: 0 }), e = t - l.t; if (e < 0.03 || e < 0.10 && v < l.v * 1.25) return; l.t = t; l.v = v;
    const g = Math.min(1, Math.pow(v / 5, 0.8)), p = this.pan(), r = 0.95 + Math.random() * 0.1; this.put(p, pos); p.connect(this.out);
    if ((k === 'frappe' || k === 'bande') && this.jouer('hockey-' + k, p, 1.1 * g, r)) { }
    else if (k === 'frappe') { this.tone(p, 1240 * r, 0.045, 0.62 * g, 'triangle', 830); this.tone(p, 2950 * r, 0.03, 0.20 * g); this.burst(p, 3400 * r, 0.9, 0.016, 1.0 * g); this.tone(p, 330 * r, 0.05, 0.35 * g, 'sine', 210); }
    else if (k === 'bande') { this.tone(p, 720 * r, 0.06, 0.42 * g, 'triangle', 520); for (const [q, a] of [[1870, 0.13], [3310, 0.07]]) this.tone(p, q * r, 0.16, a * g); this.burst(p, 2100, 0.9, 0.018, 0.6 * g); }
    else if (k === 'pose') { this.tone(p, 980 * r, 0.05, 0.22, 'triangle', 700); this.burst(p, 2600, 1, 0.015, 0.25); }
    else { this.tone(p, 190, 0.12, 0.35, 'triangle', 110); }
    setTimeout(() => p.disconnect(), 700);
  }
  souffle(on, pos, k = 1) { if (!this.air) return; this.put(this.airP, pos); this.air.gain.setTargetAtTime(this.on && on ? 0.045 * k : 0, this.ctx.currentTime, on ? 0.6 : 0.35); }
}
