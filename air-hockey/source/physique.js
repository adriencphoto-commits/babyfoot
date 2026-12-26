/* ============================================================
   PHYSIQUE : un palet sur coussin d'air et deux poussoirs, pas de 1 ms.
   Tout se passe à plat. Repère table : x = largeur, z = longueur.
   Le joueur (équipe 0) est du côté +z et attaque vers -z.
   ============================================================ */
const T = {
  L: 1.60, W: 0.84, coin: 0.10,             // plateau et arrondi des coins (m)
  goalHalf: 0.150, slot: 0.018, railH: 0.034, // but, hauteur de la fente, hauteur des bandes
  puckR: 0.035, puckH: 0.008, malR: 0.048,
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// frein de l'air (1/s) et vitesse maximale du palet (m/s)
const ALLURE = { posee: { k: 0.42, max: 3.0 }, normale: { k: 0.22, max: 4.8 }, vive: { k: 0.10, max: 7.5 } };
const PAS = 1 / 1000, V_POUSSOIR = 8;

class Sim {
  constructor() {
    this.puck = { x: 0, z: 0, vx: 0, vz: 0, w: 0, a: 0, on: false };
    this.mal = [0, 1].map(team => ({ team, x: 0, z: (team ? -1 : 1) * 0.58, vx: 0, vz: 0, tx: 0, tz: (team ? -1 : 1) * 0.58 }));
    this.events = []; this.time = 0; this.acc = 0; this.allure = 'normale'; this.scored = null; this.chute = null; this.wait = null; this.vis = null;
    this.fresh();
  }
  fresh() { this.touch = { team: -1, t: -9, bandes: 0, byTeam: [-9, -9] }; this.scored = null; }
  setPuck(x, z, vx = 0, vz = 0) { Object.assign(this.puck, { x, z, vx, vz, w: 0, on: true }); this.wait = null; this.chute = null; this.fresh(); }
  off() { this.puck.on = false; this.scored = null; }
  ev(k, v, x, z, team = -1) { if (this.events.length < 40) this.events.push({ k, v, x, z, team }); }

  // garde un disque de rayon r dans le plateau ; rend la normale touchée, ou rien
  bord(o, r, but) {
    const hx = T.W / 2, hz = T.L / 2, ax = Math.abs(o.x), az = Math.abs(o.z), sx = o.x < 0 ? -1 : 1, sz = o.z < 0 ? -1 : 1, cx = hx - T.coin, cz = hz - T.coin;
    if (ax > cx && az > cz) {
      const dx = ax - cx, dz = az - cz, d = Math.hypot(dx, dz), m = T.coin - r; if (d <= m) return null;
      o.x = sx * (cx + dx / d * m); o.z = sz * (cz + dz / d * m); return [-sx * dx / d, -sz * dz / d];
    }
    if (ax > hx - r) { o.x = sx * (hx - r); return [-sx, 0]; }
    if (az > hz - r) {
      if (but && ax < T.goalHalf) {
        if (az > hz) { if (ax > T.goalHalf - r) { o.x = sx * (T.goalHalf - r); return [-sx, 0]; } return null; } // dans la fente
        const dx = ax - T.goalHalf, dz = az - hz, d = Math.hypot(dx, dz) || 1e-6; if (d >= r) return null;       // coin du but
        o.x = sx * (T.goalHalf + dx / d * r); o.z = sz * (hz + dz / d * r); return [sx * dx / d, sz * dz / d];
      }
      o.z = sz * (hz - r); return [0, -sz];
    }
    return null;
  }
  // rebond du palet sur une surface de normale n qui bouge à (ux, uz) ; e = rebond, mu = accroche
  rebond(nx, nz, e, mu, ux = 0, uz = 0) {
    const p = this.puck, r = T.puckR, rx = p.vx - ux, rz = p.vz - uz, vn = rx * nx + rz * nz; if (vn >= 0) return 0;
    const jn = -(1 + e) * vn, tx = -nz, tz = nx, vt = rx * tx + rz * tz - p.w * r, jt = clamp(-vt / 3, -mu * jn, mu * jn);
    p.vx += jn * nx + jt * tx; p.vz += jn * nz + jt * tz; p.w -= 2 * jt / r; return -vn;
  }
  limite(m, x, z) { // un poussoir reste dans son camp
    const s = m.team ? -1 : 1; m.x = x; m.z = s * z < T.malR ? s * T.malR : z; this.bord(m, T.malR, false);
  }
  sub() {
    const p = this.puck, A = ALLURE[this.allure], h = PAS;
    for (const m of this.mal) { // la main tire le poussoir, à vitesse plafonnée
      const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), v = Math.min(V_POUSSOIR, d / Math.max(h, m.reste)), x0 = m.x, z0 = m.z; m.reste -= h;
      if (d > 1e-7) this.limite(m, m.x + dx / d * v * h, m.z + dz / d * v * h);
      m.vx += ((m.x - x0) / h - m.vx) * 0.12; m.vz += ((m.z - z0) / h - m.vz) * 0.12; // vitesse lissée sur quelques pas : la frappe ne dépend pas du tremblement
    }
    if (!p.on) return;
    let v = Math.hypot(p.vx, p.vz); if (v > 0) { const q = Math.min(A.max, Math.max(0, v * (1 - A.k * h) - 0.012 * h)) / v; p.vx *= q; p.vz *= q; }
    p.w *= 1 - 0.3 * h; p.x += p.vx * h; p.z += p.vz * h; p.a += p.w * h;
    let n = this.bord(p, T.puckR, true);
    if (n) { const q = this.rebond(n[0], n[1], 0.86, 0.10); if (q > 0.05) { this.ev('bande', q, p.x, p.z); if (Math.abs(n[0]) > 0.5) this.touch.bandes++; } }
    if (Math.abs(p.z) > T.L / 2 + T.puckR * 0.8) { // tombé dans la fente
      this.scored = p.z > 0 ? 1 : 0; this.touch.vite = Math.hypot(p.vx, p.vz); this.chute = { x: p.x, z: p.z, vx: p.vx, vz: p.vz, a: p.a, t: 0 }; p.on = false; this.ev('but', this.touch.vite, p.x, p.z); return;
    }
    const R = T.puckR + T.malR;
    for (const m of this.mal) {
      let dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz); if (d >= R) continue; if (d < 1e-5) { dx = 0; dz = m.team ? 1 : -1; d = 1; }
      const nx = dx / d, nz = dz / d; p.x = m.x + nx * R; p.z = m.z + nz * R;
      const q = this.rebond(nx, nz, 0.74, 0.12, m.vx, m.vz); if (q > 0.04) this.ev('frappe', q, p.x, p.z, m.team);
      const B = this.touch; if (B.team !== m.team || q > 0.15) B.bandes = 0; B.team = m.team; B.t = B.byTeam[m.team] = this.time;
      n = this.bord(p, T.puckR, true);
      if (n) { // palet coincé contre la bande : c'est la main qui recule
        this.rebond(n[0], n[1], 0.2, 0.10); const ex = p.x - m.x, ez = p.z - m.z, e = Math.hypot(ex, ez) || 1; if (e < R) { m.x = p.x - ex / e * R; m.z = p.z - ez / e * R; this.limite(m, m.x, m.z); p.vx *= 0.98; p.vz *= 0.98; }
      }
    }
  }
  step(dt, each) {
    this.acc = Math.min(this.acc + dt, 0.1); const n = Math.floor(this.acc / PAS); this.acc -= n * PAS;
    for (const m of this.mal) m.reste = n * PAS;
    for (let i = 0; i < n; i++) { this.time += PAS; this.sub(); if (each && i % 4 === 3) each(PAS * 4); }
    if (each && n % 4) each(PAS * (n % 4)); if (this.chute) this.chute.t += dt; if (this.wait) this.wait.t += dt;
  }
}

