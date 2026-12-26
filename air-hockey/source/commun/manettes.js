const mkHand = side => ({ side, src: null, ok: false, p: new BABYLON.Vector3(), q: new BABYLON.Quaternion(), ro: new BABYLON.Vector3(), rd: new BABYLON.Vector3(),
  mal: false, dx: 0, dz: 0, fx: {}, fz: {}, sq: false, tr: false, b4: false, b5: false, z0: 0, q0: new BABYLON.Quaternion(), tw: 0, th0: 0, pulse: 0, halo: null, ray: null, hot: null, drag: null });
const hands = [mkHand('left'), mkHand('right')];
const emis = (n, hex, a = 1) => { const m = new BABYLON.StandardMaterial(n, scene); m.disableLighting = true; m.emissiveColor = BABYLON.Color3.FromHexString(hex); m.alpha = a; m.imageProcessingConfiguration = new BABYLON.ImageProcessingConfiguration(); return m; };
const mHalo = emis('halo', COL.mint, 0.9), mHeld = emis('tenu', COL.rose, 0.95), mRay = emis('rayon', COL.mint, 0.55);
for (const h of hands) {
  h.halo = BABYLON.MeshBuilder.CreateTorus('halo', { diameter: 0.112, thickness: 0.004, tessellation: 28 }, scene); h.halo.parent = table.top; h.halo.isVisible = false; h.halo.material = mHalo;
  h.ray = BABYLON.MeshBuilder.CreateCylinder('rayon', { height: 1, diameterTop: 0.0015, diameterBottom: 0.005, tessellation: 8 }, scene); h.ray.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.5, 0)); h.ray.material = mRay; h.ray.isVisible = false; h.ray.rotationQuaternion = new BABYLON.Quaternion();
}
const GRIP_ON = 0.55, GRIP_OFF = 0.35;
function pulse(h, a, ms) { const g = h.src && h.src.gamepad, act = g && g.hapticActuators && g.hapticActuators[0]; if (act && act.pulse) try { act.pulse(clamp(a, 0, 1), ms); } catch (e) { } }
function pulseAll(a, ms) { for (const h of hands) pulse(h, a, ms); }

// pose de la manette dans le repère de la table (la table ne tourne que sur elle-même)
const _q = new BABYLON.Quaternion(), _qi = new BABYLON.Quaternion();
function toTable(h, out) {
  const r = table.root, a = r.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = h.p.x - r.position.x, dz = h.p.z - r.position.z;
  out.x = c * dx - s * dz; out.z = s * dx + c * dz; out.y = h.p.y - r.position.y - FIELD_H;
  _qi.set(0, Math.sin(-a / 2), 0, Math.cos(-a / 2)); _qi.multiplyToRef(h.q, _q); out.q = _q; return out;
}
// tremblement de la main et du suivi : filtré quand on va doucement, transparent quand on va vite
const lisse = (f, x, dt, bas, pente) => { if (f.x === undefined) { f.x = f.r = x; f.v = 0; return x; } const lp = (o, n, c) => o + (n - o) * (1 - Math.exp(-6.283 * c * dt)); f.v = lp(f.v, (x - f.r) / dt, 6); f.r = x; return f.x = lp(f.x, x, bas + pente * Math.abs(f.v)); };
function readPads(frame, ref) {
  for (const h of hands) { h.ok = false; h.src = null; }
  for (const src of frame.session.inputSources) {
    const h = hands[src.handedness === 'left' ? 0 : 1]; if (src.handedness === 'none' || !src.gripSpace || src.hand) continue;
    h.src = src;
    const g = frame.getPose(src.gripSpace, ref), a = frame.getPose(src.targetRaySpace, ref);
    if (g) { const p = g.transform.position, o = g.transform.orientation; h.p.set(p.x, p.y, p.z); h.q.set(o.x, o.y, o.z, o.w); h.ok = true; }
    if (a) { const p = a.transform.position, m = a.transform.matrix; h.ro.set(p.x, p.y, p.z); h.rd.set(-m[8], -m[9], -m[10]); }
    const b = src.gamepad ? src.gamepad.buttons : [], val = i => b[i] ? b[i].value || +b[i].pressed : 0, dn = i => !!(b[i] && b[i].pressed);
    const sq0 = h.sq, tr0 = h.tr, v = Math.max(val(1), val(0));
    h.sq = sq0 ? v > GRIP_OFF : v > GRIP_ON; h.sqDown = h.sq && !sq0;
    h.tr = val(0) > 0.5; h.trDown = h.tr && !tr0;
    h.aDown = dn(4) && !h.b4; h.b4 = dn(4); h.bDown = dn(5) && !h.b5; h.b5 = dn(5);
    const ax = src.gamepad ? src.gamepad.axes : []; h.ax = Math.abs(ax[2] || 0) > 0.15 ? ax[2] : 0; h.ay = Math.abs(ax[3] || 0) > 0.15 ? ax[3] : 0;
  }
}

