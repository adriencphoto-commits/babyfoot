/* ============================================================
   FINALE : la fin de partie jouée par les vrais objets du jeu, sans rien
   dessiner par-dessus. FINALE.jouer(gagne, suite) lance la scène, puis suite().
   Toucher l'écran, ou A au casque, passe à la suite. Le reste du fichier est
   propre à ce jeu : preparer() place les acteurs, bouger() les anime.
   ============================================================ */
const FINALE = {
  on: false, t: 0, p: new BABYLON.Vector3(), c: new BABYLON.Vector3(),
  calme: matchMedia('(prefers-reduced-motion:reduce)'),
  jouer(gagne, suite) {
    this.arreter(); if (this.calme.matches || state !== 'jeu') return suite(); this.gagne = gagne; this.suite = suite; this.t = 0; this.duree = this.preparer(gagne); if (!this.duree) return suite();
    this.on = true; this.vu = null; this.sons = new Set(); if (!xrOn) document.body.classList.add('finale');
  },
  une(cle, f) { if (this.sons.has(cle)) return; this.sons.add(cle); f(); }, // un bruit une seule fois
  passer() { if (!this.on) return; const f = this.suite; this.arreter(); if (f) f(); },
  maj(dt) { if (!this.on) return; if (state !== 'jeu') return this.arreter(); this.t += dt; if (this.t > this.duree || xrOn && this.t > 0.6 && hands.some(h => h.ok && h.aDown)) return this.passer(); this.bouger(this.t, dt); },
  camera(cam, dt) { if (!this.vu) this.vu = { p: cam.position.clone(), c: this.c.clone(), d: 0 }; const v = this.vu; v.d = Math.min(1, v.d + dt * 1.1); const k = 1 - Math.exp(-dt * (1.5 + 4 * v.d)); BABYLON.Vector3.LerpToRef(v.p, this.p, k, v.p); BABYLON.Vector3.LerpToRef(v.c, this.c, k, v.c); cam.position.copyFrom(v.p); cam.setTarget(v.c); cam.fov += (0.8 - cam.fov) * k; },
  arreter() { if (!this.on) return; this.on = false; this.suite = null; document.body.classList.remove('finale'); this.ranger(); },
  // outils
  doux: (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); },
  arc: k => k > 0 && k < 1 ? 4 * k * (1 - k) : 0,
  // tourne un objet posé debout : penché de « pente » vers « dir », après « lacet » autour de son axe
  tourner(n, dir, pente, lacet = 0) { const B = BABYLON, q = n.rotationQuaternion || (n.rotationQuaternion = new B.Quaternion()), a = this._a || (this._a = new B.Vector3()), q1 = this._q1 || (this._q1 = new B.Quaternion()), q2 = this._q2 || (this._q2 = new B.Quaternion()); a.set(Math.sin(dir), 0, -Math.cos(dir)); B.Quaternion.RotationAxisToRef(a, pente, q1); B.Quaternion.RotationAxisToRef(B.Vector3.UpReadOnly, lacet, q2); q1.multiplyToRef(q2, q); return q1; },
};
// Gagné : la soufflerie s'emballe, les palets décollent et tournent autour de notre poussoir. Perdu : le palet roule sur la tranche, tourne autour de lui et se couche.
Object.assign(FINALE, {
  preparer(gagne) {
    this.L = []; const n = gagne ? 12 : 1; for (let i = 0; i < n; i++) { const m = table.pk.clone('finale' + i, table.top); m.setEnabled(false); m.rotationQuaternion = new BABYLON.Quaternion(); for (const c of m.getChildMeshes()) if (/tranche/.test(c.name)) table.sg.addShadowCaster(c); this.L.push({ m, i, x: 0, y: 0, z: 0 }); }
    this.m0 = [0, 1].map(i => ({ x: sim.mal[i].x, z: sim.mal[i].z })); return gagne ? 7.0 : 7.2;
  },
  poser(b, x, y, z, dir = 0, pente = 0, lacet = 0) { // y : hauteur du dessous ; le palet pivote autour de son centre
    b.m.setEnabled(true); this.tourner(b.m, dir, pente, lacet); const h = T.puckH / 2, s = Math.sin(pente) * h, c = Math.cos(pente) * h; b.m.position.set(x - Math.cos(dir) * s, y + h - c, z - Math.sin(dir) * s); b.x = x; b.y = y; b.z = z;
    for (const o of b.m.getChildMeshes()) if (/ombre/.test(o.name)) o.setEnabled(y < 0.02 && Math.abs(pente) < 0.3);
  },
  poussoir(i, x, z, y = 0, dir = 0, pente = 0, lacet = 0) { const g = table.mal[i].g, r = T.malR; this.tourner(g, dir, pente, lacet); const k = r * (1 - Math.cos(pente)); g.position.set(x + Math.cos(dir) * k, 0.0006 + y + r * Math.sin(Math.abs(pente)), z + Math.sin(dir) * k); },
  bouger(t, dt) {
    const d = this.doux, hz = T.L / 2, port = innerWidth < innerHeight, [A, B] = this.m0; table.pk.setEnabled(false);
    if (this.gagne) {
      const n = this.L.length, monte = 2.6, chute = 6.0, souffle = d(monte - 0.5, monte + 0.4, t) * (1 - d(chute - 0.2, chute, t)), R = 0.255, k = d(0.1, 1.0, t), tour = 1.1 * t + 1.6 * Math.max(0, t - monte); this.air = 1 + 2.6 * souffle; if (t > monte - 0.4) this.une('air', () => { snd.hit('pose', 2, V(0, 0, 0)); pulseAll(0.25, 400); });
      for (const b of this.L) {
        const t0 = 0.35 + b.i * 0.15, w = t - t0; if (w < 0) continue; const a = tour + b.i * 6.2832 / n, e = 1 - Math.pow(1 - Math.min(1, w / 1.0), 3), xs = (b.i % 2 ? 1 : -1) * 0.06, zs = -hz + 0.05, cx = Math.cos(a) * R, cz = Math.sin(a) * R; this.une('tir' + b.i, () => snd.hit('frappe', 1.6, V(xs, 0, zs)));
        let x = xs + (cx - xs) * e, z = zs + (cz - zs) * e, y = 0, pen = 0, dir = a; const s = souffle * d(monte + b.i * 0.05, monte + 1.0 + b.i * 0.05, t); if (s > 0) { y = s * (0.115 + 0.060 * Math.sin(a * 2 - t * 2.4)); pen = s * 0.42 * Math.cos(a * 2 - t * 2.4); dir = a + 1.5708; }
        const c = t - chute - b.i * 0.045; if (c > 0) { const y0 = b.y0 === undefined ? (b.y0 = b.y) : b.y0, tf = Math.sqrt(2 * y0 / 6); if (c < tf) y = y0 - 3 * c * c; else { const q = c - tf; y = 0.018 * this.arc(q / 0.16) + 0.006 * this.arc((q - 0.16) / 0.10); pen = 0.18 * Math.exp(-q * 9) * Math.abs(Math.sin(q * 24)); this.une('pose' + b.i, () => snd.hit(b.i % 3 ? 'bande' : 'frappe', 0.9 + b.i * 0.05, V(x, 0, z))); } }
        this.poser(b, x, y, z, dir, pen, t * 5 + b.i);
      }
      const danse = Math.max(0, t - 1.0), saut = 0.05 * Math.abs(Math.sin(danse * 4.4)) * (danse > 0 ? 1 : 0) * (1 - 0.5 * d(6.5, 7, t)); if (danse > 0 && Math.floor(danse * 4.4 / Math.PI) !== this.pas) { this.pas = Math.floor(danse * 4.4 / Math.PI); if (this.pas) snd.hit('pose', 1.5, V(0, 0, 0)); }
      this.poussoir(0, A.x * (1 - k), A.z * (1 - k), saut + souffle * 0.03, t * 3, 0.14 * Math.min(1, danse) * (saut > 0.01 ? 1 : 0), t * 2); this.poussoir(1, B.x * (1 - k) + 0.26 * k, B.z * (1 - k) - 0.58 * k, 0, 2.6, 0);
      const a = 1.5708 - 0.35 + t * 0.13, D = port ? 1.55 : 1.05, h = port ? 0.72 : 0.60; this.c.copyFrom(V(0, 0.05, 0.02)); this.p.copyFrom(V(Math.cos(a) * Math.cos(h) * D, 0.05 + Math.sin(h) * D, Math.sin(a) * Math.cos(h) * D)); return;
    }
    this.air = 1 - 0.85 * d(0, 1.5, t); const b = this.L[0], r = T.puckR, mx = 0, mz = 0.30, k = d(0, 0.8, t), W = 4.3, w = t - 0.5, r0 = T.puckR + T.malR + 0.030, lieu = u => { const R = r0 + 0.66 * Math.pow(1 - u, 4.2), a = -1.5708 - 0.25 + 6.2832 * 1.85 * Math.pow(u, 1.25); return [mx + Math.cos(a) * R, mz + Math.sin(a) * R]; };
    if (w > 0) {
      const u = Math.min(1, w / W), v = 1 - Math.pow(1 - u, 1.35), [x, z] = lieu(v), [x1, z1] = lieu(Math.min(1, v + 0.004)), [x2, z2] = lieu(Math.max(0, v - 0.004)), cap = Math.atan2(z1 - z2, x1 - x2), L = (b.L = (b.L || 0) + (b.px === undefined ? 0 : Math.hypot(x - b.px, z - b.pz))); b.px = x; b.pz = z; const lent = d(0.55, 1, u), f = w - W; let pen = 1.5708 - 0.10 - 0.42 * lent - 0.10 * Math.sin(w * 11) * lent, dir = cap + 1.5708, y;
      if (f > 0) { const q = Math.min(1, f / 1.0); pen *= 1 - q * q; dir += 9 * f * (1 + 2.2 * q) * (q < 1 ? 1 : 0); if (q < 1) { const n = Math.floor(f * f * 16); this.une('coin' + n, () => snd.hit('pose', 0.8 + q, V(x, 0, z))); } else { pen = 0; this.une('couche', () => snd.hit('bande', 0.5, V(x, 0, z))); } }
      y = r * Math.sin(pen) + T.puckH / 2 * Math.cos(pen) - T.puckH / 2; this.poser(b, x, y, z, dir, pen, L / r); if (w < W && Math.floor(w * 5) % 2 === 0) this.une('roule' + Math.floor(w * 5), () => snd.hit('pose', 0.45, V(x, 0, z))); b.fx = x; b.fz = z;
    }
    // notre poussoir le suit des yeux, puis se penche dessus ; celui d'en face tape deux fois sur la table
    const g = w - W - 1.15, reg = b.fx === undefined ? -1.5708 : Math.atan2(b.fz - mz, b.fx - mx), pen = w > 0 ? 0.05 + 0.10 * d(0.5, 2, w) + 0.30 * d(0, 0.6, g) - 0.16 * d(1.1, 1.3, g) + 0.12 * d(1.5, 1.8, g) : 0; this.poussoir(0, A.x + (mx - A.x) * k, A.z + (mz - A.z) * k, 0, reg, pen);
    const c = (t - 5.9) / 0.26, n = Math.floor(c), tape = c > 0 && n < 4 && n % 2 === 0 ? 0.045 * this.arc(c - n) : 0; if (c > 0 && n < 4 && n % 2 === 1) this.une('tape' + n, () => snd.hit('pose', 1.8, V(0, 0, -0.52))); this.poussoir(1, B.x * (1 - k), B.z * (1 - k) - 0.52 * k, tape, 0, 0);
    const q = d(0.5, W, w), D = (port ? 1.45 : 1.05) - 0.45 * q, h = 0.78 - 0.16 * q, a = 1.5708 + 0.35 - 0.06 * t; this.c.copyFrom(V(0, 0.02, 0.10 + 0.20 * q)); this.p.copyFrom(V(Math.cos(a) * Math.cos(h) * D, 0.02 + Math.sin(h) * D, 0.10 + 0.20 * q + Math.sin(a) * Math.cos(h) * D));
  },
  ranger() { this.pas = -1; for (const b of this.L) { for (const c of b.m.getChildMeshes()) table.sg.removeShadowCaster(c); b.m.dispose(); } this.L = []; for (const q of table.mal) { q.g.rotationQuaternion = null; q.g.rotation.set(0, 0, 0); } },
});
