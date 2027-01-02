/* ============================================================
   DÉCOR : l'air hockey de bistrot, entièrement procédural.
   ============================================================ */
const FIELD_H = 0.80;       // hauteur du plateau au-dessus du sol (m)
const COL = { joueur: '#b8212c', bot: '#1f4fa3', mint: '#f2c75c', rose: '#ff8579' };

function plateauTex(scene) {
  return texFrom(scene, 'plateau', 1080, 2048, (g, w, h) => {
    const X = m => (m / T.W + 0.5) * w, Z = m => (m / T.L + 0.5) * h, m = v => v / T.L * h, trait = (l, c) => { g.lineWidth = m(l); g.strokeStyle = c; };
    g.fillStyle = '#eee4cb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(120,96,58,.05)' : 'rgba(255,252,240,.10)'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4); }
    const R = '#b0303a', B = '#27508f';
    // zones de but, un aplat léger et son trait
    for (const s of [-1, 1]) { const c = s > 0 ? R : B; g.beginPath(); g.arc(X(0), Z(s * T.L / 2), m(0.235), 0, 7); g.fillStyle = s > 0 ? 'rgba(176,48,58,.13)' : 'rgba(39,80,143,.13)'; g.fill(); trait(0.0055, c); g.stroke(); }
    // ligne centrale et rond
    trait(0.0055, '#1d3b58'); g.beginPath(); g.arc(X(0), Z(0), m(0.150), 0, 7); g.stroke();
    trait(0.0022, '#1d3b58'); g.beginPath(); g.arc(X(0), Z(0), m(0.142), 0, 7); g.stroke();
    g.fillStyle = '#1d3b58'; for (const s of [-1, 1]) { const x0 = X(s * 0.150), x1 = X(s * T.W / 2); g.fillRect(Math.min(x0, x1), Z(-0.00275), Math.abs(x1 - x0), m(0.0055)); }
    for (const s of [-1, 1]) for (const q of [-1, 1]) { g.beginPath(); g.arc(X(s * 0.25), Z(q * 0.40), m(0.007), 0, 7); g.fillStyle = q > 0 ? R : B; g.fill(); }
    // la maison, lisible des deux côtés
    for (const a of [0, Math.PI]) { g.save(); g.translate(X(0), Z(0)); g.rotate(a); g.fillStyle = '#1d3b58'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `400 ${m(0.062)}px "Abril Fatface", Georgia, serif`; g.fillText('Ludaro', 0, m(0.074)); g.restore(); }
    trait(0.0016, 'rgba(29,59,88,.6)'); g.beginPath(); g.moveTo(X(-0.10), Z(0)); g.lineTo(X(0.10), Z(0)); g.stroke();
    // les trous d'où sort l'air
    const p = 0.0245; for (let z = -T.L / 2 + p; z < T.L / 2; z += p) for (let x = -T.W / 2 + p * 0.64; x < T.W / 2; x += p) { g.beginPath(); g.arc(X(x), Z(z), 1.75, 0, 7); g.fillStyle = 'rgba(52,40,24,.62)'; g.fill(); }
    // rayures de jeu, puis ombre au pied des bandes
    for (let i = 0; i < 130; i++) { g.strokeStyle = `rgba(255,255,250,${0.05 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random(); const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 260, y + (Math.random() - 0.5) * 520); g.stroke(); }
    for (const [x0, y0, x1, y1] of [[0, 0, 0, 34], [0, h, 0, h - 34], [0, 0, 34, 0], [w, 0, w - 34, 0]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(50,34,12,.38)'); q.addColorStop(1, 'rgba(50,34,12,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  });
}
function buildTable(scene, sim) {
  const B = BABYLON, MB = B.MeshBuilder, C3 = B.Color3, hx = T.W / 2, hz = T.L / 2, RAIL = 0.062, BOUT = 0.125, ox = hx + RAIL, oz = hz + BOUT, base = -0.17;
  const root = new B.TransformNode('airhockey', scene), top = new B.TransformNode('plateau', scene); top.parent = root; top.position.y = FIELD_H;
  const pbr = (n, col, metal, rough, tex) => { const m = new B.PBRMaterial(n, scene); m.albedoColor = C3.FromHexString(col).toLinearSpace(); m.metallic = metal; m.roughness = rough; if (tex) m.albedoTexture = tex; m.maxSimultaneousLights = 2; return m; };
  const wt = woodTex(scene); wt.wrapU = wt.wrapV = B.Texture.WRAP_ADDRESSMODE; wt.uScale = 0.5;
  const mWood = pbr('bois', '#ffffff', 0, 0.30, wt), mRim = pbr('moulure', '#ad8564', 0, 0.22, wt), mLaiton = pbr('laiton', '#dcae5a', 1, 0.24), mNoir = pbr('noir', '#101113', 0, 0.75), mPlateau = pbr('stratifie', '#ffffff', 0, 0.26, plateauTex(scene));
  for (const m of [mWood, mRim, mLaiton]) m.enableSpecularAntiAliasing = true;
  const add = (m, mt, par = top) => { m.material = mt; m.parent = par; m.isPickable = false; return m; };
  const merge = (list, name, mat, parent = top) => { const m = B.Mesh.MergeMeshes(list, true, true); m.name = name; return add(m, mat, parent); };
  const box = (sx, sy, sz, x, y, z) => { // bois à l'échelle réelle sur chaque face
    const m = MB.CreateBox('b', { width: sx, height: sy, depth: sz }, scene), p = m.getVerticesData('position'), n = m.getVerticesData('normal'), uv = [];
    for (let i = 0; i < p.length / 3; i++) { const a = p[i * 3] + x, b = p[i * 3 + 1] + y, c = p[i * 3 + 2] + z; Math.abs(n[i * 3]) > 0.5 ? uv.push(c / 0.6, b / 0.6) : Math.abs(n[i * 3 + 1]) > 0.5 ? uv.push(a / 0.6, c / 0.6) : uv.push(a / 0.6, b / 0.6); }
    m.setVerticesData('uv', uv); m.position.set(x, y, z); return m;
  };
  const raw = (name, pos, ind, uv) => { const m = new B.Mesh(name, scene), v = new B.VertexData(), nor = []; B.VertexData.ComputeNormals(pos, ind, nor); v.positions = pos; v.indices = ind; v.normals = nor; v.uvs = uv; v.applyToMesh(m); return m; };

  // contour d'un rectangle arrondi, en partant du milieu du grand côté droit ; points réguliers dans les coins et au bord des buts
  const contour = (a, b, r) => { const P = [], N = 10, arc = (cx, cz, t0) => { for (let i = 0; i <= N; i++) { const t = t0 + i / N * Math.PI / 2; P.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } }; arc(a - r, b - r, 0); P.push([T.goalHalf, b], [-T.goalHalf, b]); arc(-a + r, b - r, Math.PI / 2); arc(-a + r, -b + r, Math.PI); P.push([-T.goalHalf, -b], [T.goalHalf, -b]); arc(a - r, -b + r, Math.PI * 1.5); return P; };
  const dedans = contour(hx, hz, T.coin), dehors = contour(ox, oz, 0.030), H = T.railH, n = dedans.length;
  // ceinture balayée : une suite de profils [mélange dedans vers dehors, décalage, hauteur] ; `ouvre` relève le bas devant les buts
  const ceinture = (name, prof, mt, ouvre) => {
    const pos = [], ind = [], uv = []; let long = 0;
    for (let s = 0; s + 1 < prof.length; s++) { long = 0; const o = pos.length / 3; for (let i = 0; i <= n; i++) { const a = dedans[i % n], b = dehors[i % n], pr = dedans[(i + n - 1) % n]; if (i) long += Math.hypot(a[0] - pr[0], a[1] - pr[1]); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        for (const [k, d, y] of [prof[s], prof[s + 1]]) { const q = k + d / L; pos.push(a[0] + (b[0] - a[0]) * q, y, a[1] + (b[1] - a[1]) * q); uv.push(long / 0.6, (k * RAIL + d + y) / 0.35); } }
      for (let i = 0; i < n; i++) { const but = ouvre && Math.abs(dedans[i][1]) > hz - 1e-6 && Math.abs(dedans[i][0]) <= T.goalHalf + 1e-6 && Math.abs(dedans[(i + 1) % n][0]) <= T.goalHalf + 1e-6; if (but && prof[s][2] < T.slot - 1e-6) continue; const q = o + i * 2; ind.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const m = raw(name, pos, ind, uv); return add(m, mt);
  };
  const c = 0.005, rail = ceinture('ceinture', [[0, 0.004, H], [0, 0.007, H + 0.004], [0.5, 0, H + 0.0055], [1, -0.010, H + 0.004], [1, -0.003, H], [1, 0, H - c], [1, 0, -0.012]], mRim, false);
  const bandes = ceinture('bandes', [[0, 0, 0], [0, 0, T.slot], [0, 0, H - 0.002], [0, 0.0035, H + 0.0008]], mLaiton, true); mRim.backFaceCulling = mLaiton.backFaceCulling = false; mRim.twoSidedLighting = mLaiton.twoSidedLighting = true;
  rail.receiveShadows = true;

  // caisse, filets, pieds fuselés, angles en laiton
  const bois = [], filets = [], pieds = [], laiton = [], noir = [], cx = ox - 0.010, cz = oz - 0.010, hh = -0.010 - base;
  for (const s of [-1, 1]) {
    bois.push(box(0.02, hh, cz * 2, s * (cx - 0.01), base + hh / 2, 0), box(cx * 2 - 0.04, hh, 0.02, 0, base + hh / 2, s * (cz - 0.01)));
    filets.push(box(0.012, 0.020, cz * 2 + 0.012, s * (cx + 0.002), base + 0.012, 0), box(cx * 2 + 0.004, 0.020, 0.012, 0, base + 0.012, s * (cz + 0.002)));
    for (const q of [-1, 1]) {
      laiton.push(box(0.026, hh - 0.036, 0.026, s * (cx - 0.0105), base + 0.024 + (hh - 0.036) / 2, q * (cz - 0.0105)));
      const L = FIELD_H + base - 0.026, p = MB.CreateCylinder('pied', { height: L, diameterTop: 0.120, diameterBottom: 0.072, tessellation: 4 }, scene); p.rotation.y = Math.PI / 4; p.position.set(s * (cx - 0.06), base - L / 2, q * (cz - 0.06)); pieds.push(p);
      const a = MB.CreateCylinder('patin', { height: 0.028, diameterTop: 0.046, diameterBottom: 0.056, tessellation: 28 }, scene); a.position.set(s * (cx - 0.06), -FIELD_H + 0.014, q * (cz - 0.06)); laiton.push(a);
    }
    // la fente du but et sa fosse
    noir.push(box(T.goalHalf * 2, 0.003, BOUT - 0.02, 0, -0.045, s * (hz + (BOUT - 0.02) / 2)), box(T.goalHalf * 2 + 0.004, 0.075, 0.003, 0, -0.006, s * (hz + BOUT - 0.02))); for (const q of [-1, 1]) noir.push(box(0.003, 0.075, BOUT - 0.02, q * (T.goalHalf + 0.001), -0.006, s * (hz + (BOUT - 0.02) / 2)));
    // jonc de laiton qui souligne le but, vu d'en haut
    laiton.push(box(T.goalHalf * 2, 0.0022, 0.0045, 0, H + 0.0058, s * (hz + 0.017))); for (const q of [-1, 1]) laiton.push(box(0.0045, 0.0022, 0.021, q * T.goalHalf, H + 0.0056, s * (hz + 0.0088)));
  }
  bois.push(box(cx * 2 - 0.02, 0.016, cz * 2 - 0.02, 0, base + 0.008, 0));
  merge(bois, 'caisse', mWood); merge(filets, 'filets', mRim); { const m = merge(pieds, 'pieds', mWood); m.convertToFlatShadedMesh(); } merge(laiton, 'laitons', mLaiton); merge(noir, 'fosses', mNoir);

  // plaques émaillées, aux deux bouts et sur les côtés
  const dessin = (g, w, h) => { g.fillStyle = '#15314f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3ead3'; g.lineWidth = 7; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = '#f3ead3'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 128px "Abril Fatface", Georgia, serif'; g.fillText('Air Hockey', w / 2, 112); g.font = '500 47px Jost, Georgia, serif'; g.fillText('sponsorisé par les frères Leblond', w / 2, 203); };
  const plTex = texFrom(scene, 'email', 1024, 256, dessin), mEmail = pbr('email', '#ffffff', 0, 0.15, plTex);
  for (const [x, z, a] of [[0, cz + 0.002, 0], [0, -cz - 0.002, Math.PI], [cx + 0.002, 0, Math.PI / 2], [-cx - 0.002, 0, -Math.PI / 2]]) { const m = add(MB.CreatePlane('plaque', { width: 0.38, height: 0.095, sideOrientation: B.Mesh.DOUBLESIDE }, scene), mEmail); m.position.set(x, -0.082, z); m.rotation.y = a; }

  // plateau : le même contour, posé à plat
  { const pos = [0, 0, 0], ind = [], uv = [0.5, 0.5]; for (const [x, z] of dedans) { pos.push(x, 0, z); uv.push(x / T.W + 0.5, 0.5 - z / T.L); } for (let i = 0; i < n; i++) ind.push(0, 1 + i, 1 + (i + 1) % n); const m = raw('surface', pos, ind, uv), N = m.getVerticesData('normal'); for (let i = 0; i < N.length; i += 3) { N[i] = N[i + 2] = 0; N[i + 1] = 1; } m.setVerticesData('normal', N); mPlateau.backFaceCulling = false; mPlateau.twoSidedLighting = false; add(m, mPlateau).receiveShadows = true; }

  // poussoirs en résine, dessous de feutre
  const tour = (name, P, mt, par) => add(MB.CreateLathe(name, { shape: P.map(q => new B.Vector3(q[0], q[1], 0)), tessellation: 48, sideOrientation: B.Mesh.DOUBLESIDE }, scene), mt, par), casters = [rail], r = T.malR;
  const mPous = [pbr('resine0', COL.joueur, 0, 0.20), pbr('resine1', COL.bot, 0, 0.20)];
  const mal = [0, 1].map(t => { const g = new B.TransformNode('poussoir' + t, scene); g.parent = top;
    const m = tour('resine' + t, [[r - 0.004, 0.0015], [r - 0.0006, 0.004], [r, 0.008], [r, 0.017], [r - 0.0012, 0.0205], [r - 0.004, 0.0222], [r - 0.0065, 0.0215], [r - 0.010, 0.0125], [0.026, 0.0098], [0.0195, 0.0125], [0.0165, 0.020], [0.0152, 0.032], [0.0165, 0.043], [0.0178, 0.050], [0.0168, 0.0565], [0.0125, 0.0605], [0.006, 0.0622], [0, 0.0625]], mPous[t], g); casters.push(m); return { g, m }; });
  // palet sombre cerclé de laiton ; l'étoile montre qu'il tourne
  const pk = new B.TransformNode('palet', scene); pk.parent = top; const pr = T.puckR, ph = T.puckH, palTex = texFrom(scene, 'palet', 256, 256, (g, w) => { g.fillStyle = '#14202c'; g.fillRect(0, 0, w, w); g.translate(128, 128); g.strokeStyle = '#e3b75f'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 97, 0, 7); g.stroke(); g.fillStyle = '#f0e4c6'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 25 : 60; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); });
  const cote = tour('tranche', [[pr - 0.002, 0.0008], [pr, 0.0022], [pr, ph - 0.0014], [pr - 0.0016, ph]], pbr('tranche', '#14202c', 0, 0.3), pk), des = add(MB.CreateDisc('dessus', { radius: pr - 0.0014, tessellation: 48, sideOrientation: B.Mesh.DOUBLESIDE }, scene), pbr('dessus', '#ffffff', 0, 0.3, palTex), pk); des.rotation.x = -Math.PI / 2; des.position.y = ph; casters.push(cote);

  // ombres douces : sous le palet, sous les poussoirs, et au sol
  const soft = (name, tex) => { const m = new B.StandardMaterial(name, scene); m.diffuseTexture = tex; tex.hasAlpha = true; m.useAlphaFromDiffuseTexture = true; m.disableLighting = true; m.emissiveColor = C3.Black(); m.diffuseColor = C3.Black(); m.specularColor = C3.Black(); m.zOffset = -2; m.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); return m; };
  const mBlob = soft('ombre', texFrom(scene, 'r1', 128, 128, (g, w) => { g.clearRect(0, 0, w, w); const q = g.createRadialGradient(64, 64, 34, 64, 64, 63); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(0.45, 'rgba(0,0,0,.32)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }));
  const blob = (d, par) => { const m = add(MB.CreateGround('ombre', { width: d, height: d }, scene), mBlob, par); m.position.y = 0.0007; return m; }; blob(pr * 2.7, pk); for (const q of mal) blob(r * 2.6, q.g);
  const solT = texFrom(scene, 'r2', 320, 512, (g, w, h) => { g.clearRect(0, 0, w, h); const e = (x, y, a, b, k) => { g.save(); g.translate(x, y); g.scale(a, b); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(0.45, `rgba(0,0,0,${k * 0.6})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }; e(w / 2, h / 2, w * 0.5, h * 0.5, 0.42); for (const s of [-1, 1]) for (const q of [-1, 1]) e(w / 2 + s * (cx - 0.06) / 1.75 * w, h / 2 + q * (cz - 0.06) / 2.8 * h, 20, 20, 0.75); });
  const sol = add(MB.CreateGround('ombreSol', { width: 1.75, height: 2.8 }, scene), soft('ombreSol', solT), root); sol.position.y = 0.004;
  // carrelage de bistrot, uniquement hors AR
  const carT = texFrom(scene, 'carrelage', 1024, 1024, (g, w) => { const n = 18, c = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = Math.random() * 12 - 6; g.fillStyle = (i + j) % 2 ? `rgb(${46 + k},${48 + k},${52 + k})` : `rgb(${120 + k},${112 + k},${98 + k})`; g.fillRect(i * c, j * c, c - 1.5, c - 1.5); } g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(w / 2, w / 2, w * 0.12, w / 2, w / 2, w * 0.5); q.addColorStop(0, 'rgba(0,0,0,.85)'); q.addColorStop(0.55, 'rgba(0,0,0,.35)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'source-over'; });
  const floor = MB.CreateGround('carrelage', { width: 5.6, height: 5.6 }, scene); { const m = soft('carrelage', carT); m.emissiveTexture = carT; m.zOffset = 0; add(floor, m, root); }

  // boulier de score, sur le bout d'en face : une tige par joueur, dix perles
  const perles = [[], []], tiges = [], AX = 0.20, by = H + 0.030, mPerle = [pbr('perle0', '#d8323e', 0, 0.3), pbr('perle1', '#2f63c4', 0, 0.3)], zt = t => -(hz + 0.045 + (1 - t) * 0.040);
  for (const t of [0, 1]) { const z = zt(t), c = MB.CreateCylinder('tige', { height: AX * 2, diameter: 0.0042, tessellation: 8 }, scene); c.rotation.z = Math.PI / 2; c.position.set(0, by, z); tiges.push(c); for (const s of [-1, 1]) { const u = MB.CreateCylinder('montant', { height: 0.030, diameter: 0.0075, tessellation: 12 }, scene); u.position.set(s * AX, H + 0.018, z); tiges.push(u); }
    const p0 = MB.CreateSphere('perle' + t, { diameterX: 0.015, diameterY: 0.023, diameterZ: 0.023, segments: 8 }, scene); p0.material = mPerle[t]; p0.isVisible = false; for (let i = 0; i < 10; i++) { const b = p0.createInstance('p' + t + i); b.parent = top; b.position.set(0, by, z); b.isPickable = false; perles[t].push(b); } }
  merge(tiges, 'boulier', mLaiton);
  const setScore = (score, k = 1) => { for (const t of [0, 1]) perles[t].forEach((b, i) => { const x = i < score[t] ? -AX + 0.014 + i * 0.0158 : AX - 0.014 - (9 - i) * 0.0158; b.position.x += (x - b.position.x) * k; }); }; setScore([0, 0]);

  const sun = new B.DirectionalLight('lampe', new B.Vector3(0.20, -1, -0.26), scene); sun.intensity = 2.5; sun.diffuse = new C3(1, 0.95, 0.87); sun.position.set(0, 3, 0.8);
  const sg = new B.ShadowGenerator(1024, sun); sg.usePercentageCloserFiltering = true; sg.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM; sg.bias = 0.002; sg.normalBias = 0.003; sg.setDarkness(0.25); casters.forEach(m => sg.addShadowCaster(m));

  const plat = (n, hex, a = 1) => { const m = new B.StandardMaterial(n, scene); m.disableLighting = true; m.emissiveColor = C3.FromHexString(hex); m.alpha = a; m.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); return m; };
  const mEng = [plat('engJ', '#d8323e'), plat('engB', '#2f63c4')], ring = add(MB.CreateTorus('engagement', { diameter: 0.094, thickness: 0.005, tessellation: 48 }, scene), mEng[0]); ring.position.y = 0.003; ring.isVisible = false;
  let echange = false; const tourner = () => { const t = mPlateau.albedoTexture; t.uScale = t.vScale = echange ? -1 : 1; }; // l'invité voit sa moitié en bleu
   const teinte = (m, hex) => { m.albedoColor = C3.FromHexString(hex).toLinearSpace(); };
  const swapTeams = on => { if (on === echange) return; echange = on; teinte(mPous[0], on ? COL.bot : COL.joueur); teinte(mPous[1], on ? COL.joueur : COL.bot); teinte(mPerle[0], on ? '#2f63c4' : '#d8323e'); teinte(mPerle[1], on ? '#d8323e' : '#2f63c4'); tourner(); };
  // pose les objets ; `film` remplace la physique pendant un ralenti
  const sync = film => {
    const s = film || sim, p = film ? film.puck : sim.puck, w = film ? null : sim.wait, c = film ? null : sim.chute, v = film ? null : sim.vis; mal.forEach((q, i) => q.g.position.set(s.mal[i].x, 0.0006, s.mal[i].z)); ring.isVisible = !!w;
    if (w) { const k = clamp(w.t / 0.8, 0, 1), e = 2.4 - 1.4 * k, h = Math.max(0, 0.05 - 3 * w.t * w.t); pk.setEnabled(true); pk.position.set(w.x, h, w.z); ring.position.x = w.x; ring.position.z = w.z; ring.scaling.set(e, 1, e); ring.material = mEng[echange ? 1 - w.team : w.team]; }
    else if (p.on) { pk.setEnabled(true); pk.position.set(p.x + (v ? v.x : 0), 0.0012, p.z + (v ? v.z : 0)); pk.rotation.set(0, -p.a, 0); }
    else if (c && c.t < 0.22) { const s = Math.sign(c.z), y = -4.2 * c.t * c.t; pk.setEnabled(true); pk.position.set(clamp(c.x + c.vx * c.t, -T.goalHalf + pr, T.goalHalf - pr), Math.max(-0.043, y), s * Math.min(Math.abs(c.z + c.vz * c.t), hz + BOUT - 0.02 - pr)); }
    else pk.setEnabled(false);
  };
  const fixes = [...top.getChildMeshes(true), sol, floor].filter(m => m !== ring && !/^p[01]/.test(m.name));
  const freeze = on => { root.computeWorldMatrix(true); top.computeWorldMatrix(true); for (const m of fixes) { if (on) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); } else m.unfreezeWorldMatrix(); m.doNotSyncBoundingInfo = on; } };
  const quality = q => { sg.filteringQuality = q ? B.ShadowGenerator.QUALITY_LOW : B.ShadowGenerator.QUALITY_MEDIUM; sg.getShadowMap().refreshRate = q ? 2 : 1; sun.shadowEnabled = q < 2; };
  const redessiner = () => { dessin(plTex.getContext(), 1024, 256); plTex.update(); const t = plateauTex(scene), a = mPlateau.albedoTexture; mPlateau.albedoTexture = t; tourner(); a.dispose(); };
  return { root, top, sg, mal, pk, floor, setScore, sync, freeze, quality, swapTeams, redessiner };
}
