function dessinSol() { // au sol : l'emprise de la table et la place de chaque joueur
  const L = 2.0, H = 3.6, px = 360, B = BABYLON, m = B.MeshBuilder.CreateGround('sol', { width: L, height: H }, scene), t = new B.DynamicTexture('sol', { width: L * px, height: H * px }, scene, true), g = t.getContext(), X = x => (x + L / 2) * px, Z = z => (z + H / 2) * px;
  g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; rr(g, X(-0.50), Z(-0.94), 1.0 * px, 1.88 * px, 26); g.globalAlpha = 0.16; g.fill(); g.globalAlpha = 1; g.stroke();
  const pas = (z, a) => { g.save(); g.translate(X(0), Z(z)); g.rotate(a); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 36, -16, 20, 34, s * 0.12, 0, 7); g.fill(); g.beginPath(); g.ellipse(s * 32, 42, 15, 19, 0, 0, 7); g.fill(); } g.restore(); };
  pas(1.18, 0); g.globalAlpha = 0.45; pas(-1.18, Math.PI); g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 70px ${AFFICHE}`; g.fillText('Ta place', X(0), Z(1.46)); g.globalAlpha = 0.45; g.save(); g.translate(X(0), Z(-1.46)); g.rotate(Math.PI); g.fillText('En face', 0, 0); g.restore();
  t.update(false); t.hasAlpha = true; const mt = emis('sol', COL.mint, 0.95); mt.opacityTexture = t; mt.backFaceCulling = false; m.material = mt; m.parent = table.root; m.isPickable = false; m.position.y = 0.006;
  const dot = B.MeshBuilder.CreateTorus('point', { diameter: 0.07, thickness: 0.009, tessellation: 28 }, scene); dot.material = mHalo; dot.isPickable = false; dot.isVisible = false; return { m, mt, dot };
}
