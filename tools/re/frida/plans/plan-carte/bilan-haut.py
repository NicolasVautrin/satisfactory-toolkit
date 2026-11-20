# Bilan du haut du plan (passe 5, utilisateur 20/11/2026 : « go ») : programme lineaire global, sans geographie, qui
# choisit combien fabriquer de chaque piece de projet (systeme directeur, serveur IA, propulseur balistique) pour un
# maximum de points au broyeur, avec les recettes de l'optimiseur seulement, les ressources libres (appro-haut.json)
# et les reserves deja faites par les passes 1 a 4 et les modules. Sortie : bilan-haut.json (machines par recette,
# debit par objet) = besoins des passes 5a, 5, 6 et 7.
#   python bilan-haut.py
import json, os, sqlite3, collections, highspy
S = os.path.dirname(os.path.abspath(__file__)) + '/'
c = sqlite3.connect('file:C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite?mode=ro', uri=True)
nom = dict(c.execute('select objet, nom from plan_objet'))
desc = {v: k for k, v in nom.items()}
rec = {r: dict(nom=n, machine=m, produit=p, machines=k) for r, n, m, a, p, k in c.execute('select * from plan_recette')}
flux = collections.defaultdict(dict)
for r, o, q in c.execute('select recette, objet, par_machine from plan_flux'):
    flux[r][o] = q
points = {o: p for o, d, p in c.execute('select objet, debit, points from plan_sink')}
J = lambda f: json.load(open(S + f, encoding='utf-8'))
# --- recettes permises : haut du plan + convertisseurs + transformations des intrants qui ne voyagent pas (fil, beton,
# lingots), aluminium, petrochimie du turbocarburant emballe, acide nitrique, moteurs electriques et ordinateurs a
# cristaux (intrants faits par la passe 4, recettes jamais placees)
HAUT = {'Battery', 'Aluminum Casing', 'Radio Control Unit', 'Supercomputer', 'Heavy Modular Frame', 'Fused Modular Frame',
        'Pressure Conversion Cube', 'Turbo Motor', 'Cooling System', 'Modular Engine', 'Thermal Propulsion Rocket',
        'Versatile Framework', 'Magnetic Field Generator', 'Adaptive Control Unit', 'Assembly Director System',
        'Empty Fluid Tank', 'Packaged Nitrogen Gas', 'Excited Photonic Matter', 'Dark Matter Crystal', 'Diamonds',
        'Time Crystal', 'Reanimated SAM', 'Ficsite Ingot', 'Ficsite Trigon', 'Superposition Oscillator',
        'Neural-Quantum Processor', 'AI Expansion Server', 'Nuclear Pasta', 'Singularity Cell', 'Ballistic Warp Drive',
        'Packaged Turbofuel'}
EXTRA = {'Alternate: Electric Motor', 'Alternate: Crystal Computer', 'Motor', 'Alternate: Pure Iron Ingot', 'Alternate: Iron Wire',
         'Alternate: Wet Concrete', 'Alternate: Pure Copper Ingot', 'Alternate: Sloppy Alumina', 'Alternate: Electrode Aluminum Scrap',
         'Alternate: Pure Aluminum Ingot', 'Petroleum Coke', 'Alternate: Heavy Oil Residue', 'Alternate: Diluted Fuel',
         'Alternate: Turbo Blend Fuel', 'Nitric Acid', 'Iron Plate', 'Alternate: Steamed Copper Sheet', 'Alternate: Coated Iron Canister'}
import sys
GLOBAL = '--global' in sys.argv  # diagnostic : tout le plan sous les modules carburant / nucleaire, sans les passes 1-4
# recettes des modules carburant et nucleaire (places par passe-modules.js, leurs ressources deja retirees)
MODULES = {'Alternate: Nitro Rocket Fuel', 'Rocket Fuel', 'Turbofuel', 'Non-Fissile Uranium', 'Plutonium Pellet', 'Encased Plutonium Cell',
           'Plutonium Fuel Rod', 'Alternate: Infused Uranium Cell', 'Alternate: Uranium Fuel Unit', 'Sulfuric Acid'}
