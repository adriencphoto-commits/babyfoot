/* L'adversaire : une tête et deux gants, posés dans ma pièce. */
class Avatar {
  constructor(scene, table) {
    const B = BABYLON, MB = B.MeshBuilder, mat = (n, c, r) => { const m = new B.PBRMaterial(n, scene); m.albedoColor = B.Color3.FromHexString(c).toLinearSpace(); m.metallic = 0; m.roughness = r; return m; };
    const skin = mat('avatar', '#dfe4e6', 0.45), dark = mat('visiere', '#15191d', 0.12), blue = mat('gant', '#1f57b8', 0.5);
    this.table = table; this.root = new B.TransformNode('adversaire', scene); this.root.parent = table.root;
    this.head = new B.TransformNode('tete', scene); this.head.parent = this.root; this.head.rotationQuaternion = new B.Quaternion();
    const add = (m, mt, par, x, y, z) => { m.material = mt; m.parent = par; m.position.set(x, y, z); m.isPickable = false; return m; };
    add(MB.CreateSphere('crane', { diameterX: 0.165, diameterY: 0.225, diameterZ: 0.20, segments: 20 }, scene), skin, this.head, 0, -0.015, 0.07);
    const v = add(MB.CreateCapsule('visiere', { radius: 0.038, height: 0.158, tessellation: 16, capSubdivisions: 6 }, scene), dark, this.head, 0, 0, -0.018); v.rotation.z = Math.PI / 2; v.scaling.z = 0.8;
    const neck = add(MB.CreateCylinder('cou', { height: 0.10, diameterTop: 0.085, diameterBottom: 0.092, tessellation: 18 }, scene), skin, this.head, 0, -0.14, 0.085); neck.rotation.x = 0;
    const prof = [[0, 0.02], [0.052, 0.015], [0.075, -0.012], [0.15, -0.045], [0.205, -0.09], [0.212, -0.14], [0.19, -0.24], [0.165, -0.34], [0.10, -0.40], [0, -0.42]].map(q => new B.Vector3(q[0], q[1], 0));
    this.body = add(MB.CreateLathe('buste', { shape: B.Curve3.CreateCatmullRomSpline(prof, 4).getPoints(), tessellation: 28, sideOrientation: B.Mesh.DOUBLESIDE }, scene), blue, this.root, 0, 0, 0); this.body.scaling.z = 0.58;
    this.hands = [-1, 1].map(s => { const n = new B.TransformNode('main', scene); n.parent = this.root; n.rotationQuaternion = new B.Quaternion(); add(MB.CreateSphere('gant', { diameterX: 0.072, diameterY: 0.066, diameterZ: 0.098, segments: 14 }, scene), blue, n, 0, 0, 0); const t = add(MB.CreateCapsule('pouce', { radius: 0.012, height: 0.05, tessellation: 10 }, scene), blue, n, -s * 0.030, 0.022, -0.012); t.rotation.x = -1.1; const c = add(MB.CreateCylinder('manchette', { height: 0.035, diameter: 0.062, tessellation: 18 }, scene), skin, n, 0, 0, 0.058); c.rotation.x = Math.PI / 2; return n; });
    this.T = { h: new B.Vector3(0, 1.62, -1.22), q: B.Quaternion.RotationAxis(new B.Vector3(1, 0, 0), -0.35) };
    this.T.q = B.Quaternion.RotationAxis(new B.Vector3(0, 1, 0), Math.PI).multiply(this.T.q);
    this.T.face = this.T.q.clone(); this.v = new B.Vector3(); this.q = new B.Quaternion(); this.root.setEnabled(false); this.cloth = blue; this.habit = Id.habiller(scene, this.head, mat, dark, 'Jost, system-ui, sans-serif');
  }
  color(hex) { this.cloth.albedoColor = BABYLON.Color3.FromHexString(hex).toLinearSpace(); }
  update(net, dt, view) {
    const show = net.on && net.peerReady && !!net.peer3d; this.root.setEnabled(show); if (!show) return;
    const p = net.peer3d, k = 1 - Math.exp(-dt * 25), B = BABYLON;
    // demi-tour autour de y : position (-x, y, -z), rotation Ry(180°) · q
    const pose = (o, n) => { const g = net.sg; this.v.set(g * num(p[o], -4, 4), num(p[o + 1], -1, 3), g * num(p[o + 2], -4, 4)); B.Vector3.LerpToRef(n.position, this.v, k, n.position); const [x, y, z, w] = [p[o + 3], p[o + 4], p[o + 5], p[o + 6]]; g > 0 ? this.q.set(x, y, z, w) : this.q.set(z, w, -x, -y); if (this.q.lengthSquared() > 0.5) B.Quaternion.SlerpToRef(n.rotationQuaternion, this.q.normalize(), k, n.rotationQuaternion); };
    if (p[25]) pose(26, this.head); else { B.Vector3.LerpToRef(this.head.position, this.T.h, k, this.head.position); B.Quaternion.SlerpToRef(this.head.rotationQuaternion, this.T.q, k, this.head.rotationQuaternion); }
    const hp = this.head.position; this.body.position.set(hp.x, hp.y - 0.185, hp.z + 0.07 * net.sg); this.body.isVisible = view;
    this.head.setEnabled(view);
    this.hands.forEach((n, i) => {
      const o = 33 + i * 9, kind = p[o]; n.setEnabled(kind > 0); if (!kind) return;
      if (kind === 2) { const m = net.sim.mal[1]; n.position.set(m.x, FIELD_H + 0.062, m.z); n.rotationQuaternion.set(0, 1, 0, 0); }
      else pose(o + 2, n);
    });
  }
}

