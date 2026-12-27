/* ============================================================
   JEU : réglages, menus, manettes AR, essai sans casque.
   ============================================================ */
const OUI = d => [[true, 'Oui', d], [false, 'Non', d]];
const OPTIONS = [ // valeur, nom, ce que ça change
  { k: 'level', label: 'Niveau', v: [[0, 'Débutant', 'Il réagit lentement et laisse des trous.'], [1, 'Habitué', 'Il joue correctement, avec des erreurs.'], [2, 'Patron', 'Il est rapide et précis.'], [3, 'Champion', 'Il ne laisse presque rien passer.']] },
  { k: 'style', label: 'Adversaire', v: [['neutre', 'Marcel', 'joue un peu de tout'], ['gege', 'Gégé', 'cogne tout droit'], ['mado', 'Mado', 'garde son but'], ['nino', 'Nino', 'joue par les bandes'], ['adrien', 'Bro Adrien', 'monte et attaque'], ['andrea', 'Bro Andrea', 'lit le jeu, contre']] },
  { k: 'allonge', label: 'Allonge du bras', v: [[1, 'Réelle', 'Le poussoir est exactement sous ta main.'], [1.25, '×1,25', 'Le poussoir va un peu plus loin que ta main.'], [1.5, '×1,5', 'Tu atteins le milieu de la table sans te pencher.']], casque: true },
  { k: 'vibre', label: 'Vibrations', v: OUI('Une vibration à chaque choc.'), casque: true },
  { k: 'sound', label: 'Bruits du jeu', v: OUI('Les chocs du palet et la soufflerie.') },
  { k: 'ambiance', label: 'Ambiance de bistrot', v: OUI('Le brouhaha, les verres et la salle qui réagit.') },
  { k: 'ecoute', label: 'Entendre ton ami', v: OUI('Sa voix, s’il ouvre son micro.'), duo: true },
  { k: 'replay', label: 'Ralenti des buts', v: OUI('Chaque but contre un bot est rejoué au ralenti.') },
  { k: 'gfx', label: 'Qualité d’image', v: [['auto', 'Auto', 'Le jeu s’adapte à ton appareil.'], ['fluide', 'Fluide', 'Moins de détails, plus fluide.'], ['beau', 'Belle', 'Tous les détails, pour un appareil rapide.']] },
];
const GROUPES = [['Jeu', ['allonge', 'vibre']], ['Son', ['sound', 'ambiance', 'ecoute']], ['Image', ['replay', 'gfx']]];
const LOIS = [
  { k: 'target', label: 'Match en', v: [[5, '5 buts', 'Le premier à cinq gagne.'], [7, '7 buts', 'Le premier à sept gagne.'], [10, '10 buts', 'Le premier à dix gagne.']] },
  { k: 'ecart', label: 'Deux buts d’écart', v: [['non', 'Non', 'Le premier au compte gagne, même d’un but.'], ['oui', 'Oui', 'Il faut deux buts d’avance, avec trois buts de rallonge au plus.']] },
  { k: 'allure', label: 'Vitesse du palet', v: [['posee', 'Posée', 'Le palet freine plus vite, bien pour débuter.'], ['normale', 'Normale', 'Le rythme conseillé.'], ['vive', 'Vive', 'Le palet file et rebondit longtemps.']] },
  { k: 'sept', label: 'Sept secondes', v: [['non', 'Libre', 'Chacun garde le palet autant qu’il veut.'], ['oui', 'Limite', 'Au bout de sept secondes dans ton camp, le palet passe à l’autre.']] },
];
const cfg = { level: 1, style: 'neutre', allonge: 1.25, vibre: true, ...Object.fromEntries(Object.entries(REGLES).map(([k, v]) => [k, v[0]])), replay: true, gfx: 'auto', sound: true, ecoute: true, ambiance: true };
try { const s = JSON.parse(localStorage.getItem('airhockey-ar') || '{}'); for (const o of [...OPTIONS, ...LOIS]) if (o.v.some(v => v[0] === s[o.k])) cfg[o.k] = s[o.k]; } catch (e) { }

const $ = id => document.getElementById(id), NUIT = [0.082, 0.071, 0.059];
const canvas = $('vue'), DPR = window.devicePixelRatio || 1, BASE = 1 / Math.min(matchMedia('(pointer:coarse)').matches ? 1.6 : 2, DPR);
const engine = new BABYLON.Engine(canvas, true, { alpha: true, stencil: false, audioEngine: false, xrCompatible: true }); engine.setHardwareScalingLevel(BASE);
const scene = new BABYLON.Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new BABYLON.Color4(...NUIT, 1); scene.skipPointerMovePicking = true; scene.skipFrustumClipping = true;
makeEnv(scene); scene.environmentIntensity = 1.55;
const cam = new BABYLON.TargetCamera('cam', new BABYLON.Vector3(0, 2, 2), scene); cam.minZ = 0.05; cam.maxZ = 30; cam.fov = 0.8;
const sim = new Sim(), table = buildTable(scene, sim), match = new Match(sim), bot = new Bot(sim, 1, cfg.level), demoBot = new Bot(sim, 0, 1), snd = new SonHockey(), amb = new Ambiance(snd), atelier = new Atelier(sim);
const net = new Net(sim, match), voix = new Voice(net), avatar = new Avatar(scene, table), nomAmi = min => (net.autre && net.autre.nom) || (min ? 'ton ami' : 'Ton ami'); net.autre = null;
let state = 'accueil', xrOn = false, msg = null, over = null, boardDirty = true;

/* ---------- réglages ---------- */
const invite = () => net.on && !net.host, loi = k => invite() ? match.opt[k] : cfg[k];
function apply() {
  bot.setLevel(cfg.level, cfg.style); snd.on = cfg.sound; voix.setHear(cfg.ecoute); if (!invite()) for (const k in REGLES) match.opt[k] = cfg[k]; sim.allure = match.opt.allure;
  try { localStorage.setItem('airhockey-ar', JSON.stringify(cfg)); } catch (e) { }
}
const options = () => OPTIONS.filter(o => o.k !== 'level' && o.k !== 'style' && (!o.duo || net.on) && (o.k !== 'replay' || !net.on));
const DUREE = () => `Le premier à ${{ 10: 'dix', 7: 'sept', 5: 'cinq' }[loi('target')]}${loi('ecart') === 'oui' ? ', avec deux buts d’écart' : ''}.`;
const abrege = () => DUREE() + (loi('allure') === 'normale' ? '' : ` Palet ${loi('allure') === 'vive' ? 'vif' : 'posé'}.`) + (loi('sept') === 'oui' ? ' Sept secondes au plus dans son camp.' : '');
function setOpt(k, v) { if (k in REGLES && invite()) return; cfg[k] = v; apply(); if (k === 'gfx') { try { localStorage.removeItem(KEY()); } catch (e) { } startQuality(); } if (net.on && net.host) net.rules(); drawDom(); if (panel.kind === 'menu') drawMenu(); }
apply();

/* ---------- messages et déroulé du match ---------- */
const say = (t, sub = '', d = 2.2, c = COL.mint) => { msg = { t, sub, until: performance.now() + d * 1000, c }; boardDirty = true; const a = $('annonce'); a.textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; a.append(e); } a.style.color = c; a.classList.add('on'); clearTimeout(say.h); say.h = setTimeout(() => a.classList.remove('on'), d * 1000); };
const tais = () => { msg = null; $('annonce').classList.remove('on'); boardDirty = true; };
const nomDe = k => STYLES[k].name, who = () => net.on ? (net.autre && net.autre.nom) || 'Ami' : nomDe(cfg.style), foe = () => net.on ? nomAmi(1) : nomDe(cfg.style);
const QUIPS = { // [il marque, il encaisse]
  gege: [['Et paf !', 'Ça, c’est du hockey !', 'T’as rien vu, hein ?'], ['Mouais, un coup de bol', 'Attends que je m’échauffe', 'Le palet a glissé']],
  mado: [['La patience, mon petit', 'Je t’attendais là', 'Encore une ?'], ['Tiens, un trou', 'Tu ne l’auras pas deux fois', 'Bien joué, petit']],
  nino: [['Tu regardais où ?', 'Une bande et ça rentre', 'Joli, non ?'], ['Pas mal', 'Je note', 'La prochaine est pour moi']],
  adrien: [['Je m’entraîne en VR, moi', 'Formé à la Villette', 'Un café, et je recommence'], ['On se cale un call après la réu ?', 'À date, je domine encore', 'J’ai pas bu mon café, ça compte pas']],
  andrea: [['Je l’ai vu venir', 'Mieux écrit qu’un nanar', 'La Villette, école de la vie'], ['Digne d’un bon nanar', 'Plus long que le Seigneur des Anneaux, ton tir', 'Attends, je finis mon café']],
};
const quip = me => { const q = net.on ? null : QUIPS[cfg.style]; if (!q || Math.random() < 0.3) return ''; const l = q[me ? 1 : 0]; return `${nomDe(cfg.style)} : « ${l[Math.floor(Math.random() * l.length)]} »`; };
const carnet = { zero() { this.vite = [0, 0]; this.bande = [0, 0]; this.film = null; }, manches: [0, 0], table: '' }; carnet.zero();
function V(x, y, z) { return BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(x, y, z), table.top.getWorldMatrix()); }