/* ---------- placement de la table dans la pièce ---------- */
function placeFront() { // table devant soi, côté joueur vers soi
  const c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l;
  table.root.position.set(c.position.x + fx * 1.20, 0, c.position.z + fz * 1.20); table.root.rotation.y = Math.atan2(-fx, -fz);
}
// point de la table visé par la manette, à hauteur de plateau
function vise(h) { const y = table.root.position.y + FIELD_H; if (h.rd.y > -0.04 || h.ro.y < y) return null; const t = (y - h.ro.y) / h.rd.y; return t < 6 ? { x: h.ro.x + h.rd.x * t, z: h.ro.z + h.rd.z * t, y, t } : null; }
let sol = null, tirage = null, tapis = 0; // dessin au sol, prise en cours, dernière vibration
/*@SOL@*/
/* La table se souvient de sa place : le casque garde une ancre dans la pièce, d'une visite à l'autre. */
const memo = { id: '', a: null, vu: false, dem: false, n: 0 }; try { memo.id = localStorage.getItem('airhockey-ancre') || ''; } catch (e) { }
const seance = () => xr && xr.baseExperience.sessionManager;
async function ancrer() { // à chaque placement validé
  const sm = seance(), fr = sm && sm.currentFrame, r = table.root; memo.vu = false; if (!fr || !fr.createAnchor || !window.XRRigidTransform) return;
  try {
    const old = memo.id, a = await fr.createAnchor(new XRRigidTransform({ x: r.position.x, y: r.position.y, z: r.position.z }, { x: 0, y: Math.sin(r.rotation.y / 2), z: 0, w: Math.cos(r.rotation.y / 2) }), sm.referenceSpace); memo.a = a; memo.tour = 0;
    if (a.requestPersistentHandle) { const id = await a.requestPersistentHandle(); memo.id = id; try { localStorage.setItem('airhockey-ancre', id); } catch (e) { } if (old && old !== id && sm.session.deletePersistentAnchor) sm.session.deletePersistentAnchor(old).catch(() => { }); }
  } catch (e) { }
}
function chercherAncre() { const s = seance().session; memo.a = null; memo.dem = false; memo.fin = 0; if (memo.id && s.restorePersistentAnchor) { memo.dem = true; memo.fin = performance.now() + 2500; s.restorePersistentAnchor(memo.id).then(a => { memo.a = a; memo.tour = null; }).catch(() => { memo.dem = false; }); } }
function poseAncre() { // position actuelle de l'ancre, ou rien
  const sm = seance(), fr = sm && sm.currentFrame; if (!memo.a || !fr) return null; let p = null; try { p = fr.getPose(memo.a.anchorSpace, sm.referenceSpace); } catch (e) { } if (!p) return null;
  const q = p.transform.orientation, o = p.transform.position; return { x: o.x, y: o.y, z: o.z, a: Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) };
}
function poser(p) { table.root.position.set(p.x, Math.abs(p.y) > 0.3 ? 0 : p.y, p.z); table.root.rotation.y = p.a + (memo.tour || 0); }
function retrouver() { // vrai si la table a repris sa place
  const p = poseAncre(), c = xr.baseExperience.camera.position; if (!p || Math.hypot(p.x - c.x, p.z - c.z) > 5) return false;
  const dx = c.x - p.x, dz = c.z - p.z; memo.tour = Math.sin(p.a) * dx + Math.cos(p.a) * dz < -0.1 ? Math.PI : 0; poser(p); memo.vu = true; return true; // si tu arrives de l'autre côté, elle se tourne vers toi
}
function suivre() { // le casque recentre parfois son repère : la table, elle, ne bouge pas
  if (++memo.n % 20 || memo.tour === null || state === 'placement') return; const p = poseAncre(); if (!p) return; const r = table.root, da = p.a + (memo.tour || 0) - r.rotation.y;
  if (Math.hypot(p.x - r.position.x, p.z - r.position.z) > 0.02 || Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) > 0.012) { table.freeze(false); poser(p); table.freeze(true); }
}
function finPlace() { tirage = null; if (sol) { sol.m.isVisible = sol.dot.isVisible = false; } }
const capMain = () => Math.atan2(-(hands[1].p.x - hands[0].p.x), -(hands[1].p.z - hands[0].p.z));
function place(dt) {
  const P = table.root, p = P.position; sol = sol || dessinSol(); sol.m.isVisible = true; sol.m.position.y = 0.006 - p.y;
  // une prise commence hors du panneau, et tient tant qu'on serre
  for (const h of hands) { const dn = h.ok && (h.sq || h.tr); if (!dn) h.drag = null; else if (!h.drag && (h.sqDown || h.trDown) && !h.hot) { h.drag = true; pulse(h, 0.5, 25); } }
  const pris = hands.filter(h => h.drag), mode = pris.length === 2 ? 'deux' : pris.length ? pris[0].side : '';
  if (!mode) tirage = null;
  else if (!tirage || tirage.mode !== mode) {
    const a = pris[0], v = mode === 'deux' ? null : vise(a);
    tirage = mode === 'deux' ? { mode, cap: capMain(), ry: P.rotation.y, x: p.x, z: p.z, mx: (hands[0].p.x + hands[1].p.x) / 2, mz: (hands[0].p.z + hands[1].p.z) / 2 } : { mode, loin: !!v, dx: p.x - (v ? v.x : a.p.x), dz: p.z - (v ? v.z : a.p.z) };
    tirage.ex = p.x; tirage.ez = p.z; tirage.er = P.rotation.y;
  }
  const T0 = tirage, c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l;
  if (T0) {
    if (mode === 'deux') { let a = capMain() - T0.cap; a = Math.atan2(Math.sin(a), Math.cos(a)); T0.er = T0.ry + a; T0.ex = T0.x + (hands[0].p.x + hands[1].p.x) / 2 - T0.mx; T0.ez = T0.z + (hands[0].p.z + hands[1].p.z) / 2 - T0.mz; }
    else { const h = pris[0], v = T0.loin ? vise(h) : h.p; if (v) { T0.ex = v.x + T0.dx; T0.ez = v.z + T0.dz; } }
    const ddx = T0.ex - c.position.x, ddz = T0.ez - c.position.z, d = Math.hypot(ddx, ddz); if (d > 4) { T0.ex = c.position.x + ddx * 4 / d; T0.ez = c.position.z + ddz * 4 / d; } // jamais à l'autre bout de la pièce
    const k = 1 - Math.exp(-dt * 16), ox = p.x, oz = p.z, or = P.rotation.y; p.x += (T0.ex - p.x) * k; p.z += (T0.ez - p.z) * k; P.rotation.y += (T0.er - P.rotation.y) * k;
    tapis += Math.hypot(p.x - ox, p.z - oz) + Math.abs(P.rotation.y - or) * 0.5; if (tapis > 0.08) { tapis = 0; for (const h of pris) pulse(h, 0.12, 8); } // petit cran tous les huit centimètres
  }
  for (const h of hands) if (h.ok) {
    if (h.side === 'left') { const q = dt * 0.7; const mx = (-fz * h.ax - fx * h.ay) * q, mz = (fx * h.ax - fz * h.ay) * q; p.x += mx; p.z += mz; if (T0) { T0.dx += mx; T0.dz += mz; T0.x += mx; T0.z += mz; } }
    else { const tourne = Math.abs(h.ax) > Math.abs(h.ay), a = tourne ? -h.ax * dt * 1.1 : 0; P.rotation.y += a; if (T0) { T0.er += a; T0.ry += a; } if (!tourne && h.ay) p.y = clamp(p.y - h.ay * dt * 0.22, -0.25, 0.25); }
  }
  // retour visuel : le sol passe au blanc quand la table est tenue, un anneau marque la prise
  sol.mt.emissiveColor = BABYLON.Color3.FromHexString(T0 ? '#ffffff' : COL.mint); panel.m.isVisible = !T0;
  const h = T0 ? pris[0] : hands.find(q => q.ok && !q.hot && vise(q)), v = h && mode !== 'deux' && vise(h), dx = v ? v.x - p.x : 9, dz = v ? v.z - p.z : 9; sol.dot.isVisible = !!v && (!!T0 || Math.hypot(dx, dz) < 1.1); if (v) sol.dot.position.set(v.x, v.y + 0.03, v.z);
  if (T0) for (const q of hands) { q.ray.isVisible = !!q.drag && mode !== 'deux'; if (q.ray.isVisible) rayon(q, v ? v.t : 0.35); }
}
const _r = new BABYLON.Vector3();
function rayon(h, len) { h.ray.position.copyFrom(h.ro); h.ray.scaling.y = len; BABYLON.Quaternion.FromUnitVectorsToRef(BABYLON.Vector3.UpReadOnly, _r.copyFrom(h.rd).normalize(), h.ray.rotationQuaternion); }