if GLOBAL:
    # memes convertisseurs exclus que le bilan du haut (le catalogue ne les place pas)
    R = [r for r, X in rec.items() if X['machines'] > 1e-6 and X['nom'] not in MODULES and X['nom'] not in {'Nitrogen Gas (Caterium)', 'Bauxite (Copper)'}]
else:
    # convertisseurs que le catalogue des modules (haut-modules.js) ne place pas : azote depuis le caterium, bauxite depuis
    # le cuivre (0 dans le bilan quand ils sont permis). Le charbon depuis le calcaire est revenu le 20/11/2026 (« go pour 1 »,
    # module tcrc : 4 M points/min)
    EXCLU = {'Nitrogen Gas (Caterium)', 'Bauxite (Copper)'}
    # --avec-cuivre-bauxite (essai, 20/11/2026 : « y'a des gisements inexploites pourquoi ? ») : convertisseur cuivre ->
    # bauxite permis ; ecrit bilan-haut-essai.json au lieu de bilan-haut.json
    if '--avec-cuivre-bauxite' in sys.argv: EXCLU = EXCLU - {'Bauxite (Copper)'}
    R = [r for r, X in rec.items() if X['machines'] > 1e-6 and X['nom'] not in EXCLU and (nom.get(X['produit']) in HAUT or X['machine'] == 'Desc_Converter_C' or X['nom'] in EXTRA)]
manquantes = EXTRA - {rec[r]['nom'] for r in R}
if manquantes: raise SystemExit('recettes absentes du plan : ' + ', '.join(sorted(manquantes)))
# --- offres : ressources libres + reserves des passes
RAW = {'Iron': 'Iron Ore', 'Copper': 'Copper Ore', 'Gold': 'Caterium Ore', 'Stone': 'Limestone', 'Coal': 'Coal', 'SAM': 'SAM',
       'Bauxite': 'Bauxite', 'Sulfur': 'Sulfur', 'Oil': 'Crude Oil', 'RawQuartz': 'Raw Quartz', 'Nitrogen': 'Nitrogen Gas'}
offre = collections.defaultdict(float)
DEMANDE = {}
if GLOBAL:
    # carte entiere (memes points d'appro que appro-haut.js avant les prises) moins les modules carburant / nucleaire ;
    # livraisons au nucleaire imposees (barres EM, oscillateurs, rotors, dissipateurs, poutres moulees, lingots de caterium)
    CARTE = {'Iron': 92100, 'Copper': 36900, 'Gold': 15000, 'Stone': 69300, 'Coal': 42300, 'SAM': 10200, 'Bauxite': 12300,
             'Sulfur': 10800, 'Oil': 12600, 'RawQuartz': 13500, 'Nitrogen': 12000}  # totaux de appro-haut.js (carte) + fer de l'acier compacte
    pris = collections.defaultdict(float)
    for p in J('passe-carburant.json').get('pris', []): pris[p['res']] += p['q']
    for k, q in CARTE.items(): offre[desc[RAW[k]]] += q - pris[k]
    DEMANDE = {desc['Electromagnetic Control Rod']: 243.6, desc['Crystal Oscillator']: 50.4, desc['Rotor']: 168, desc['Heat Sink']: 126,
               desc['Steel Beam']: 227, desc['Caterium Ingot']: 525}
for p in ([] if GLOBAL else J('appro-haut.json')): offre[desc[RAW[p['res']]]] += p['q']
reste4 = collections.defaultdict(float)
for p in J('reste4.json'):
    for i, q in p['offre'].items(): reste4[i] += q