/* Le ralenti : les dernières positions sont gardées, puis rejouées sur la vraie table. */
const ralenti = {
  img: [], on: false, wait: 0,
  noter() { const p = sim.puck, c = sim.chute; this.img.push({ t: sim.time, d: [p.on || !c ? p.x : c.x, p.on || !c ? p.z : c.z + c.vz * c.t, p.a, sim.mal[0].x, sim.mal[0].z, sim.mal[1].x, sim.mal[1].z] }); while (this.img.length && this.img[0].t < sim.time - 3) this.img.shift(); },
  couper(team) { const fin = sim.time, t0 = Math.max(fin - 1.6, sim.touch.byTeam[team] - 0.35), k = this.img.filter(q => q.t >= t0); return k.length > 8 ? { k, vite: sim.touch.vite * 3.6 } : null; },
  jouer(film, wait, then) { if (!film) return then(); Object.assign(this, { film, on: true, vu: false, wait, t: film.k[0].t, then }); },
  finir() { if (!this.on) return; this.on = false; document.body.classList.remove('ralenti'); const f = this.then; this.then = null; if (f) f(); },
  couperCourt() { this.on = false; this.then = null; document.body.classList.remove('ralenti'); },
  update(dt) {
    if ((this.wait -= dt) > 0) return null; if (!this.vu) { this.vu = true; document.body.classList.add('ralenti'); say(this.film.vite < 6 ? 'Ralenti' : `Tir à ${Math.round(this.film.vite)} km/h`, xrOn ? 'A ou X pour passer' : 'touche pour passer', 30); }
    const K = this.film.k, fin = K[K.length - 1].t; this.t += dt * 0.34; if (this.t > fin) { this.finir(); return null; }
    let i = 1; while (i < K.length - 1 && K[i].t < this.t) i++; const a = K[i - 1], b = K[i], q = clamp((this.t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1), d = a.d.map((v, j) => v + (b.d[j] - v) * q);
    return { puck: { on: Math.abs(d[1]) < T.L / 2 + 0.07, x: d[0], z: d[1], a: d[2] }, mal: [{ x: d[3], z: d[4] }, { x: d[5], z: d[6] }] };
  }
};
match.on = (e, team, how) => { announce(e, team, how); if (net.on) net.relay(e, team, how); };
function announce(e, team, how) {
  if (state === 'accueil') { if (e === 'over') match.start(); return; }
  const me = team === 0, c = me ? COL.mint : COL.rose; if (e === 'start') Verdict.raz(); else Verdict.suivre(match.score[0], match.score[1]);
  if (e === 'goal') {
    const v = sim.touch.vite * 3.6 || 0, sien = how & 2; if (!sien) carnet.vite[team] = Math.max(carnet.vite[team], v); if (how & 1) carnet.bande[team]++;
    amb.salle(me ? 'but' : 'contre'); snd.chute(V(0, 0, me ? -T.L / 2 : T.L / 2)); say(me ? 'But !' : 'But de ' + foe(), sien ? 'contre son camp' : how & 1 ? 'par la bande' : quip(me), 1.7, c); if (me) { pulseAll(0.6, 120); vibre([30, 40, 60]); }
    if (!net.on) { const f = ralenti.couper(team); if (f) carnet.film = f; if (cfg.replay && f) ralenti.jouer(f, 0.75, () => { match.t = Math.min(match.t, 0.95); tais(); if (match.state === 'over') toMenu(); }); }
  }
  else if (e === 'start') { carnet.zero(); ralenti.couperCourt(); }
  else if (e === 'sept') say('Sept secondes', me ? 'le palet est pour toi' : 'le palet passe à ' + foe(), 1.5, c);
  else if (e === 'dead') say('On remet au centre', '', 0.8);
  else if (e === 'pose') { say(me ? 'À toi d’engager' : foe() + ' engage', '', 1.0, c); snd.hit('pose', 1, V(sim.wait.x, 0, sim.wait.z)); if (me) pulseAll(0.2, 20); }
  else if (e === 'serve') { ralenti.img.length = 0; snd.tick(true); pulseAll(0.3, 25); }
  else if (e === 'over') { over = team; snd.jingle(me); Verdict.rendre({ d: me ? 0 : 1, moi: match.score[0], lui: match.score[1], style: cfg.style, sansDit: net.on, nom: nomDe(cfg.style) }); setTimeout(() => amb.verdict(me), 500); const id = net.on ? net.code : cfg.style + cfg.level; if (carnet.table !== id) { carnet.table = id; carnet.manches = [0, 0]; } carnet.manches[team]++; if (!ralenti.on) setTimeout(toMenu, 1700); }
  boardDirty = true;
}
const enMatch = () => over === null && !atelier.on && match.state !== 'idle' && match.state !== 'over';
const fin = () => { const z = match.score[1 - over] === 0; return z ? over === 0 ? 'Fanny !' : 'Fanny' : Verdict.r ? Verdict.r.mot : over === 0 ? 'Gagné !' : 'Perdu'; };
const fanny = () => over === null ? '' : match.score[1 - over] ? Verdict.r ? Verdict.r.sous : '' : over === 0 ? `Zéro but pour ${foe()}, qui passe sous la table.` : 'Zéro but, tu passes sous la table.';
const bilan = () => { const [a, b] = carnet.vite, t = Math.max(a, b), [m, n] = carnet.manches, B = carnet.bande; return [...(t ? [['But le plus rapide', `${a >= b ? 'Toi' : who()}, ${Math.round(t)} km/h`]] : []), ...(B[0] + B[1] ? [['Buts par la bande', `${B[0]} à ${B[1]}`]] : []), ...(m + n > (net.on ? 0 : 1) ? [['Manches', `${m} à ${n}`]] : [])]; };

function lancer() { hidePanel(); tais(); ralenti.couperCourt(); snd.init(); eveil(true); state = 'jeu'; aide(); }
let startOk = false;
function play(resume) {
  if (atelier.on) { if (resume && !atelier.over) { lancer(); drawDom(); consigne(); return; } atelier.stop(); }
  apply(); lancer(); if (!resume) over = null;
  if (net.on) { // à deux : la partie part quand les deux sont prêts
    over = null; if (match.state === 'idle' || match.state === 'over') startOk = true; else if (!resume) { if (net.host) net.begin(); else net.tell({ k: 'raz' }); }
    if (!net.peerReady) say('En attente de ton ami', 'il doit lancer la partie aussi', 600);
  } else { demoBot.letGo(); bot.letGo(); if (!resume) { match.start(); if (xrOn) { match.t = 2.8; say('Prends le poussoir', 'pose ta main dessus, il la suit', 1.8); } } }
  drawDom(); boardDirty = true;
}
function toMenu() { if (state !== 'jeu') return; state = 'menu'; lacher(); drawDom(); showPanel('menu'); }
function pause() { if (state !== 'jeu') return; if (ralenti.on) { ralenti.finir(); if (state !== 'jeu') return; } if (annexe()) vue = avant; state = 'menu'; lacher(); bot.letGo(); showPanel('menu'); drawDom(); }
function home() {
  finPlace(); atelier.stop(); ralenti.couperCourt(); eveil(false); tais(); if (annexe()) vue = 'accueil'; lacher(); hidePanel(); if (net.on) { state = 'menu'; table.freeze(true); drawDom(); return; }
  state = 'accueil'; over = null; table.freeze(false); table.root.position.setAll(0); table.root.rotation.y = 0; table.freeze(true); bot.letGo(); bot.setLevel(1, 'neutre'); match.opt.target = 7; match.start(); drawDom();
}
/* ---------- entraînement ---------- */
let geste = 'parade';
function entrainer(k) { geste = k; if (!net.on) match.stop(); over = null; apply(); lancer(); atelier.start(k); drawDom(); consigne(); }
function finAtelier() { atelier.stop(); lacher(); tais(); if (xrOn) { state = 'menu'; showPanel('menu'); vers('ateliers'); drawDom(); } else { vue = 'atelier'; home(); } }
const astuce = () => xrOn ? atelier.d.ar : atelier.d.ecran;
function consigne() {
  const a = atelier; if (!a.on) return; $('c-nom').textContent = a.d.nom; $('c-but').textContent = a.d.but; $('c-aide').textContent = astuce();
  $('c-points').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < a.hist.length ? (a.hist[i] ? 'ok' : 'non') : i === a.hist.length ? 'ici' : ''}"></i>`).join(''); boardDirty = true;
}
atelier.onStep = consigne;
atelier.onResult = (ok, why) => { say(ok ? ['Bien !', 'Joli !', 'Voilà !'][Math.floor(Math.random() * 3)] : 'Raté', why, 0.8, ok ? COL.mint : COL.rose); snd.tick(ok); if (ok) { pulseAll(0.5, 60); vibre(25); } consigne(); };
atelier.onDone = () => setTimeout(() => { if (atelier.on && atelier.over && state === 'jeu') { state = 'menu'; lacher(); drawDom(); if (xrOn) showPanel('menu'); } }, 700);
const aide = () => { $('aide').classList.remove('lu'); clearTimeout(aide.h); aide.h = setTimeout(() => $('aide').classList.add('lu'), 6000); };