/* ============================================================
   RÈGLES : engagement, buts, fin de partie.
   ============================================================ */
const REGLES = { target: [7, 5, 10], ecart: ['non', 'oui'], sept: ['non', 'oui'], allure: ['normale', 'posee', 'vive'] }; // la première valeur est celle d'origine
class Match {
  constructor(sim, opt = {}) {
    this.sim = sim; this.opt = Object.assign(Object.fromEntries(Object.entries(REGLES).map(([k, v]) => [k, v[0]])), opt);
    this.score = [0, 0]; this.state = 'idle'; this.t = 0; this.server = 0; this.garde = 0; this.cote = -1; this.on = () => { };
  }
  start() { this.score = [0, 0]; this.server = Math.random() < 0.5 ? 0 : 1; this.serve(1.4); this.on('start'); }
  stop() { this.state = 'idle'; this.sim.off(); this.sim.chute = this.sim.wait = null; }
  place(team) { this.sim.off(); this.sim.wait = { x: 0, z: (team ? -1 : 1) * 0.26, t: 0, team }; } // le palet est posé devant celui qui engage
  serve(d = 1.0) { this.state = 'serve'; this.t = d; this.posed = false; this.sim.wait = null; this.sim.off(); this.garde = 0; }
  update(dt) {
    const s = this.sim, p = s.puck;
    if (this.state === 'serve') {
      if (!this.posed && this.t <= 0.8) { this.posed = true; this.place(this.server); this.on('pose', this.server); }
      if ((this.t -= dt) <= 0) { s.setPuck(0, (this.server ? -1 : 1) * 0.26); this.state = 'play'; this.garde = 0; this.on('serve', this.server); }
      return;
    }
    if (this.state !== 'play') return;
    if (s.scored !== null) { const t = s.scored; s.scored = null; return this.goal(t); }
    if (this.net && !p.on) { if ((this.gone = (this.gone || 0) + dt) > 4 && this.net.host) this.serve(); return; }
    this.gone = 0; if (this.net && !this.net.host) return;
    const c = p.z > 0 ? 0 : 1; if (c !== this.cote) { this.cote = c; this.garde = 0; } this.garde += dt;
    if (this.opt.sept === 'oui' && this.garde > 7) { this.server = 1 - c; this.on('sept', 1 - c); return this.serve(1.5); }
    this.mort = Math.hypot(p.vx, p.vz) < 0.015 && Math.abs(p.z) < 0.05 ? (this.mort || 0) + dt : 0; if (this.mort > 5) { this.mort = 0; this.on('dead'); return this.serve(1.2); } // arrêté sur la ligne, personne n'y va
    if (this.garde > 12 && c === 1 && !this.net) { this.server = 0; this.on('dead'); this.serve(1.2); } // le bot n'a pas le droit de garder le palet
  }
  get cap() { return this.opt.target + (this.opt.ecart === 'oui' ? 3 : 0); }
  won() { const s = this.score, o = this.opt; for (const t of [0, 1]) if (s[t] >= this.cap || s[t] >= o.target && (o.ecart !== 'oui' || s[t] - s[1 - t] >= 2)) return t; return -1; }
  how(team) { const B = this.sim.touch; return (B.team === team && B.bandes ? 1 : 0) | (B.team === 1 - team && this.sim.time - B.byTeam[team] > 1.2 ? 2 : 0); } // 1 : par la bande, 2 : contre son camp
  goal(team) { const how = this.how(team); if (this.net && !this.net.claim(team, how)) return; this.score1(team, how); } // à deux, celui qui encaisse tranche
  score1(team, how) {
    this.server = 1 - team; this.score[team]++; this.sim.puck.on = false; this.on('goal', team, how); const w = this.won();
    if (w >= 0) { this.state = 'over'; this.on('over', w); } else this.serve(1.7);
  }
}