p4 = collections.defaultdict(float)
for m in J('passe4.json')['modules']: p4[m['produit']] += m['prod']
p2 = collections.defaultdict(float)
for m in J('passe2.json')['modules'] if isinstance(J('passe2.json'), dict) else J('passe2.json'): p2[m['produit']] += m['prod']
alu = J('passe-alu.json')['poles']
petro = J('passe-petrole.json')
NUKE = {'rot': 168, 'em': 243.6, 'osc': 50.4, 'ds': 126, 'pmo': 227}  # livraisons au nucleaire (passes 4, alu, inventaire-poutres-nuke)
RES = {
    'Steel Pipe': reste4['tuy'], 'Iron Plate': reste4['pla'], 'Circuit Board': reste4['pcb'], 'Encased Industrial Beam': reste4['pen'],
    'Rotor': reste4['rot'] - NUKE['rot'], 'Stator': reste4['sta'], 'Empty Canister': reste4['can'], 'Rubber': reste4['cao'],
    'Reinforced Iron Plate': reste4['rip'], 'Limestone': reste4['cal'],
    'Electromagnetic Control Rod': p4['barres EM'] - NUKE['em'], 'Crystal Oscillator': p4['oscillateurs'] - NUKE['osc'],
    'Automated Wiring': p4['cablage automatise'], 'Modular Frame': p4['cadres modulaires'], 'Smart Plating': p4['plaquage intelligent'],
    'Motor': p4['moteurs'], 'Computer': p4['ordinateurs'],
    'Alclad Aluminum Sheet': sum(g['alcladLibre'] for g in alu), 'Heat Sink': sum(g['dissipateurs'] for g in alu) - NUKE['ds'],
    'Plastic': sum(g.get('plastique', 0) for g in petro),
    'Copper Powder': p2['poudre de cuivre'], 'Steel Beam': p2['poutres moulees'] - NUKE['pmo'],
}
if not GLOBAL:
    for k, v in RES.items(): offre[desc[k]] += max(0.0, v)
EAU = desc['Water']
# --- programme lineaire
items = sorted({o for r in R for o in flux[r]} - {'PowerUnit'})
FIN = [desc[n] for n in ('Assembly Director System', 'AI Expansion Server', 'Ballistic Warp Drive')]
L = ['Maximize', ' obj:']
mv = {r: 'm%d' % i for i, r in enumerate(R)}
obj = [' + %.1f s_%s' % (points[o], o) for o in FIN]
# petit cout sur les ressources brutes et les reserves (departage : ne pas consommer pour rien)
# reserves deja fabriquees d'abord, gisements ensuite (20/11/2026 : a cout egal, le bilan refaisait 3 354 canisters avec
# du minerai neuf et laissait la reserve de la passe 3 sans emploi ; points inchanges, diagnostic des surplus fausse)
RAWSET = {desc[v] for v in RAW.values()}
obj += [' - %g u_%s' % (0.01 if o in RAWSET else 0.0001, o) for o in items if o in offre]
L[1] += ''.join(obj)
L.append('Subject To')
for o in items:
    if o == EAU: continue
    terms = ''.join(' %+.6f %s' % (flux[r][o], mv[r]) for r in R if o in flux[r])
    if o in offre: terms += ' + 1 u_%s' % o
    if o in FIN: terms += ' - 1 s_%s' % o
    L.append(' b_%s:%s >= %.3f' % (o, terms, DEMANDE.get(o, 0)))
L.append('Bounds')
for o in items:
    if o in offre: L.append(' 0 <= u_%s <= %.3f' % (o, offre[o]))