/* ============================================================
   MANETTES : le poussoir vient sous la main et reste collé à la table
   ============================================================ */
const FONT = 'Jost, Futura, system-ui, sans-serif', AFFICHE = '"Abril Fatface", Didot, Georgia, serif';
const EMAIL = { vert: '#15314f', vert2: '#20466d', creme: '#f4ecd8', doux: '#b7c6d6', encre: '#10233a', filet: 'rgba(244,236,216,.34)', rouge: '#a3242c', bleu: '#234f9e' };
/*@MANETTES@*/
const panel = mkPanel('panneau', 0.84, 0.658, 1200, 940), board = mkPanel('score', 0.52, 0.17, 1040, 340);
panel.m.position.set(0, 1.44, 0.02); panel.m.rotation.x = -0.10; board.m.rotation.x = -0.12;
const lp = {};
function drop(h) { h.mal = false; h.halo.isVisible = false; }
function lacher() { for (const h of hands) drop(h); flat.id = null; const m = sim.mal[0]; m.tx = m.x; m.tz = m.z; }
function hold(h, dt) { // approcher la main suffit ; de plus loin, une gâchette l'attire
  const l = toTable(h, lp), m = sim.mal[0], bord = T.L / 2 + 0.06, x = l.x, z = bord - (bord - l.z) * cfg.allonge, autre = hands.find(o => o !== h && o.mal), d = Math.hypot(x - m.x, z - m.z), serre = h.sqDown || h.trDown;
  if (h.mal) {
    if (l.y > 0.34 || Math.abs(x) > T.W / 2 + 0.35 || z > bord + 0.35) { drop(h); pulse(h, 0.15, 10); return; }
    const q = Math.exp(-dt * 9); h.dx *= q; h.dz *= q; m.tx = clamp(lisse(h.fx, x, dt, 9, 60) + h.dx, -T.W, T.W); m.tz = clamp(lisse(h.fz, z, dt, 9, 60) + h.dz, -T.L, T.L); // rattrape l'écart en douceur
  } else if (l.y < 0.20 && (d < 0.09 && !autre || serre && d < 0.45) || serre && l.y < 0.5 && !autre && d < 0.45) {
    if (autre) drop(autre); h.mal = true; h.dx = m.x - x; h.dz = m.z - z; h.fx = {}; h.fz = {}; pulse(h, 0.45, 18);
  }
}
function repere() { // l'anneau autour du poussoir tant que personne ne le tient
  const libre = !hands.some(h => h.mal), H = hands[1].halo; hands[0].halo.isVisible = false; H.isVisible = libre && state === 'jeu' && !ralenti.on; if (H.isVisible) { const k = 1 + 0.10 * Math.sin(performance.now() / 170); H.position.set(sim.mal[0].x, 0.012, sim.mal[0].z); H.scaling.set(k, 1, k); }
}

/* ============================================================
   PANNEAU 3D ET TABLEAU DE SCORE
   ============================================================ */