/* ============================================================
   BOTS : une main, un temps de réaction, un bras limité en vitesse
   et une visée imparfaite. Tout est calculé comme si le bot était
   du côté +z ; g fait le demi-tour.
   ============================================================ */
const LEVELS = [
  { name: 'Débutant', lat: 0.24, v: 0.95, acc: 7, hit: 1.25, noise: 0.13, read: 0.130, think: 0.75, bank: 0.10 },
  { name: 'Habitué', lat: 0.17, v: 1.6, acc: 14, hit: 2.1, noise: 0.075, read: 0.100, think: 0.50, bank: 0.25 },
  { name: 'Patron', lat: 0.11, v: 2.5, acc: 26, hit: 3.2, noise: 0.04, read: 0.070, think: 0.32, bank: 0.38 },
  { name: 'Champion', lat: 0.065, v: 3.8, acc: 45, hit: 4.6, noise: 0.018, read: 0.048, think: 0.18, bank: 0.45 },
];
const STYLES = { // les habitués du bistrot ; avance : distance entre le bot et son but
  neutre: { name: 'Marcel', on: () => ({}) },
  gege: { name: 'Gégé', on: L => ({ hit: L.hit * 1.35, noise: L.noise * 1.6, think: L.think * 0.4, bank: 0, avance: 0.30 }) },
  mado: { name: 'Mado', on: L => ({ lat: L.lat * 0.85, read: L.read * 0.5, v: L.v * 1.1, hit: L.hit * 0.8, think: L.think * 1.5, avance: 0.11 }) },
  nino: { name: 'Nino', on: L => ({ bank: 0.85, noise: L.noise * 0.75, hit: L.hit * 0.95 }) },
  adrien: { name: 'Bro Adrien', on: L => ({ v: L.v * 1.15, hit: L.hit * 1.15, think: L.think * 0.6, bank: 0.3, avance: 0.38 }) },
  andrea: { name: 'Bro Andrea', on: L => ({ lat: L.lat * 0.8, read: L.read * 0.65, bank: 0.55, avance: 0.20, contre: true }) },
};
class Bot {
  constructor(sim, team, level = 1) { this.sim = sim; this.team = team; this.g = team ? -1 : 1; this.hist = []; this.t = 0; this.v = { x: 0, z: 0 }; this.plan = null; this.jx = 0; this.jt = 0; this.err = null; this.setLevel(level); }
  setLevel(l, style = this.style || 'neutre') { this.level = l; this.style = style; this.L = Object.assign({ avance: 0.17 }, LEVELS[l], STYLES[style].on(LEVELS[l])); }
  letGo() { this.plan = null; this.hist.length = 0; this.v.x = this.v.z = 0; }
  static plie(x) { const h = T.W / 2 - T.puckR; let q = (x + h) / (4 * h); q -= Math.floor(q); q *= 4; return q < 2 ? (q - 1) * h : (3 - q) * h; } // trajet replié entre les deux bandes
  see(dt) { // le palet tel que le bot le perçoit : en retard, puis prolongé
    const p = this.sim.puck, g = this.g, H = this.hist; H.push({ t: this.t, x: p.x * g, z: p.z * g, vx: p.vx * g, vz: p.vz * g }); while (H.length > 2 && H[1].t <= this.t - this.L.lat) H.shift();
    const o = H[0], a = this.t - o.t, raw = o.x + o.vx * a, x = Bot.plie(raw); return { x, z: o.z + o.vz * a, vx: Math.abs(raw) > T.W / 2 - T.puckR ? -o.vx : o.vx, vz: o.vz, sp: Math.hypot(o.vx, o.vz) };
  }
  go(x, z, vmax, dt, traverse) { // déplacement limité en vitesse et en accélération ; traverse : on ne freine pas à l'arrivée
    const m = this.sim.mal[this.team], g = this.g, dx = x - m.x * g, dz = z - m.z * g, d = Math.hypot(dx, dz) || 1e-6, w = traverse ? vmax : Math.min(vmax, d * 14, Math.sqrt(2 * this.L.acc * d) * 0.8), V = this.v, a = this.L.acc * (traverse ? 1.8 : 1) * dt;
    let ax = dx / d * w - V.x, az = dz / d * w - V.z; const q = Math.hypot(ax, az); if (q > a) { ax *= a / q; az *= a / q; } V.x += ax; V.z += az; m.tx = m.x + V.x * dt * g; m.tz = m.z + V.z * dt * g;
  }
  viser(p) { // direction de tir : tout droit, ou par une bande
    const L = this.L, bz = -T.L / 2, foe = this.sim.mal[1 - this.team], fx = foe.x * this.g, hx = T.W / 2 - T.puckR; let x = Math.random() < 0.5 ? -0.07 : 0.07; if (Math.abs(fx) > 0.02 && Math.random() < 0.4 + this.level * 0.2) x = fx > 0 ? -0.075 : 0.075; // du côté laissé libre
    let bande = Math.random() < L.bank; if (bande) { const s = Math.random() < 0.5 ? -1 : 1; x = s * 2 * hx - x; if (Math.abs(x - p.x) > 1.5) x = -s * 2 * hx; }
    const a = Math.atan2(x - p.x, -(bz - p.z)) + (Math.random() + Math.random() - 1) * L.noise; return { x: Math.sin(a), z: -Math.cos(a) };
  }
  update(dt) {
    this.t += dt; const S = this.sim, L = this.L, hz = T.L / 2, R = T.puckR + T.malR, m = S.mal[this.team], mx = m.x * this.g, mz = m.z * this.g, home = hz - T.malR - L.avance;
    if ((this.jt -= dt) < 0) { this.jt = 0.3 + Math.random() * 0.6; this.jx = (Math.random() - 0.5) * 0.03; }
    if (!S.puck.on) { this.hist.length = 0; this.plan = null; return this.go(this.jx, home, L.v * 0.5, dt); }
    const p = this.see(dt), P = this.plan;
    // le palet file vers le but : fermer l'angle
    const arrive = p.vz > 0.25 && p.z < hz, dur = p.sp > 1.1 || p.z < 0.05;
    if (!arrive || !dur) this.err = null; else if (this.err === null) this.err = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * L.read; // un jugement par tir
    if (arrive && dur && !(P && P.go)) {
      this.plan = null; const zg = Math.max(hz - T.malR - 0.10, Math.min(home, hz - T.malR - 0.05)), t = Math.max(0, (zg - R * 0.8 - p.z) / p.vz), x = Bot.plie(p.x + p.vx * t) + this.err * Math.min(1.3, 0.65 + 0.10 * p.sp + t * 0.5);
      if (p.z > mz) return this.go(p.x + (p.x > mx ? -0.02 : 0.02), hz - T.malR, L.v, dt);
      if (L.contre && t < 0.16 && Math.abs(x - mx) < 0.04) return this.go(x, zg - 0.2, L.hit * 0.6, dt, true); // contre à la volée
      return this.go(clamp(x, -T.goalHalf - 0.02, T.goalHalf + 0.02), zg, L.v, dt);
    }
    // le palet est chez lui : s'installer derrière, puis frapper
    if (p.z > (p.sp < 0.15 ? -0.03 : 0.015) && p.z < hz) {
      if (!P) { this.plan = { t: 0, wait: L.think * (0.5 + Math.random()), d: this.viser(p), go: false }; return; }
      P.t += dt; let d = P.d; const ar = R + 0.03 + 0.016 * L.hit, serre = p.z > hz - T.puckR - 0.055; // contre sa propre bande : le sortir de côté
      if (serre) { if (!P.s) P.s = Math.abs(p.x) > T.W / 2 - ar - T.malR ? Math.sign(p.x) : mx > p.x ? -1 : 1; d = { x: P.s, z: 0 }; }
      if (P.go) { // traverser le palet
        P.gt += dt; const lead = clamp(Math.hypot(p.x - mx, p.z - mz) / L.hit, 0, 0.2), tx = p.x + p.vx * lead, tz = p.z + p.vz * lead, ec = (tx - mx) * -d.z + (tz - mz) * d.x; if (P.gt > 0.45 || (p.x - mx) * d.x + (p.z - mz) * d.z < -0.01 || p.vz < -L.hit * 0.5) { this.plan = null; return; }
        const lat = clamp(ec * 22, -1.2, 1.2), V = this.v, a = L.acc * 2.2 * dt; let ax = d.x * L.hit - d.z * lat - V.x, az = d.z * L.hit + d.x * lat - V.z; const q = Math.hypot(ax, az); if (q > a) { ax *= a / q; az *= a / q; } V.x += ax; V.z += az; m.tx = m.x + V.x * dt * this.g; m.tz = m.z + V.z * dt * this.g; return; // tout droit à travers, en restant dans l'axe
      }
      let sx = p.x - d.x * ar, sz = p.z - d.z * ar; sx = clamp(sx, -T.W / 2 + T.malR, T.W / 2 - T.malR); sz = Math.min(sz, hz - T.malR);
      const devant = !serre && mz < p.z + 0.02 || serre && Math.abs(sx - mx) > ar && Math.abs(mz - p.z) < R; // il est du mauvais côté : contourner sans pousser vers son but
      if (devant && Math.hypot(p.x - mx, p.z - mz) < R + 0.10) { const s = mx >= p.x ? 1 : -1, q = p.x + s * (R + 0.03), k = Math.abs(q) < T.W / 2 - T.malR ? q : p.x - s * (R + 0.03); return serre ? this.go(sx, p.z - R - 0.03, L.v, dt) : this.go(k, Math.abs(mx - k) < 0.03 ? p.z + 0.1 : mz, L.v, dt); }
      const e = Math.hypot(sx - mx, sz - mz); if ((P.wait -= dt) < 0 && (e < 0.014 || P.t > 2.2)) { P.go = true; P.gt = 0; if (p.sp > 0.4) P.d = this.viser(p); }
      return this.go(sx, sz, L.v, dt);
    }
    this.plan = null; this.go(clamp(p.x * 0.42, -0.13, 0.13) + this.jx, home, L.v * 0.7, dt); // replacement devant le but
  }
}

