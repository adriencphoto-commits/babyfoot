"""Assemble l'air hockey en une seule page : index.html (et version.json). À lancer après chaque changement dans source/."""
import json, pathlib, sys, time
R = pathlib.Path(__file__).resolve().parent; sys.dont_write_bytecode = True; sys.path.insert(0, str(R.parent)); import langue; S = R / 'source'; v = time.strftime('%Y%m%d%H%M', time.gmtime())
lire = lambda n: (S / n).read_text(encoding='utf-8')
code = ''.join(lire(n) + '\n' for n in ['physique.js', 'commun/decor.js', 'table.js', 'commun/son.js', 'son.js', 'commun/liaison.js', 'positions.js', 'commun/identite.js', 'commun/avatar.js', 'commun/voix.js', 'commun/verdict.js', 'commun/fete.js', 'jeu.js'])
code = code.replace('/*@MANETTES@*/', lire('commun/manettes.js')).replace('/*@SOL@*/', lire('sol.js')).replace('/*@MENU-CASQUE@*/', lire('commun/menu-casque.js')).replace("'@V@'", "'" + v + "'")
assert '</script' not in code and '/*@' not in code
page = lire('page.html').replace('/*@CSS@*/', lire('commun/polices.css') + lire('commun/style.css')).replace('/*@CODE@*/', code)
page = langue.traduire(page, R / 'langue.json')  # version espagnole, voir langue.py
(R / 'index.html').write_text(page, encoding='utf-8'); (R / 'version.json').write_text(json.dumps({'v': int(v)}) + '\n')
print(len(page) // 1024, 'Ko, version', v)