const blue = () => net.on && !net.host, sides = () => blue() ? [EMAIL.bleu, EMAIL.rouge] : [EMAIL.rouge, EMAIL.bleu]; // l'invité porte le bleu sur les deux écrans
let page = 'menu', depuis = 'menu'; const vers = p => { page = p; drawMenu(); };
function drawMenu() {
  const P = panel, g = P.g, M = 60, W = P.pw - M * 2, libre = !net.on && !atelier.on && over === null && match.state === 'idle', opt = k => OPTIONS.find(o => o.k === k); backdrop(P);
  const titre = (t, retour) => { text(g, t, M, 98, 72, 400, EMAIL.creme, 'left', AFFICHE); if (retour) button(P, P.pw - M - 200, 60, 200, 74, 'Retour', false, retour); };
  const dit = (defaut, y) => { const h = P.btn.find(b => b.d && hands.some(o => o.hot && o.hot.id === b.id)); wrap(g, (h ? h.d : defaut).replace(/^./, c => c.toUpperCase()), M, y, W, 32, 40, h ? COL.mint : EMAIL.doux); };
  const ligne = (nom, v, on, fn, y, h, x0 = 400) => { text(g, nom, M, y + h / 2, 32, 400, EMAIL.creme); const n = v.length, bw = (P.pw - M - x0 - (n - 1) * 12) / n; v.forEach((q, i) => button(P, x0 + i * (bw + 12), y, bw, h, q[1], on(q[0]), () => fn(q[0]), false, '', q[2])); };
  const action = (t, fn) => button(P, M, 684, W, 108, t, false, fn, true), fini = () => P.t.update();
  const barre = () => { const ouvre = p => () => { depuis = page; vers(p); }, L = [...(net.on ? [[voix.mic ? 'Couper le micro' : 'Ouvrir le micro', () => voix.toggle()]] : []), ['Préférences', ouvre('reglages')], ['Règles du jeu', ouvre('regles')], ['Déplacer la table', deplacer], ['Quitter l’AR', () => xr.baseExperience.exitXRAsync()]], w = (W - (L.length - 1) * 12) / L.length; L.forEach(([t, f], i) => button(P, M + i * (w + 12), 846, w, 68, t, false, f)); };
  if (page === 'reglages') { titre('Préférences', () => vers(depuis)); const l = options(); l.forEach((o, i) => ligne(o.label, o.v, v => cfg[o.k] === v, v => setOpt(o.k, v), 176 + i * 88, 68)); dit('Vise un choix pour savoir ce qu’il change.', 862); if (perf.fps) text(g, `${perf.fps} images/s${net.on ? ', délai ' + lag() + ' ms' : ''}`, P.pw - M - 224, 98, 26, 400, EMAIL.doux, 'right'); return fini(); }
  if (page === 'regles') { titre('Règles du jeu', () => vers(depuis)); if (invite()) text(g, 'fixées par ton ami', P.pw - M - 224, 98, 28, 400, EMAIL.doux, 'right'); LOIS.forEach((o, i) => ligne(o.label, o.v, v => loi(o.k) === v, v => setOpt(o.k, v), 200 + i * 116, 84)); dit('Vise un choix pour savoir ce qu’il change.', 720); return fini(); }
  if (page === 'ateliers' && !atelier.on) { titre('Entraînement', () => vers('accueil')); text(g, 'Choisis un geste, il démarre tout de suite. Dix essais.', M, 178, 32, 400, EMAIL.doux); let y = 226; for (const [k, d] of Object.entries(GESTES)) { button(P, M, y, W - 150, 126, d.nom, false, () => entrainer(k), false, d.but); const b = atelier.best[k]; text(g, b ? `${b}/10` : '–', P.pw - M, y + 64, 50, 400, b ? COL.mint : EMAIL.doux, 'right', AFFICHE); y += 142; } return fini(); }
  if (atelier.on) {
    const a = atelier, L = Object.keys(GESTES), suite = L[(L.indexOf(a.k) + 1) % L.length]; titre(a.over ? `${a.ok} sur 10` : a.d.nom);
    wrap(g, a.over ? (a.record ? 'Ton meilleur score sur ce geste.' : `Ton meilleur score est ${a.best[a.k] || a.ok} sur 10.`) : a.d.but, M, 200, W, 44, 54, EMAIL.creme); wrap(g, a.d.ar, M, 330, W, 40, 50, EMAIL.doux);
    action(a.over ? 'Recommencer' : 'Reprendre', () => a.over ? entrainer(a.k) : play(true)); button(P, M, 826, W / 2 - 8, 80, 'Suivant : ' + GESTES[suite].nom, false, () => entrainer(suite)); button(P, M + W / 2 + 8, 826, W / 2 - 8, 80, 'Terminer', false, finAtelier); return fini();
  }
  if (libre && (page === 'accueil' || page === 'menu' && vue !== 'solo')) {
    page = 'accueil'; titre('Air Hockey'); text(g, 'Comment veux-tu jouer ?', M, 178, 38, 400, EMAIL.doux);
    [['Contre un bot', 'six adversaires, quatre niveaux', () => vers('solo')], ['À deux', 'retour à la page pour inviter un ami', () => { vue = 'duo'; xr.baseExperience.exitXRAsync(); }], ['Entraînement', 'quatre gestes, dix essais', () => vers('ateliers')]].forEach((q, i) => button(P, M, 226 + i * 158, W, 142, q[0], false, q[2], false, q[1])); if (memo.vu) text(g, 'La table a retrouvé sa place.', M, 738, 32, 400, EMAIL.doux); barre(); return fini();
  }
  if (libre) { page = 'solo'; titre('Contre un bot', () => vers('accueil')); const bw = (W - 32) / 3; opt('style').v.forEach((v, i) => button(P, M + (i % 3) * (bw + 16), 170 + (i / 3 | 0) * 146, bw, 128, v[1], cfg.style === v[0], () => setOpt('style', v[0]), false, v[2])); ligne('Niveau', opt('level').v, v => cfg.level === v, v => setOpt('level', v), 482, 72, 250); dit(opt('level').v[cfg.level][2], 596); text(g, DUREE(), M, 640, 30, 400, EMAIL.doux); action(`Jouer contre ${who()}`, () => play(false)); barre(); return fini(); }
  page = 'menu'; titre(over !== null ? fin() : net.on && match.state === 'idle' ? 'Table ' + net.code : 'Pause'); let y = 170; const w = (W - 14) / 2, h = net.on ? 180 : 150, mid = y + h / 2;
  [['Toi', match.score[0], 'Lance quand tu veux'], [who(), match.score[1], net.cut ? 'Liaison coupée' : net.peerReady ? 'Prêt, il t’attend' : 'Pas encore prêt']].forEach((t, i) => { const x = M + i * (w + 14); rr(g, x, y, w, h, 12); g.fillStyle = sides()[i]; g.fill(); text(g, t[0], x + 32, net.on ? mid - 28 : mid, t[0].length > 8 ? 48 : 62, 400, EMAIL.creme, 'left', AFFICHE); if (net.on) text(g, t[2], x + 34, mid + 44, 34); if (!net.on || match.state !== 'idle') text(g, `${t[1]}`, x + w - 36, mid + 6, 120, 400, EMAIL.creme, 'right', AFFICHE); });
  y += h + 40; const change = () => { over = null; match.stop(); vers('solo'); drawDom(); }, deux = (a, b) => { const l = [a, b].filter(Boolean), lw = (W - (l.length - 1) * 14) / l.length; l.forEach((q, i) => button(P, M + i * (lw + 14), 596, lw, 70, q[0], false, q[1])); };
  if (over !== null) { if (fanny()) { text(g, fanny(), M, y, 36, 400, EMAIL.creme, 'left', FONT, W); y += 52; } for (const [l, v] of bilan()) { text(g, l, M, y + 14, 34, 400, EMAIL.doux); text(g, v, P.pw - M, y + 14, 38, 600, EMAIL.creme, 'right'); y += 56; } if (!net.on) deux(['Changer d’adversaire', change]); action('Revanche', () => play(false)); }
  else if (net.on) { wrap(g, match.state !== 'idle' ? 'La partie reprend quand vous êtes prêts tous les deux.' : `Tu joues les ${net.host ? 'rouges' : 'bleus'}. ${abrege()} La partie démarre quand vous êtes prêts tous les deux.`, M, y + 6, W, 34, 44, EMAIL.doux); if (voix.err) text(g, 'Micro refusé. Quitte l’AR pour l’autoriser.', M, 600, 32, 400, COL.rose); action('Je suis prêt', () => play(match.state !== 'idle')); }
  else { wrap(g, `Contre ${who()}, niveau ${opt('level').v[cfg.level][1]}. ${abrege()}`, M, y + 6, W, 38, 48, EMAIL.doux); deux(['Recommencer', () => play(false)], ['Changer d’adversaire', change]); action('Reprendre', () => play(true)); }
  barre(); fini();
}
function deplacer() { table.freeze(false); state = 'placement'; showPanel('placement'); }
function drawPlacement() {
  const P = panel, g = P.g, M = 60, W = P.pw - M * 2; backdrop(P); text(g, 'Place la table', M, 104, 78, 400, EMAIL.creme, 'left', AFFICHE);
  [['Attrape-la', 'Vise la table, garde la gâchette appuyée, elle suit ta main.'], ['Tourne-la', 'Serre des deux mains et pivote, ou pousse le stick droit de côté.'], ['Ajuste', 'Stick gauche pour glisser, stick droit haut et bas pour la hauteur.']].forEach((l, i) => { const y = 214 + i * 150; g.beginPath(); g.arc(M + 34, y + 22, 34, 0, 7); g.fillStyle = COL.mint; g.fill(); text(g, String(i + 1), M + 34, y + 24, 44, 400, EMAIL.encre, 'center', AFFICHE); text(g, l[0], M + 96, y, 46, 600); wrap(g, l[1], M + 96, y + 50, W - 100, 36, 42, EMAIL.doux); });
  wrap(g, 'Tes pas sont dessinés au sol, à un bout de la table. Garde de la place autour de tes coudes.', M, 676, W, 34, 42, EMAIL.creme); const y = P.ph - 166; button(P, M, y, 420, 106, 'Remettre devant moi', false, () => { const h = table.root.position.y; placeFront(); table.root.position.y = h; pulseAll(0.3, 20); }); button(P, M + 434, y, W - 434, 106, 'C’est bon', false, placed, true); P.t.update();
}
function placed() { ancrer(); prete(); }
function prete() { finPlace(); table.freeze(true); if (vue === 'atelier' && !net.on && !atelier.on) return entrainer(geste); state = 'menu'; showPanel('menu'); pulseAll(0.4, 30); drawDom(); }
function showPanel(k) { page = 'menu'; panel.kind = k; panel.m.isVisible = xrOn; board.m.isVisible = false; for (const h of hands) { h.hot = null; h.drag = null; } if (xrOn) k === 'menu' ? drawMenu() : drawPlacement(); }
function hidePanel() { panel.kind = ''; panel.m.isVisible = false; for (const h of hands) { h.ray.isVisible = false; h.hot = null; } }
function drawBoard() {
  const P = board, g = P.g, plaque = () => { rr(g, 4, 4, P.pw - 8, P.ph - 8, 26); g.fillStyle = EMAIL.vert; g.fill(); rr(g, 18, 18, P.pw - 36, P.ph - 36, 16); g.lineWidth = 3; g.strokeStyle = EMAIL.filet; g.stroke(); }; g.clearRect(0, 0, P.pw, P.ph);
  if (msg && performance.now() < msg.until) { plaque(); let z = 118; g.font = `400 ${z}px ${AFFICHE}`; const w = g.measureText(msg.t).width; if (w > P.pw - 90) z *= (P.pw - 90) / w; text(g, msg.t, P.pw / 2, msg.sub ? 136 : 172, z, 400, msg.c, 'center', AFFICHE); if (msg.sub) text(g, msg.sub, P.pw / 2, 252, msg.sub.length > 34 ? 40 : 50, 400, EMAIL.creme, 'center'); }
  else if (atelier.on) { msg = null; const a = atelier; plaque(); text(g, a.d.nom, 52, 76, 66, 400, EMAIL.creme, 'left', AFFICHE); wrap(g, a.d.but, 52, 146, P.pw - 104, 40, 46, EMAIL.creme); wrap(g, a.d.ar, 52, 246, P.pw - 104, 34, 40, EMAIL.doux); for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(P.pw - 60 - (9 - i) * 38, 74, 12, 0, 7); g.lineWidth = 3; g.strokeStyle = EMAIL.creme; if (i < a.hist.length) { g.fillStyle = a.hist[i] ? COL.mint : EMAIL.rouge; g.fill(); } g.stroke(); } }
  else { msg = null; const c = sides(), m = P.pw / 2; rr(g, 4, 4, P.pw - 8, P.ph - 8, 26); g.save(); g.clip(); g.fillStyle = c[0]; g.fillRect(0, 0, m, P.ph); g.fillStyle = c[1]; g.fillRect(m, 0, m, P.ph); g.restore(); text(g, 'Toi', 56, 172, 64); const q = who().split(' '); q.slice(0, 2).forEach((t, i) => text(g, t, P.pw - 56, q.length > 1 ? 140 + i * 62 : 172, q.length > 1 ? 54 : 62, 400, EMAIL.creme, 'right')); text(g, `${match.score[0]}`, m - 46, 180, 230, 400, EMAIL.creme, 'right', AFFICHE); text(g, `${match.score[1]}`, m + 46, 180, 230, 400, EMAIL.creme, 'left', AFFICHE); }
  P.t.update();
}
/*@MENU-CASQUE@*/
const casque = MenuCasque({
  scene, mains: () => hands, tete: () => xr.baseExperience.camera, pulse, tic: () => snd.tick(false), quitter: () => xr.baseExperience.exitXRAsync(), theme: { fond: EMAIL.vert, fond2: '#20466d', texte: EMAIL.creme, doux: EMAIL.doux, filet: EMAIL.filet, fort: EMAIL.creme, surFort: EMAIL.encre, rayon: COL.mint, police: FONT, affiche: AFFICHE, rond: 12 }, panneau: panel.m,
  pret: () => xrOn && !needPlace && state !== 'accueil', enJeu: () => state === 'jeu', pause, auto: () => state === 'menu' && panel.kind === 'menu' && page === 'menu' && (enMatch() || atelier.on && !atelier.over),
  occupee: h => h.mal || !!h.drag, ou: p => BABYLON.Vector3.TransformCoordinatesToRef(new BABYLON.Vector3(-0.72, 1.10, 0.10), table.root.computeWorldMatrix(true), p),
  perte: jeux => net.on ? jeux ? `Tu quittes la table et ${nomAmi()} se retrouve seul.` : '' : enMatch() && jeux ? 'Le match en cours sera perdu.' : '',
  menu: () => {
    const placement = state === 'placement', vif = enMatch() && !placement, ex = atelier.on && !placement, S = match.score, va = p => () => { showPanel('menu'); depuis = 'menu'; vers(p); };
    return {
      titre: vif || ex ? 'Pause' : 'Menu', fort: (vif || ex && !atelier.over) && { t: 'Reprendre', f: () => play(true) }, infos: vif ? `Toi ${S[0]}, ${who()} ${S[1]}.${net.on ? ' La partie reprend quand vous êtes prêts tous les deux.' : ''}` : ex ? atelier.d.nom + '. ' + atelier.d.but : '',
      liste: [
        ...(vif && !net.on ? [{ t: 'Recommencer', sur: { t: 'Recommencer ?', x: 'Le score repart à zéro.', oui: 'Oui, recommencer' }, f: () => play(false) }, { t: 'Changer d’adversaire', sur: { t: 'Changer d’adversaire ?', x: 'Le match en cours sera perdu.', oui: 'Oui, changer' }, f: () => { over = null; match.stop(); state = 'menu'; showPanel('menu'); vers('solo'); drawDom(); } }] : []),
        ex && { t: 'Recommencer', f: () => entrainer(atelier.k) }, ex && { t: 'Terminer l’exercice', f: finAtelier }, net.on && { t: voix.mic ? 'Couper le micro' : 'Ouvrir le micro', f: () => { voix.toggle(); return true; } },
        ...(placement ? [{ t: 'Remettre devant moi', f: () => { const y = table.root.position.y; placeFront(); table.root.position.y = y; } }] : state === 'menu' ? [{ t: 'Déplacer la table', f: deplacer }, ...(ex ? [] : [{ t: 'Préférences', f: va('reglages') }, { t: 'Règles du jeu', f: va('regles') }])] : [])]
    };
  }
});
const _inv = new BABYLON.Matrix(), _o = new BABYLON.Vector3(), _d = new BABYLON.Vector3();
function pointPanel() {
  let changed = false; panel.m.computeWorldMatrix(true).invertToRef(_inv);
  for (const h of hands) {
    const prev = h.hot; h.hot = null; let len = 0.35;
    if (h.ok) {
      BABYLON.Vector3.TransformCoordinatesToRef(h.ro, _inv, _o); BABYLON.Vector3.TransformNormalToRef(h.rd, _inv, _d); const t = -_o.z / _d.z;
      if (t > 0 && t < 5) { const x = (_o.x + _d.x * t) / panel.w, y = (_o.y + _d.y * t) / panel.h; if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) { len = t; const px = (x + 0.5) * panel.pw, py = (0.5 - y) * panel.ph; h.hot = panel.btn.find(b => px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) || null; } }
      if (state === 'placement' && len === 0.35) { const v = vise(h); if (v) len = v.t; } h.ray.isVisible = true; rayon(h, len);
    } else h.ray.isVisible = false;
    if ((prev && prev.id) !== (h.hot && h.hot.id)) { changed = true; if (h.hot) pulse(h, 0.1, 6); }
  }
  for (const h of hands) if (h.ok && h.hot && h.trDown) { const f = h.hot.fn; h.sqDown = h.trDown = false; pulse(h, 0.35, 14); snd.tick(false); f(); return; }
  if (changed) panel.kind === 'menu' ? drawMenu() : panel.kind === 'placement' && drawPlacement();
}

