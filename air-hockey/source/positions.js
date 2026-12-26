
  /* ---------- messages sûrs : règles, score, engagement ---------- */
  setReady(v) { if (v !== this.ready) { this.ready = v; this.tell({ k: 'pret', v }); } }
  get live() { return this.on && this.ready && this.peerReady && performance.now() - this.rAt < 1200; } // les deux joueurs sont devant la table et la liaison est vivante
  hear(m) {
    const M = this.match, S = this.sim;
    if (m.k === 'pret') { this.peerReady = !!m.v; this.onEvent('pret', this.peerReady); }
    else if (m.k === 'mic' || m.k === 'rtc' || m.k === 'moi') this.onVoice(m);
    else if (m.k === 'raz') { if (this.host) this.begin(); }
    else if (this.host) { if (m.k === 'but' && M.state === 'play') { S.off(); this.waitFoe = false; M.score1(0, num(m.how, 0, 3) | 0); } }
    else if (m.k === 'regles') { for (const k in REGLES) if (m.o && REGLES[k].includes(m.o[k])) M.opt[k] = m.o[k]; this.onChange(); }
    else if (m.k === 'service') { S.setPuck(-num(m.x, -0.4, 0.4), -num(m.z, -0.7, 0.7)); M.state = 'play'; this.waitFoe = false; this.epoch = num(m.e, 0, 1e9); this.owner = false; this.hist.length = 0; M.on('serve', m.team === 0 ? 1 : 0); }
    else if (m.k === 'evt') {
      const t = m.team === 0 ? 1 : 0; M.score = [num(m.s && m.s[1], 0, 99), num(m.s && m.s[0], 0, 99)]; if (!['start', 'goal', 'sept', 'dead', 'over', 'pose'].includes(m.e)) return;
      if (m.e === 'pose') M.place(t); else { S.off(); M.state = m.e === 'over' ? 'over' : 'attente'; } M.on(m.e, t, num(m.how, 0, 3) | 0);
    }
  }
  begin() { this.match.start(); }
  relay(e, team, how) { // l'hôte raconte à l'invité ce qu'il décide
    if (!this.on || !this.host) return;
    if (e === 'serve') { const p = this.sim.puck; this.epoch = Math.max(this.epoch, this.seen) + 10; this.owner = true; this.hist.length = 0; this.waitFoe = false; this.tell({ k: 'service', e: this.epoch, team, x: p.x, z: p.z }); }
    else this.tell({ k: 'evt', e, team, how, s: this.match.score });
  }
  claim(team, how) { // un but est validé par celui qui l'encaisse. Rend vrai si l'hôte l'applique tout de suite.
    if (team === 0) { this.waitFoe = performance.now() + 500 + this.ping * 1000; return false; }
    if (this.host) return true; this.tell({ k: 'but', how }); this.match.state = 'attente'; return false;
  }

  /* ---------- positions, à chaque image : le palet appartient à celui chez qui il se trouve ---------- */
  send() {
    const f = this.fast; if (!this.on || !f || f.readyState !== 'open' || f.bufferedAmount > 20000) return;
    const p = this.buf || (this.buf = new Float64Array(PK)), b = this.sim.puck, m = this.sim.mal[0], now = performance.now() / 1000;
    p[0] = ++this.seq; p[1] = now; p[2] = this.rt ? this.rt + (now - this.rAt / 1000) : 0; p[3] = this.epoch; p[4] = this.owner ? 1 : 0; p[5] = b.on ? 1 : 0; p[6] = b.x; p[7] = b.z; p[8] = b.vx; p[9] = b.vz; p[10] = b.w; p[11] = b.a; p[12] = m.x; p[13] = m.z; p[14] = this.sim.touch.bandes; p[15] = this.sim.touch.team;
    const h = this.av.head; p[25] = h ? 1 : 0; if (h) for (let i = 0; i < 7; i++) p[26 + i] = h[i];
    this.av.hands.forEach((q, i) => { const o = 33 + i * 9; p[o] = q.k; for (let j = 0; j < 7; j++) p[o + 2 + j] = q.p ? q.p[j] : 0; }); try { f.send(p.buffer); } catch (e) { }
  }
  receive(p) {
    if (p[0] <= this.rseq) return; for (let i = 0; i < PK; i++) if (!Number.isFinite(p[i])) return;
    const S = this.sim, b = S.puck, ms = performance.now(), now = ms / 1000, m = S.mal[1]; this.rseq = p[0]; const gap = clamp(p[1] - this.rt, 0.006, 0.12); this.gap += (gap - this.gap) * 0.15; this.rt = p[1]; this.rAt = this.last = ms; if (p[2]) this.ping += (clamp(now - p[2], 0, 2) - this.ping) * 0.1;
    this.de = [m.x, m.z]; this.vers = [-num(p[12], -1, 1), -num(p[13], -1, 1)]; this.peer3d = p; this.seen = Math.max(this.seen, p[3]);
    if (this.match.state !== 'play' || !p[4] || p[3] < this.epoch || p[3] === this.epoch && this.owner && this.host) return;
    if (this.owner) { this.owner = false; this.lost = now; } this.epoch = p[3];
    if (this.waitFoe) { if (ms < this.waitFoe) return; this.waitFoe = false; if (!p[5]) return; b.on = true; S.scored = null; S.chute = null; } // il l'a arrêté chez lui : le palet revient
    if (!p[5] || !b.on) return; const age = clamp(this.ping / 2, 0, 0.08), vx = -num(p[8], -9, 9), vz = -num(p[9], -9, 9), o = { x: -num(p[6], -1, 1), z: -num(p[7], -1, 1) }; o.x += vx * age; o.z += vz * age; if (Math.abs(o.z) < T.L / 2 - T.puckR) S.bord(o, T.puckR, false);
    const dx = o.x - b.x, dz = o.z - b.z, e = Math.hypot(dx, dz), k = e < 0.02 ? 0.35 : 1; b.x += dx * k; b.z += dz * k; b.vx = vx; b.vz = vz; b.w = num(p[10], -300, 300); S.touch.bandes = num(p[14], 0, 99) | 0; if (p[15] === 0 || p[15] === 1) S.touch.team = 1 - p[15];
    if (e < 0.30) { this.off.x -= dx * k; this.off.z -= dz * k; } else this.off.x = this.off.z = 0; // glissement visuel au lieu d'un saut
  }
  before(dt = 0.014) { // poussoir d'en face : trajet réparti entre deux envois
    if (!this.vers) return; const k = clamp(((performance.now() - this.rAt) / 1000 + dt) / this.gap, 0, 1), m = this.sim.mal[1]; m.tx = this.de[0] + (this.vers[0] - this.de[0]) * k; m.tz = this.de[1] + (this.vers[1] - this.de[1]) * k;
  }
  after(dt) { const o = this.off, q = Math.exp(-dt * 16); o.x *= q; o.z *= q; }
  take() { // le palet entre dans mon camp, ou je viens de le toucher : il est à moi
    const S = this.sim, b = S.puck; if (!b.on || this.owner || this.waitFoe || this.match.state !== 'play') return; if (b.z > 0.004 || S.time - S.touch.byTeam[0] < 0.004) { this.owner = true; this.epoch = Math.max(this.epoch, this.seen) + 1; }
  }
}