L.append('End')
SUF = '-global' if GLOBAL else '-essai' if '--avec-cuivre-bauxite' in sys.argv else ''
open(S + 'bilan-haut' + SUF + '.lp', 'w').write('\n'.join(L))
h = highspy.Highs(); h.setOptionValue('output_flag', False); h.readModel(S + 'bilan-haut' + SUF + '.lp'); h.run()
lp = h.getLp(); v = dict(zip(lp.col_names_, h.getSolution().col_value))
print('statut', h.modelStatusToString(h.getModelStatus()))
pts_tot = sum(points[o] * v['s_' + o] for o in FIN)
plan_pts = sum(points[o] * d for o, d, p in c.execute('select objet, debit, points from plan_sink') if o in FIN)
print('points/min : %.1f M sur %.1f M du plan (%.1f %%)' % (pts_tot / 1e6, plan_pts / 1e6, 100 * pts_tot / plan_pts))
for o in FIN:
    d = next(dd for oo, dd in c.execute('select objet, debit from plan_sink') if oo == o)
    print('  %-28s %7.2f /min (plan %.2f)' % (nom[o], v['s_' + o], d))
# objets limitants : offre epuisee
print('ressources et reserves epuisees (utilise / offert) :')
for o in sorted(offre, key=lambda o: -offre[o]):
    u = v.get('u_' + o, 0)
    if offre[o] > 0 and u > offre[o] - 0.5: print('   %-28s %8.0f / %8.0f' % (nom.get(o, o), u, offre[o]))
print('reste libre :', ', '.join('%s %.0f' % (nom.get(o, o), offre[o] - v.get('u_' + o, 0)) for o in sorted(offre, key=lambda o: -(offre[o] - v.get('u_' + o, 0))) if offre[o] - v.get('u_' + o, 0) > 0.5))
puiss = sum(-flux[r].get('PowerUnit', 0) * v[mv[r]] for r in R)
out = {'points': pts_tot, 'final': {nom[o]: v['s_' + o] for o in FIN}, 'puissance': puiss,
       'recettes': [{'recette': r, 'nom': rec[r]['nom'], 'machine': rec[r]['machine'], 'produit': nom.get(rec[r]['produit']), 'machines': v[mv[r]],
                     'plan': rec[r]['machines'], 'debit': flux[r][rec[r]['produit']] * v[mv[r]]} for r in R if v[mv[r]] > 1e-6],
       'utilise': {nom.get(o, o): v.get('u_' + o, 0) for o in offre}, 'offre': {nom.get(o, o): offre[o] for o in offre}}
print('puissance : %.0f MW' % puiss)
print('recettes (machines bilan / plan) :')
for x in sorted(out['recettes'], key=lambda x: x['produit']): print('   %-30s %-38s %8.1f / %8.1f  -> %8.1f /min' % (x['produit'], x['nom'], x['machines'], x['plan'], x['debit']))
json.dump(out, open(S + 'bilan-haut' + SUF + '.json', 'w'), ensure_ascii=False, indent=1)
# REDIMENSIONNEMENT (utilisateur, 20/11/2026 : « go avec le redimensionnement ») : totaux du bilan global = besoins des
# passes 1 a 4, petrochimie et aluminium (plan-totaux.js) au lieu des totaux du plan de l'optimiseur. Par objet : debit
# produit ; « recette:<nom> » : debit d'une recette ; « net:<objet> » : consommation hors boucle de recyclage
# caoutchouc <-> plastique
if GLOBAL:
    tot = collections.defaultdict(float)
    for r in R:
        k = v[mv[r]]
        if k <= 1e-9: continue
        for o, q in flux[r].items():
            if q > 0 and o != 'PowerUnit': tot[nom.get(o, o)] += q * k
        tot['recette:' + rec[r]['nom']] += flux[r][rec[r]['produit']] * k
    for objet, boucle in (('Rubber', 'Alternate: Recycled Plastic'), ('Plastic', 'Alternate: Recycled Rubber')):
        tot['net:' + objet] = sum(-flux[r].get(desc[objet], 0) * v[mv[r]] for r in R if rec[r]['nom'] != boucle and flux[r].get(desc[objet], 0) < 0)
    json.dump(dict(tot), open(S + 'totaux-plan.json', 'w'), ensure_ascii=False, indent=1)
    print('totaux du bilan global ecrits (totaux-plan.json) :', len(tot), 'entrees')