/* ============================================================
   SANS CASQUE : le poussoir suit la souris ou le doigt
   ============================================================ */
const flat = { id: null, x: 0, z: 0.58, doigt: false, bouge: false };
const surTable = e => { const r = scene.createPickingRay(e.clientX, e.clientY, BABYLON.Matrix.Identity(), cam), t = (FIELD_H + 0.02 - r.origin.y) / r.direction.y; return t > 0 ? { x: r.origin.x + r.direction.x * t, z: r.origin.z + r.direction.z * t } : null; };
const suivreDoigt = e => { const p = surTable(e); if (!p) return; flat.x = clamp(p.x, -T.W / 2, T.W / 2); flat.z = clamp(p.z - (e.pointerType === 'touch' ? 0.075 : 0), 0, T.L / 2); flat.bouge = true; }; // au doigt, le poussoir est un peu devant pour rester visible
canvas.addEventListener('pointerdown', e => { if (xrOn || state !== 'jeu') return; if (ralenti.on && ralenti.vu) return ralenti.finir(); if (flat.id !== null) return; flat.id = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } suivreDoigt(e); });
canvas.addEventListener('pointermove', e => { if (xrOn || state !== 'jeu') return; if (e.pointerType === 'mouse' || e.pointerId === flat.id) suivreDoigt(e); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.pointerId === flat.id) flat.id = null; });
addEventListener('keydown', e => { if (e.key === 'Escape') pause(); else if (e.key === ' ' && state === 'jeu' && ralenti.on && ralenti.vu) { e.preventDefault(); ralenti.finir(); } });
const vibre = ms => { if (cfg.vibre && !xrOn && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };
let veille = null; async function eveil(on) { try { if (on && navigator.wakeLock && !veille) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!on && veille) await veille.release(); } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'jeu' && !net.on && !xrOn) pause(); } else { lastT = performance.now(); if (state === 'jeu') eveil(true); } });
// caméra : derrière le joueur, reculée juste assez pour que toute la table tienne à l'écran
let cadreVu = '';
function cadrer() {
  const w = innerWidth, h = innerHeight, cle = w + 'x' + h; if (cle === cadreVu && cam.vue === 'jeu') return; cadreVu = cle; cam.vue = 'jeu'; const port = w < h, a = port ? 1.16 : 0.92, asp = w / h, tan = Math.tan(cam.fov / 2), haut = port ? 0.80 : h < 480 ? 0.95 : 0.88, large = port ? 0.985 : 0.9, X = T.W / 2 + 0.065, Z = T.L / 2 + 0.13, ca = Math.cos(a), sa = Math.sin(a);
  let lo = 1, hi = 8, zc = 0; for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2, pr = z => { const v = d - z * ca; return [-z * sa / v / tan, X / v / tan / asp]; }, A = pr(Z), B = pr(-Z), milieu = (A[0] + B[0]) / 2, H = (B[0] - A[0]) / 2; if (H < haut && A[1] < large) { hi = d; zc = milieu; } else lo = d; }
  const dz = -zc * tan * hi / sa * 0.92 + (port ? 0.02 : 0); cam.position.set(0, FIELD_H + hi * sa, hi * ca + dz); cam.setTarget(new BABYLON.Vector3(0, FIELD_H, dz));
}

/* ============================================================
   FLUIDITÉ : la qualité baisse d'un cran quand l'appareil peine
   ============================================================ */
const perf = { q: 0, n: 0, slow: 0, t: 0, fps: 0, hz: 60, rest: 2 }, KEY = () => 'airhockey-q-' + (xrOn ? 'ar' : 'ecran');
function setQuality(q) { perf.q = q; perf.rest = 2; perf.n = perf.slow = perf.t = 0; table.quality(q); if (xrOn) { const s = xr && xr.baseExperience.sessionManager.session, l = s && s.renderState && s.renderState.baseLayer; if (l && 'fixedFoveation' in l) l.fixedFoveation = [0.35, 0.7, 1, 1][q]; } else engine.setHardwareScalingLevel(BASE * [1, 1.15, 1.4, 1.9][q]); }
function startQuality() { let q = 0; if (cfg.gfx === 'fluide') q = 2; else if (cfg.gfx === 'auto') try { q = clamp(+localStorage.getItem(KEY()) || 0, 0, 3); } catch (e) { } if (!xrOn) perf.hz = 60; setQuality(q); }
function watch(raw) {
  if (raw > 0.5) return; perf.n++; perf.t += raw; if (raw > 1.35 / perf.hz) perf.slow++; if (perf.t < 1.5) return; perf.fps = Math.round(perf.n / perf.t); const bad = perf.slow / perf.n; perf.n = perf.slow = perf.t = 0; measure(); if (perf.rest > 0) { perf.rest--; return; }
  if (cfg.gfx === 'auto' && bad > 0.2 && perf.q < 3) { setQuality(perf.q + (perf.fps < perf.hz * 0.5 && perf.q < 2 ? 2 : 1)); try { localStorage.setItem(KEY(), perf.q); } catch (e) { } }
}
const lag = () => Math.max(0, Math.round(net.ping * 1000 - 1000 / Math.max(20, perf.fps || 60)));
function measure() { const l = lag(), q = l < 45 ? 0 : l < 110 ? 1 : 2; $('mesure').dataset.l = q; $('mesure').textContent = net.on ? `Liaison ${['bonne', 'moyenne', 'faible'][q]}, ${l} ms · ${perf.fps} images/s` : ''; }

