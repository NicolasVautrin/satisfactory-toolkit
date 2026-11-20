# Haut du plan de l'optimiseur (au-dessus de la passe 4) : recettes que ni les passes 1-4 ni les modules (carburant,
# nucleaire, aluminium, petrochimie) ne placent. Pour chaque intrant de ce haut : debit total, et d'ou il viendrait
# (reserve deja faite par les passes, a faire, ressource brute). Puissance du haut. Lecture seule de usine.sqlite.
import sqlite3, collections
c = sqlite3.connect('file:C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite?mode=ro', uri=True)
nom = dict(c.execute('select objet, nom from plan_objet'))
print('extraction du plan :', {nom.get(o, o): round(d) for o, d in c.execute('select objet, debit from plan_extraction')})
rec = {r: dict(nom=n, machine=m, produit=p, machines=k) for r, n, m, a, p, k in c.execute('select * from plan_recette')}
flux = collections.defaultdict(dict)
for r, o, q in c.execute('select recette, objet, par_machine from plan_flux'):
    flux[r][o] = q
# recettes du haut : par nom de produit (le reste est place par les passes 1-4 et les modules)
HAUT = {'Battery', 'Aluminum Casing', 'Radio Control Unit', 'Supercomputer', 'Heavy Modular Frame', 'Fused Modular Frame',
        'Pressure Conversion Cube', 'Turbo Motor', 'Cooling System', 'Modular Engine', 'Thermal Propulsion Rocket',
        'Versatile Framework', 'Magnetic Field Generator', 'Adaptive Control Unit', 'Assembly Director System',
        'Empty Fluid Tank', 'Packaged Nitrogen Gas', 'Excited Photonic Matter', 'Dark Matter Crystal', 'Diamonds',
        'Time Crystal', 'Reanimated SAM', 'Ficsite Ingot', 'Ficsite Trigon', 'Superposition Oscillator',
        'Neural-Quantum Processor', 'AI Expansion Server', 'Nuclear Pasta', 'Singularity Cell', 'Ballistic Warp Drive',
        'Packaged Turbofuel'}
# convertisseurs de ressources (charbon depuis le calcaire, bauxite depuis cuivre / caterium, azote depuis caterium) : haut
# aussi, ils prennent de la SAM reanimee
haut = [r for r, R in rec.items() if R['machines'] > 1e-6 and (nom.get(R['produit']) in HAUT or R['machine'] == 'Desc_Converter_C')]
for r in haut:
    if rec[r]['machine'] == 'Desc_Converter_C':
        k = rec[r]['machines']
        print('  convertisseur :', rec[r]['nom'], round(k, 1), 'x |', ', '.join(f"{nom.get(o, o)} {q * k:+.0f}" for o, q in flux[r].items()))
# moteurs electriques (EM + rotors) et ordinateurs a cristaux : faits ou pas par la passe 4 ?
for r, R in rec.items():
    if nom.get(R['produit']) in ('Motor', 'Computer', 'Nitric Acid', 'Turbofuel') and R['machines'] > 1e-6:
        print('  hors liste :', R['nom'], round(R['machines'], 1), 'machines ->', round(flux[r][R['produit']] * R['machines']), '/min')
net = collections.defaultdict(float); puiss = 0.0; mach = collections.defaultdict(float)
for r in haut:
    k = rec[r]['machines']; mach[rec[r]['machine']] += k
    for o, q in flux[r].items():
        if o == 'PowerUnit': puiss += -q * k; continue
        net[o] += q * k
prodHaut = {rec[r]['produit'] for r in haut}
print('\nintrants du haut (debit net consomme, hors objets faits dans le haut) :')
for o, v in sorted(net.items(), key=lambda x: x[1]):
    if v < -0.5: print(f'  {nom.get(o, o):30s} {-v:9.0f} /min')
print('\napports du haut au reste du plan (convertisseurs) :', {nom.get(o, o): round(v) for o, v in net.items() if v > 0.5 and nom.get(o) not in HAUT})
print('\npuissance du haut :', round(puiss), 'MW | machines :', {m.replace('Desc_', '').replace('_C', ''): round(k, 1) for m, k in sorted(mach.items(), key=lambda x: -x[1])})
tot = 0.0
for r, R in rec.items():
    for o, q in flux[r].items():
        if o == 'PowerUnit' and q < 0: tot += -q * R['machines']
print('puissance de tout le plan :', round(tot), 'MW')