/* ============================================================
   PANNEAU 3D (menu en AR) et tableau de score
   ============================================================ */
function mkPanel(name, w, h, pw, ph) {
  const m = BABYLON.MeshBuilder.CreatePlane(name, { width: w, height: h, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), t = new BABYLON.DynamicTexture(name, { width: pw, height: ph }, scene, true), mt = new BABYLON.StandardMaterial(name, scene);
  t.hasAlpha = true; mt.diffuseTexture = t; mt.emissiveTexture = t; mt.opacityTexture = t; mt.disableLighting = true; mt.emissiveColor = BABYLON.Color3.White(); mt.diffuseColor = BABYLON.Color3.Black(); mt.specularColor = BABYLON.Color3.Black();
  mt.imageProcessingConfiguration = new BABYLON.ImageProcessingConfiguration(); m.material = mt; m.parent = table.root; m.isVisible = false; m.isPickable = false; return { m, t, w, h, pw, ph, g: t.getContext(), btn: [], kind: '' };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// trois allures bien distinctes : crème = action principale, laiton coché = choix fait, contour = le reste
function button(P, x, y, w, h, label, on, fn, strong, sub, d) {
  const g = P.g, id = label + x + y, hot = hands.some(o => o.hot && o.hot.id === id);
  rr(g, x, y, w, h, 12); g.fillStyle = strong ? (hot ? '#ffffff' : EMAIL.creme) : hot ? EMAIL.vert2 : on ? 'rgba(242,199,92,.16)' : 'rgba(0,0,0,0)'; g.fill(); if (!strong) { g.lineWidth = on ? 5 : 2; g.strokeStyle = on ? COL.mint : hot ? EMAIL.creme : EMAIL.filet; g.stroke(); }
  const c = strong ? EMAIL.encre : EMAIL.creme, t = Math.min(46, h * 0.41);
  if (sub) { text(g, label, x + 24, y + h * 0.34, t, 400, c, 'left', AFFICHE); g.font = `400 ${Math.min(30, h * 0.29)}px ${FONT}`; g.fillStyle = EMAIL.doux; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(sub, x + 24, y + h * 0.74, w - 40); }
  else { g.font = `${strong || on ? 600 : 400} ${strong ? 44 : 32}px ${FONT}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + w / 2, y + h / 2 + 2, w - (on ? 40 : 18)); }
  if (on) { const q = 17, cx = x + w - 6, cy = y + 6; g.beginPath(); g.arc(cx, cy, q, 0, 7); g.fillStyle = COL.mint; g.fill(); g.beginPath(); g.moveTo(cx - 8, cy); g.lineTo(cx - 2, cy + 6); g.lineTo(cx + 8, cy - 6); g.lineWidth = 4; g.strokeStyle = EMAIL.encre; g.stroke(); }
  P.btn.push({ x, y, w, h, fn, id, d });
}
function backdrop(P) { // plaque émaillée : fond vert, filet crème
  const g = P.g; g.clearRect(0, 0, P.pw, P.ph); rr(g, 3, 3, P.pw - 6, P.ph - 6, 26); g.fillStyle = EMAIL.vert; g.fill(); rr(g, 19, 19, P.pw - 38, P.ph - 38, 16); g.lineWidth = 3; g.strokeStyle = EMAIL.filet; g.stroke(); P.btn = [];
}
function text(g, s, x, y, size, w = 400, c = EMAIL.creme, al = 'left', f = FONT) { g.font = `${w} ${size}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); }
function wrap(g, s, x, y, w, size, lh, c) { g.font = `400 ${size}px ${FONT}`; let l = ''; for (const m of (s || '').split(' ')) { if (g.measureText(l + m).width > w && l) { text(g, l, x, y, size, 400, c); y += lh; l = ''; } l += m + ' '; } if (l) text(g, l, x, y, size, 400, c); }