/* ============================================================
   BOUCLE
   ============================================================ */
// Vibration d'impact : un seul coup par choc, le plus fort. Les petits contacts qui suivent ne le coupent pas.
const impact = { fin: 0, v: 0 };
function choc(v, now) {
  if (v < 0.12 || now < impact.fin && v < impact.v * 1.3) return; const f = clamp(v / 4, 0, 1), ms = Math.round(40 + 25 * f); impact.v = v; impact.fin = now + ms + 30;
  if (cfg.vibre) for (const h of hands) if (h.mal) pulse(h, 0.30 + 0.45 * Math.sqrt(f), ms); vibre(Math.round(18 + 27 * f));
}
let shownScore = '', demoT = 0, lastT = performance.now(), xr = null, needPlace = 0;
const fige = dt => { const on = sim.puck.on; sim.puck.on = false; for (const m of sim.mal) { m.tx = m.x; m.tz = m.z; } sim.step(dt); sim.puck.on = on; };
function update(now) {
  const raw = (now - lastT) / 1000, dt = clamp(raw, 0.001, 0.1); lastT = now; watch(raw);
  if (xrOn) {
    const sm = xr.baseExperience.sessionManager; if (sm.session.visibilityState === 'hidden') { if (net.on) net.setReady(false); return; } // casque retiré ou menu système
    if (sm.currentFrame) { casque.avant(); readPads(sm.currentFrame, sm.referenceSpace); }
    if (needPlace && xr.baseExperience.camera.position.y > 0.3) { if (needPlace > 1) needPlace--; else if (retrouver()) { needPlace = 0; table.root.setEnabled(true); prete(); } else if (!memo.dem || now > memo.fin) { needPlace = 0; placeFront(); table.root.setEnabled(true); showPanel('placement'); } }
    if (!needPlace && memo.a) suivre(); casque.image(); if (panel.m.isVisible && !casque.ouvert) pointPanel();
    if (state === 'placement' && !needPlace && !casque.ouvert) { place(dt); if (hands.some(h => h.ok && h.aDown)) placed(); }
    if (state === 'jeu') { if (ralenti.on && ralenti.vu && hands.some(h => h.ok && h.aDown)) ralenti.finir(); for (const h of hands) h.ok ? hold(h, dt) : drop(h); } repere();
  } else if (state === 'jeu') { sim.mal[0].tx = flat.x; sim.mal[0].tz = flat.z; }
  let film = null; sim.vis = net.on ? net.off : null;
  if (ralenti.on) { film = ralenti.update(dt); if (state === 'jeu') { if (!ralenti.vu) { bot.update(dt); sim.step(dt); } } }
  else if (net.on) duo(dt, now);
  else if (atelier.on) { if (state === 'jeu') { atelier.before(dt); sim.step(dt, h => atelier.update(h)); } else fige(dt); }
  else if (state === 'accueil') { demoBot.update(dt); bot.update(dt); sim.step(dt, h => match.update(h)); }
  else if (state === 'jeu') { bot.update(dt); sim.step(dt, h => match.update(h)); if (match.state === 'play' || sim.puck.on) ralenti.noter(); }
  else fige(dt);

  const quiet = state === 'accueil' || !!film, p = sim.puck;
  let coup = 0; for (const e of sim.events) { if (quiet) break; if (e.k !== 'but') snd.hit(e.k, e.v, V(e.x, 0, e.z)); if (e.k === 'frappe' && e.team === 0) coup = Math.max(coup, e.v); } sim.events.length = 0; if (coup) choc(coup, now);
  if (snd.ctx) { snd.frame(quiet || !p.on || state !== 'jeu' ? 0 : Math.hypot(p.vx, p.vz) * 0.42, true, V(p.x, 0, p.z), 0, V(0, 0, 0)); snd.souffle(state === 'jeu', V(0, -0.2, 0)); }
  amb.frame(dt, cfg.ambiance && cfg.sound && (xrOn || state === 'jeu' || state === 'menu' && !!snd.ctx));
  table.sync(film); table.setScore(match.score, 1 - Math.exp(-dt * 7)); avatar.update(net, dt, xrOn || innerWidth > innerHeight); if (net.on) avatar.habit.vivre(net.autre || Id.inconnu(), voix.niveau(), dt);
  if (msg && now > msg.until) boardDirty = true;
  if (xrOn) { board.m.isVisible = state === 'jeu'; board.m.scaling.setAll(atelier.on ? 1.8 : 1.35); if (net.on) board.m.position.set(-0.80, 1.22, -0.55); else board.m.position.set(0, atelier.on ? 1.36 : 1.24, -1.02); board.m.rotation.y = net.on ? 0.5 : 0; if (boardDirty && board.m.isVisible) { boardDirty = false; drawBoard(); } }
  else {
    if (state === 'jeu') { cadrer(); const t = matchMedia('(pointer:coarse)').matches ? 'Glisse le doigt, le poussoir rouge le suit.' : 'Bouge la souris, le poussoir rouge la suit.', q = blue() ? t.replace('rouge', 'bleu') : t; if ($('aide').textContent !== q) $('aide').textContent = q; }
    else { demoT += dt; cam.vue = ''; const port = innerWidth < innerHeight, a = 0.62 + Math.sin(demoT * 0.11) * 0.42, d = port ? 3.3 : 2.3, s = port ? 0 : 0.62; cam.position.set(Math.sin(a) * d, FIELD_H + d * 0.62, Math.cos(a) * d); cam.setTarget(new BABYLON.Vector3(-Math.cos(a) * s, FIELD_H - (port ? 0.72 : 0.08), Math.sin(a) * s)); }
    const sc = match.score.join('-'); if (sc !== shownScore) { shownScore = sc; $('pj').textContent = match.score[0]; $('pb').textContent = match.score[1]; }
  }
  if (snd.ctx) { const c = scene.activeCamera; snd.listener(c.globalPosition, c.getForwardRay(1).direction, BABYLON.Vector3.UpReadOnly); }
}
scene.onBeforeRenderObservable.add(() => update(performance.now()));

/* ============================================================
   PARTIE À DEUX
   ============================================================ */