/* ============================================================
   ENTRAÎNEMENT : dix essais par geste, le palet se replace seul.
   ============================================================ */
const GESTES = {
  parade: { nom: 'Parade', but: 'Dix tirs arrivent sur ton but, de plus en plus vite.', ar: 'Reste à une main de ton but, au milieu, et bouge peu.', ecran: 'Reste devant ton but et bouge peu.' },
  controle: { nom: 'Contrôle', but: 'Arrête le palet dans ton camp, sans le renvoyer.', ar: 'Recule la main au moment du choc pour l’amortir.', ecran: 'Recule au moment du choc pour l’amortir.' },
  coin: { nom: 'Tir précis', but: 'Marque à côté du poussoir qui garde le milieu du but.', ar: 'Frappe droit, derrière le centre du palet.', ecran: 'Frappe droit, derrière le centre du palet.' },
  bande: { nom: 'Tir par la bande', but: 'Marque après un rebond sur un côté.', ar: 'Vise le milieu de la bande, entre le palet et le but.', ecran: 'Vise le milieu de la bande, entre le palet et le but.' },
};
class Atelier {
  constructor(sim) { this.sim = sim; this.on = false; this.best = {}; try { const b = JSON.parse(localStorage.getItem('airhockey-gestes') || '{}'); for (const k in GESTES) this.best[k] = clamp(b[k] | 0, 0, 10); } catch (e) { } this.onResult = this.onDone = this.onStep = () => { }; }
  get d() { return GESTES[this.k]; }
  get ok() { return this.hist.filter(Boolean).length; }
  start(k) { this.k = k; this.on = true; this.over = this.record = false; this.hist = []; this.next(0.9); }
  stop() { this.on = false; this.sim.off(); this.sim.wait = null; const m = this.sim.mal[1]; m.tx = 0; m.tz = -0.58; }
  next(d) { this.t = -d; this.fini = false; this.s = 0; this.sim.off(); this.sim.chute = null; const tir = this.k === 'parade' || this.k === 'controle'; this.x = (Math.random() - 0.5) * (tir ? 0.5 : 0.4); this.z = tir ? -0.5 : 0.36; this.sim.wait = { x: this.x, z: this.z, t: 0, team: tir ? 1 : 0 }; this.onStep(); }
  fin(ok, why) { if (this.fini) return; this.fini = true; this.hist.push(ok); this.t = -9; this.repos = 0.9; this.onResult(ok, why); if (this.hist.length >= 10) { this.over = true; if (this.ok > (this.best[this.k] || 0)) { this.record = true; this.best[this.k] = this.ok; try { localStorage.setItem('airhockey-gestes', JSON.stringify(this.best)); } catch (e) { } } this.onDone(); } }
  before(dt) { // le poussoir d'en face
    const m = this.sim.mal[1], garde = this.k === 'coin' || this.k === 'bande', x = garde ? 0 : this.x, z = garde ? -(T.L / 2 - T.malR - 0.05) : -0.66, q = Math.min(1, dt * 8); m.tx += (x - m.tx) * q; m.tz += (z - m.tz) * q;
  }
  update(dt) {
    if (this.over) return; const S = this.sim, p = S.puck, B = S.touch; if (this.fini) { if ((this.repos -= dt) < 0) this.next(0.6); return; }
    const av = this.t; this.t += dt; if (this.t < 0) return;
    if (av < 0) {
      if (this.k === 'coin' || this.k === 'bande') S.setPuck(this.x, this.z);
      else { const n = this.hist.length, v = this.k === 'parade' ? 1.3 + n * 0.16 : 1.2, hx = T.W / 2 - T.puckR; let x = (Math.random() - 0.5) * 0.18; if (this.k === 'parade' && n >= 5 && n % 2) x = (Math.random() < 0.5 ? -2 : 2) * hx - x; const dx = x - this.x, dz = T.L / 2 - this.z, d = Math.hypot(dx, dz); S.setPuck(this.x, this.z, dx / d * v, dz / d * v); S.ev('frappe', v, this.x, this.z, 1); }
      return;
    }
    const sp = Math.hypot(p.vx, p.vz), moi = B.byTeam[0] > 0, but = S.scored; S.scored = null;
    if (this.k === 'parade') { if (but === 1) return this.fin(false, 'il est passé'); if (but === 0 || moi && S.time - B.byTeam[0] > 0.35 && p.vz <= 0.02) return this.fin(true, ''); if (this.t > 5) this.fin(true, ''); }
    else if (this.k === 'controle') { if (but === 1) return this.fin(false, 'il est passé'); if (moi && p.z < -0.02) return this.fin(false, 'il est reparti'); this.s = moi && p.z > 0 && sp < 0.22 ? this.s + dt : 0; if (this.s > 0.35) return this.fin(true, ''); if (this.t > 7) this.fin(false, 'trop long'); }
    else { const b = B.bandes; if (but === 0) return this.k === 'bande' && !b ? this.fin(false, 'sans toucher la bande') : this.fin(true, ''); if (but === 1) return this.fin(false, 'dans ton but'); if (moi && this.p0 && p.z < 0) this.parti = true; if (this.parti && (p.z > 0.05 || sp < 0.08)) { this.parti = false; return this.fin(false, 'arrêté'); } this.p0 = moi; if (this.t > 12) this.fin(false, 'trop long'); }
  }
}