function local(p, q, o) { const r = table.root, a = r.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = p.x - r.position.x, dz = p.z - r.position.z; _qi.set(0, Math.sin(-a / 2), 0, Math.cos(-a / 2)); _qi.multiplyToRef(q, _q); o[0] = c * dx - s * dz; o[1] = p.y - r.position.y; o[2] = s * dx + c * dz; o[3] = _q.x; o[4] = _q.y; o[5] = _q.z; o[6] = _q.w; return o; }
const avH = new Array(7).fill(0), avP = [new Array(7).fill(0), new Array(7).fill(0)];
function duo(dt) {
  net.setReady(state === 'jeu'); net.before(dt);
  if (net.live) { if (net.host && startOk && (match.state === 'idle' || match.state === 'over')) { startOk = false; net.begin(); match.t = 1.9; } sim.step(dt, h => { net.take(); match.update(h); }); net.after(dt); }
  else { const on = sim.puck.on; sim.puck.on = false; sim.step(dt); sim.puck.on = on; }
  if (xrOn) { const c = xr.baseExperience.camera; net.av.head = local(c.position, c.rotationQuaternion, avH); hands.forEach((h, i) => { net.av.hands[i] = h.mal ? { k: 2 } : h.ok ? { k: 1, p: local(h.p, h.q, avP[i]) } : { k: 0 }; }); } else { net.av.head = null; net.av.hands[0] = { k: 0 }; net.av.hands[1] = { k: 2 }; }
  net.send();
}
function teams() { const b = blue(); table.swapTeams(b); avatar.color(b ? '#b3262e' : '#1f57b8'); document.body.classList.toggle('bleu', b); boardDirty = true; }
net.onEvent = (e, v) => {
  if (e === 'connecte' || e === 'retour' || e === 'parti') teams(); if (e === 'connecte' || e === 'retour') net.tell(Id.dire());
  if (e === 'coupe') { voix.cut(); msg = null; if (state === 'jeu') say('Liaison coupée', 'on garde la table, ton ami revient', 600, COL.rose); drawDom(); return; }
  const lu = q => [num(q.s[0], 0, 99), num(q.s[1], 0, 99)];
  if (e === 'retour') { const q = net.resume; net.resume = null; if (q && !net.host) { match.score = lu(q).reverse(); match.state = q.jeu ? 'attente' : match.state === 'over' ? 'over' : 'idle'; sim.off(); sim.wait = null; } if (net.host && !['idle', 'over'].includes(match.state)) match.serve(1.5); tais(); if (state === 'jeu') say('Te revoilà', '', 1.2); voix.back(); }
  else if (e === 'connecte') {
    const q = net.resume; net.resume = null; if (atelier.on) atelier.stop(); ralenti.couperCourt(); demoBot.letGo(); bot.letGo(); lacher(); match.stop(); match.net = net; match.score = [0, 0]; over = null; startOk = false; if (q) { match.score = q.garde ? lu(q) : lu(q).reverse(); if (q.jeu) match.state = 'attente'; }
    if (state !== 'placement') state = 'menu'; vue = 'duo'; apply(); snd.tick(true); if (xrOn && state === 'menu') showPanel('menu');
  }
  else if (e === 'parti') { voix.quit(); net.vers = null; match.stop(); match.score = [0, 0]; over = null; apply(); vue = 'duo'; if (xrOn) { lacher(); state = 'menu'; showPanel('menu'); } else home(); say('Ton ami est parti', '', 4, COL.rose); }
  else if (e === 'pret' && state === 'jeu') { if (v) { tais(); say('C’est parti', '', 1.4); } else if (match.state !== 'over') say(nomAmi() + ' est en pause', 'la partie reprend avec lui', 600, COL.rose); }
  drawDom(); if (xrOn && panel.kind === 'menu') drawMenu(); boardDirty = true;
};
net.onChange = () => { sim.allure = match.opt.allure; drawDom(); };
net.onVoice = m => m.k === 'moi' ? (net.autre = Id.propre(m), drawDom(), boardDirty = true, xrOn && panel.kind === 'menu' && drawMenu()) : voix.signal(m);
voix.onChange = () => { drawDom(); if (xrOn && panel.kind === 'menu') drawMenu(); };
const cadre = window.self !== window.top; let vue = 'accueil', avant = 'accueil', arOk = false, nouvelle = 0;
const annexe = () => vue === 'reglages' || vue === 'regles', aller = v => { if (!annexe()) avant = vue; vue = v; drawDom(); $('menu').scrollTop = 0; }, ecran = () => annexe() ? vue : atelier.on ? 'exercice' : net.on ? 'duo' : state === 'menu' ? 'pause' : vue, OCC = ['ouverture', 'attente', 'recherche'];
function duoDom() {
  const s = net.status, wait = s === 'attente'; $('maj').hidden = !(net.old || nouvelle); $('b-micro').hidden = $('micro').hidden = !net.on; $('b-micro').textContent = voix.err || (voix.mic ? 'Micro ouvert, couper' : 'Micro coupé, ouvrir'); for (const b of [$('b-micro'), $('micro')]) b.setAttribute('aria-pressed', voix.mic); $('micro').setAttribute('aria-label', voix.mic ? 'Couper le micro' : 'Ouvrir le micro');
  $('libre').hidden = $('venir').hidden = cadre || net.on || OCC.includes(s); $('ticket').hidden = $('copier').hidden = net.on || !wait; $('lecode').textContent = net.code; $('places').hidden = !net.on; $('p-ami').textContent = nomAmi();
  if (net.on) { $('e-moi').textContent = 'Lance quand tu veux'; $('e-ami').textContent = net.cut ? 'Liaison coupée' : (net.peerReady ? 'Prêt, il t’attend' : 'Pas encore prêt') + (voix.foe ? ', micro ouvert' : ''); document.querySelector('.place.b').classList.toggle('ok', net.peerReady); }
  $('etatduo').textContent = cadre ? 'Le jeu à deux ne marche pas dans cet aperçu. Ouvre le jeu depuis son adresse en https.' : net.cut ? `On essaie de vous reconnecter. La table est gardée encore ${Math.max(0, Math.ceil((KEEP - performance.now() + net.cut) / 1000))} s.` : net.on ? (match.state === 'idle' ? `Tu joues les ${net.host ? 'rouges' : 'bleus'}. ${abrege()} La partie démarre quand vous êtes prêts tous les deux.` : '')
    : s === 'ouverture' ? 'On prépare la table…' : wait ? net.note || 'Garde cette page ouverte. Dès qu’il arrive, tu pourras lancer la partie.' : s === 'recherche' ? `On cherche la table ${net.code}…` : s === 'erreur' ? net.err || $('etatduo').textContent : s === 'parti' ? 'Ton ami a quitté la table.' : '';
}
Id.champs($('identite'), () => { if (net.on) net.tell(Id.dire()); });
$('b-micro').onclick = $('micro').onclick = () => { snd.init(); voix.toggle(); };
$('maj').onclick = () => { const h = net.oldCode ? '#' + net.oldCode : location.hash; location.replace(location.pathname + '?v=' + (nouvelle || Date.now()) + h); };
if (!cadre && location.protocol === 'https:') fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(q => q.json()).then(q => { if (+q.v > VERSION) { nouvelle = +q.v; drawDom(); } }).catch(() => { });
$('creer').onclick = () => { snd.init(); net.create(); };
$('code').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };
$('rejoindre').onsubmit = e => { e.preventDefault(); snd.init(); const c = $('code').value; if (/^\d{6}$/.test(c)) net.join(c); else { $('etatduo').textContent = 'Le code fait six chiffres.'; $('code').focus(); } };
$('annuler').onclick = () => { if (net.on) { net.gone(true); net.status = ''; } else net.close(); vue = 'duo'; drawDom(); };
$('copier').onclick = async () => { const u = location.href.split('#')[0] + '#' + net.code; if (navigator.share) try { await navigator.share({ title: 'Air Hockey', text: 'Rejoins ma table d’air hockey, code ' + net.code, url: u }); return; } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(u); $('copier').textContent = 'Lien copié'; } catch (e) { $('copier').textContent = u; } setTimeout(() => { $('copier').textContent = 'Envoyer le lien'; }, 2500); };

/* ============================================================
   SESSION AR
   ============================================================ */
let garder = false; // le match en pause suit le joueur, de l'écran au casque et retour
async function enterAR() {
  snd.init(); $('erreur').textContent = ''; garder = state === 'menu' && !net.on && enMatch();
  try {
    if (!xr) {
      xr = await BABYLON.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, ignoreNativeCameraTransformation: true, inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true }, optionalFeatures: false });
      xr.baseExperience.onStateChangedObservable.add(s => {
        if (s === BABYLON.WebXRState.IN_XR) {
          xrOn = true; document.body.classList.add('xr'); scene.clearColor = new BABYLON.Color4(0, 0, 0, 0); state = 'placement'; bot.letGo(); demoBot.letGo(); if (!net.on && !garder) { match.stop(); over = null; match.score = [0, 0]; } apply(); table.freeze(false); table.root.setEnabled(false); table.floor.setEnabled(false); needPlace = 3; lastT = performance.now(); chercherAncre();
          const ses = xr.baseExperience.sessionManager.session, fr = ses.supportedFrameRates; if (fr && ses.updateTargetFrameRate) { const l = Array.from(fr); perf.hz = l.includes(90) ? 90 : Math.max(...l); ses.updateTargetFrameRate(perf.hz).catch(() => { perf.hz = 72; }); } setQuality(0);
        } else if (s === BABYLON.WebXRState.NOT_IN_XR && xrOn) {
          xrOn = false; startQuality(); document.body.classList.remove('xr'); scene.clearColor = new BABYLON.Color4(...NUIT, 1); scene.activeCamera = cam; board.m.isVisible = false; for (const h of hands) h.halo.isVisible = false; table.root.setEnabled(true); table.floor.setEnabled(true); lastT = performance.now(); casque.ranger();
          if (!net.on && enMatch()) { finPlace(); ralenti.couperCourt(); eveil(false); lacher(); bot.letGo(); hidePanel(); state = 'menu'; if (annexe()) vue = 'solo'; table.freeze(false); table.root.position.setAll(0); table.root.rotation.y = 0; table.freeze(true); drawDom(); } else home();
        }
      });
    }
    await xr.baseExperience.enterXRAsync('immersive-ar', 'local-floor', undefined, { optionalFeatures: ['anchors'] });
  } catch (e) { $('erreur').textContent = 'L’AR n’a pas pu démarrer : ' + (e && e.message || e); }
}

/* ---------- page 2D ---------- */
const pastille = (id, on, nom, sub = '', no = '') => `<button type="button" id="${id}" aria-pressed="${on}"${no}>${sub ? `<b>${nom}</b><span>${sub}</span>` : nom}</button>`;
const segm = (o, on, no = '') => { const s = o.v.find(q => q[0] === on); return `<fieldset><legend>${o.label}</legend><div>${o.v.map((q, i) => pastille(`o-${o.k}-${i}`, q === s, q[1], '', no)).join('')}</div>${s && s[2] ? `<p class="dit">${s[2]}</p>` : ''}</fieldset>`; };
const segment = o => o.v[0][0] === true ? `<button type="button" role="switch" class="inter" id="o-${o.k}" aria-checked="${cfg[o.k]}"><span><b>${o.label}</b><small>${o.v[0][2]}</small></span><i></i></button>` : segm(o, cfg[o.k]);
function drawDom() {
  const e = ecran(), menu = state === 'menu', opt = k => OPTIONS.find(o => o.k === k), deb = match.state === 'idle', A = atelier, L = Object.keys(GESTES); document.body.dataset.etat = state;
  if (drawDom.v !== e + state) { drawDom.v = e + state; $('menu').scrollTop = 0; } for (const q of document.querySelectorAll('#menu section')) q.hidden = !q.dataset.v.split(' ').includes(e);
  document.body.classList.toggle('exo', A.on); $('consigne').hidden = !(A.on && state === 'jeu'); $('marque').hidden = A.on; if (e === 'duo' && (!net.on || deb)) $('fin').hidden = true;
  $('stats').innerHTML = ''; if (over !== null) for (const q of bilan()) { const d = document.createElement('div'); ['dt', 'dd'].forEach((t, i) => d.appendChild(document.createElement(t)).textContent = q[i]); $('stats').append(d); } $('revoir').hidden = !(over !== null && carnet.film);
  $('gestes').innerHTML = L.map(k => `<button type="button" data-g="${k}" aria-pressed="${k === geste}"><b>${GESTES[k].nom}</b><span>${GESTES[k].but}</span><em>${A.best[k] ? A.best[k] + '/10' : '–'}</em></button>`).join(''); for (const b of $('gestes').children) b.onclick = () => { geste = b.dataset.g; drawDom(); };
  if (e === 'exercice') { const n = L[(L.indexOf(A.k) + 1) % L.length]; $('x-texte').textContent = A.over ? (A.record ? 'C’est ton meilleur score sur ce geste.' : `Ton meilleur score est ${A.best[A.k] || A.ok} sur 10.`) : A.d.but; $('x-aide').textContent = astuce(); $('x-go').textContent = A.over ? 'Recommencer' : 'Reprendre'; $('x-go').onclick = () => A.over ? entrainer(A.k) : play(true); $('x-suite').textContent = 'Suivant : ' + GESTES[n].nom; $('x-suite').onclick = () => entrainer(n); $('x-fin').textContent = 'Terminer'; $('x-fin').onclick = finAtelier; }
  $('titre').textContent = { reglages: 'Préférences', regles: 'Règles du jeu', atelier: 'Entraînement', solo: 'Contre un bot', accueil: 'Air Hockey', exercice: A.on ? (A.over ? `${A.ok} sur 10` : A.d.nom) : '', duo: net.on ? (over !== null ? fin() : deb ? 'Table ' + net.code : 'Pause') : 'À deux', pause: over !== null ? fin() : 'Pause' }[e];
  $('sous').textContent = e === 'accueil' ? 'Comment veux-tu jouer ?' : (e === 'pause' || e === 'duo') && fanny() ? fanny() : e === 'regles' && invite() ? 'C’est ton ami qui fixe les règles.' : e === 'duo' && !net.on && !net.status ? 'Chacun son appareil, casque, téléphone ou ordinateur.' : e === 'atelier' ? 'Choisis un geste. Dix essais, et le jeu compte tes réussites.' : ''; $('sous').hidden = !$('sous').textContent;
  $('note').textContent = e !== 'accueil' ? '' : arOk ? 'En AR, prévois 1,5 × 3 m d’espace libre.' : window.isSecureContext ? 'Pour jouer en AR, ouvre cette page dans un casque Quest.' : 'L’AR demande une adresse en https.';
  $('recap').textContent = e === 'solo' ? DUREE() : e === 'pause' && over === null ? `Contre ${who()}, niveau ${opt('level').v[cfg.level][1]}. ${DUREE()}` : ''; $('arriere').hidden = !(annexe() || !net.on && !menu && ['solo', 'duo', 'atelier'].includes(e) && !OCC.includes(net.status));
  $('habitues').innerHTML = opt('style').v.map((v, i) => pastille(`o-style-${i}`, cfg.style === v[0], v[1], v[2])).join(''); $('o-solo').innerHTML = segment(opt('level')); const l = options().filter(o => arOk || !o.casque || o.k === 'vibre' && navigator.vibrate); $('options').innerHTML = GROUPES.map(([n, ks]) => { const q = l.filter(o => ks.includes(o.k)); return q.length ? `<h2>${n}</h2>${q.map(segment).join('')}` : ''; }).join('');
  $('regles').innerHTML = LOIS.map(o => segm(o, loi(o.k), invite() ? ' disabled' : '')).join(''); const lie = (id, f) => { const b = $(id); if (b) b.onclick = () => { f(); const c = $(id); if (c) c.focus({ preventScroll: true }); }; }; for (const o of [...OPTIONS, ...LOIS]) { if (o.v[0][0] === true) lie('o-' + o.k, () => setOpt(o.k, !cfg[o.k])); else o.v.forEach((v, i) => lie(`o-${o.k}-${i}`, () => setOpt(o.k, v[0]))); }
  duoDom(); const jouer = ['atelier', 'solo', 'pause'].includes(e) || e === 'duo' && net.on, reprise = menu && over === null && !deb, a = arOk ? ' sur cet écran' : ''; document.querySelector('.go').hidden = !jouer; $('ar').hidden = !arOk;
  $('essai').textContent = e === 'atelier' ? 'Commencer' + a : over !== null ? 'Revanche' + a : reprise ? 'Reprendre' + a : e === 'duo' ? 'Je suis prêt' + (a && ',' + a) : a ? 'Jouer' + a : `Jouer contre ${nomDe(cfg.style)}`; $('ar').textContent = e === 'atelier' ? 'Commencer en AR' : over !== null ? 'Revanche en AR' : reprise ? 'Reprendre en AR' : 'Jouer en AR';
  const f = !arOk || menu && !net.on; $('essai').classList.toggle('fort', f); $('ar').classList.toggle('fort', !f); if (f) $('essai').after($('ar')); else $('ar').after($('essai')); $('b-moi').textContent = match.score[0]; $('b-lui').textContent = match.score[1]; $('b-nom').textContent = $('nb').textContent = who();
  $('regler').hidden = annexe() || e === 'exercice'; $('lois').hidden = annexe() || e === 'exercice' || e === 'atelier'; $('changer').hidden = !(e === 'pause' && over !== null); $('retour').hidden = e !== 'pause'; $('annuler').hidden = !(e === 'duo' && (net.on || OCC.includes(net.status))); $('annuler').textContent = net.on ? 'Quitter la table' : 'Annuler';
}
$('v-solo').onclick = () => aller('solo'); $('v-duo').onclick = () => { if (net.status === 'parti' || net.status === 'erreur') net.status = ''; aller('duo'); }; $('v-atelier').onclick = () => aller('atelier'); $('regler').onclick = () => aller('reglages'); $('lois').onclick = () => aller('regles');
$('arriere').onclick = () => { if (annexe()) vue = avant; else { vue = 'accueil'; net.status = ''; } drawDom(); };
$('ar').onclick = enterAR; $('essai').onclick = () => vue === 'atelier' && state === 'accueil' ? entrainer(geste) : play(state === 'menu' && over === null && match.state !== 'idle');
$('revoir').onclick = () => { state = 'jeu'; drawDom(); ralenti.jouer(carnet.film, 0.1, () => { tais(); toMenu(); }); }; $('changer').onclick = () => { vue = 'solo'; home(); }; $('pause').onclick = pause; $('retour').onclick = home; $('v-baby').hidden = cadre;
addEventListener('resize', () => { engine.resize(); cadreVu = ''; });
(async () => { let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'); } catch (e) { } arOk = ok; $('ar').disabled = !ok; drawDom(); })();
bot.setLevel(1, 'neutre'); match.start(); drawDom(); engine.runRenderLoop(() => scene.render()); table.freeze(true); startQuality();
if (document.fonts) Promise.all([document.fonts.load('40px "Abril Fatface"'), document.fonts.load('40px Jost'), document.fonts.load('600 40px Jost')]).then(() => { table.redessiner(); boardDirty = true; });
$('charge').remove();
{ const m = /^#(\d{6})$/.exec(location.hash); if (!cadre && net.restore()) { } else if (m && !cadre) { vue = 'duo'; $('code').value = m[1]; setTimeout(() => net.join(m[1]), 400); } } // lien reçu : on s'assoit directement à la table
if (/[?&]essai\b/.test(location.search)) window.__jeu = { sim, match, bot, net, table, hands, cam, scene, engine, cfg, atelier, ralenti, casque, panel, board, flat, play, entrainer, home, get state() { return state; }, get xr() { return xr; } }; // pour les tests
