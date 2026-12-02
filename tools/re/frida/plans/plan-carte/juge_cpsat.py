# Partie entiere du juge (juge.js) par CP-SAT (utilisateur, 21/11/2026 : « go » ; regle : tournees de 4 poles au plus, wagons
# partages a rang fixe pour les solides, un fluide par wagon, gares mixtes). Ce qui part en train est fixe et decoupe en
# morceaux d'un quai au plus (un morceau par lien source -> zone ou zone -> intrant de la meilleure solution) ; CP-SAT choisit :
#   - la zone de gare de chaque morceau (parmi les zones a portee de convoyeur) ;
#   - par objet, le debit entre chaque zone de chargement et chaque AUTRE zone de dechargement (pas d'echange d'une zone vers
#     elle-meme : le programme lineaire du juge l'interdit aussi) ;
#   - les wagons : solides partages par paire de zones (somme des debits / plafond du quai <= wagons), un fluide par wagon ;
#     les gares mixtes par zone (4 quais).
# Cout : convoyeur du morceau jusqu'a sa zone + wagons + gares + train par objet et par m entre zones.
# Correctifs du 21/11/2026 (agent Fable, « go pour les correctifs 1 a 5 ») :
#   1. depart complet et realisable (construit par juge.js : charge arrondi au-dessus, decharge en dessous, debits entiers par
#      transport, gares indiquees) ; 2. verification du depart (controle des contraintes ici, puis resolution a variables
#      fixees sur le depart) avant toute recherche ; 3. journal complet de CP-SAT dans <sortie>.detail.log ; 4. un fil par
#      processus, recherche entrelacee sur ce fil (deterministe), graine en argument, sous-solveurs de borne ecartes ;
#   5. coefficients des wagons arrondis en dessous (un wagon plein n'en demande jamais deux).
#   python juge_cpsat.py <entree.json> <sortie.json> [graine=1]
import json, math, sys, time
from ortools.sat.python import cp_model

ent, sortie = sys.argv[1], sys.argv[2]
graine = int(sys.argv[3]) if len(sys.argv) > 3 else 1
D = json.load(open(ent, encoding='utf-8'))
P, CAP, Z, FLU = D['morceaux'], D['caps'], D['zones'], set(D['fluides'])
dm = lambda a, b: math.hypot(Z[a]['x'] - Z[b]['x'], Z[a]['y'] - Z[b]['y']) / 100
UN = D['unite']  # debits en 1/UN objet/min
ECH = 10 ** 9
coef = {i: ECH // CAP[i] for i in CAP}  # arrondi en dessous
sorte = lambda i: 'f' + i if i in FLU else 's'
m = cp_model.CpModel()
X = []
charge, decharge = {}, {}
for k, p in enumerate(P):
    xs = []
    for c in p['cand']:
        v = m.NewBoolVar(''); xs.append((c, v))
        (charge if p['sens'] == 'L' else decharge).setdefault((c['z'], p['i']), []).append((p['a'], v))
    m.AddExactlyOne([v for _, v in xs]); X.append(xs)
# sans croisement (juge.js --croisement 0 ; utilisateur, 23/11/2026) : une zone charge OU decharge un objet, jamais les deux ;
# role[(z, i)] vrai = chargement
ROLE = {}
if D.get('sansCroisement'):
    for key in sorted(set(charge) & set(decharge)):
        r = m.NewBoolVar(''); ROLE[key] = r
        for _, v in charge[key]: m.AddImplication(v, r)
        for _, v in decharge[key]: m.AddImplication(v, r.Not())
items =sorted(set(i for (_, i) in charge) & set(i for (_, i) in decharge))
Y, UBY = {}, {}
for i in items:
    LZ = sorted(set(z for (z, ii) in charge if ii == i)); UZ = sorted(set(z for (z, ii) in decharge if ii == i))
    for a in LZ:
        for b in UZ:
            if a == b: continue
            ub = min(sum(x for x, _ in charge[(a, i)]), sum(x for x, _ in decharge[(b, i)]))
            if ub > 0: Y[(a, b, i)] = m.NewIntVar(0, ub, ''); UBY[(a, b, i)] = ub
    for a in LZ: m.Add(sum(Y[(a, b, i)] for b in UZ if (a, b, i) in Y) <= sum(x * v for x, v in charge[(a, i)]))
    for b in UZ: m.Add(sum(Y[(a, b, i)] for a in LZ if (a, b, i) in Y) == sum(x * v for x, v in decharge[(b, i)]))
parPaire = {}
for (a, b, i), y in Y.items(): parPaire.setdefault((a, b, sorte(i)), []).append((i, y))
W = {}
for key, L in parPaire.items():
    ub = -(-sum(coef[i] * UBY[(key[0], key[1], i)] for i, _ in L) // ECH)
    W[key] = m.NewIntVar(0, ub, ''); m.Add(sum(coef[i] * y for i, y in L) <= ECH * W[key])
quaisZ = {}
for (a, b, k), w in W.items(): quaisZ.setdefault(a, []).append(w); quaisZ.setdefault(b, []).append(w)
G = {}
for z, ws in quaisZ.items(): G[z] = m.NewIntVar(0, 400, ''); m.Add(sum(ws) <= 4 * G[z])
ctr = lambda a, b: int(round(D['train'] * dm(a, b) / UN))
obj = sum(c['cout'] * v for xs in X for c, v in xs) + D['quai'] * sum(W.values()) + D['gare'] * sum(G.values()) + sum(ctr(a, b) * y for (a, b, i), y in Y.items())
m.Minimize(obj)
print('morceaux', len(P), '| choix', sum(len(x) for x in X), '| flux entre zones', len(Y), '| wagons possibles', len(W), '| zones', len(G), '| graine', graine, '| roles (sans croisement)', len(ROLE), flush=True)

# --- depart (construit par juge.js) et son controle
dep = {(o['a'], o['b'], o['i']): o['y'] for o in D['odDepart']}
hx = [p['depart'] for p in P]
hL, hU = {}, {}
for k, p in enumerate(P):
    t = hL if p['sens'] == 'L' else hU
    t[(hx[k], p['i'])] = t.get((hx[k], p['i']), 0) + p['a']
viol = []
for key in dep:
    if key not in Y and dep[key] > 0: viol.append(('flux hors modele', key, dep[key]))
for (z, i), q in hL.items():
    s_ = sum(y for (a, b, ii), y in dep.items() if a == z and ii == i)
    if s_ > q: viol.append(('chargement', (z, i), s_ - q))
for (z, i), q in hU.items():
    s_ = sum(y for (a, b, ii), y in dep.items() if b == z and ii == i)
    if s_ != q: viol.append(('dechargement', (z, i), s_ - q))
for k, p in enumerate(P):
    if hx[k] not in [c['z'] for c in p['cand']]: viol.append(('zone hors portee', k, hx[k]))
if D.get('sansCroisement'):
    for key in hL:
        if key in hU: viol.append(('croisement', key, min(hL[key], hU[key])))
hW = {key: -(-sum(coef[i] * dep.get((key[0], key[1], i), 0) for i, _ in L) // ECH) for key, L in parPaire.items()}
hQ = {}
for (a, b, k), w in hW.items(): hQ[a] = hQ.get(a, 0) + w; hQ[b] = hQ.get(b, 0) + w
hG = {z: -(-hQ.get(z, 0) // 4) for z in G}
cout_dep = sum(next(c['cout'] for c in p['cand'] if c['z'] == hx[k]) for k, p in enumerate(P)) + D['quai'] * sum(hW.values()) + D['gare'] * sum(hG.values()) + sum(ctr(a, b) * y for (a, b, i), y in dep.items() if (a, b, i) in Y)
print('depart : cout %.0f | %d wagons, %d gares | contraintes violees : %d' % (cout_dep, sum(hW.values()), sum(hG.values()), len(viol)), flush=True)
for v in viol[:20]: print('   violee :', v, flush=True)
if viol: print('ARRET : depart irrealisable', flush=True); sys.exit(2)
for k, xs in enumerate(X):
    for c, v in xs: m.AddHint(v, 1 if c['z'] == hx[k] else 0)
for key, y in Y.items(): m.AddHint(y, dep.get(key, 0))
for key, w in W.items(): m.AddHint(w, hW[key])
for z, g in G.items(): m.AddHint(g, hG[z])
for key, r in ROLE.items(): m.AddHint(r, 1 if key in hL else 0)

detail = open(sortie + '.detail.log', 'w', encoding='utf-8')
def journal(l):
    detail.write(l + '\n'); detail.flush()
    if l.startswith('#') and not l.startswith('#Model'): print(l, flush=True)
FILS = D.get('fils', 1)
def params(s, temps, fixe=False):
    # un fil : recherche entrelacee deterministe ; plusieurs fils (D['fils'], 21/11/2026 : sur un fil, les voisinages ne
    # tournaient pas, 0 appel) : recherche parallele classique, arret a l'horloge (temps en s), non reproductible a l'identique
    s.parameters.num_workers = 1 if fixe else FILS
    s.parameters.random_seed = graine
    if FILS == 1 or fixe:
        s.parameters.interleave_search = True
        s.parameters.max_deterministic_time = temps
        s.parameters.max_time_in_seconds = 40 * temps  # garde-fou d'horloge large : l'arret doit venir du temps deterministe
    else:
        s.parameters.max_time_in_seconds = temps
    s.parameters.log_search_progress = True
    s.parameters.log_to_stdout = False
    s.parameters.fix_variables_to_their_hinted_value = fixe
    # sous-solveurs de borne ecartes (la borne du juge est celle du programme lineaire)
    for n in ['core', 'lb_tree_search', 'max_lp', 'max_lp_sym', 'objective_lb_search', 'objective_shaving', 'probing', 'reduced_costs']:
        s.parameters.ignore_subsolvers.append(n)
    # essai du 21/11/2026 : sur un fil entrelace, les recherches globales prenaient tout le temps (voisinages : 0 appel) ;
    # on n'en garde qu'une (D['globales'], quick_restart par defaut) pour laisser tourner les voisinages
    if not fixe and FILS == 1:
        for n in ['default_lp', 'no_lp', 'pseudo_costs', 'quick_restart', 'quick_restart_no_lp']:
            if n not in D.get('globales', ['quick_restart']): s.parameters.ignore_subsolvers.append(n)
    s.log_callback = journal
# verification : variables fixees sur le depart
s0 = cp_model.CpSolver(); params(s0, 60, fixe=True)
r0 = s0.Solve(m)
print('verification du depart :', s0.StatusName(r0), '| cout', round(s0.ObjectiveValue()) if r0 in (cp_model.OPTIMAL, cp_model.FEASIBLE) else '-', '| attendu', round(cout_dep), flush=True)
if r0 not in (cp_model.OPTIMAL, cp_model.FEASIBLE): print('ARRET : depart refuse par CP-SAT', flush=True); sys.exit(3)
# recherche
s = cp_model.CpSolver(); params(s, D['temps'])
print('recherche : debut', time.strftime('%Y-%m-%dT%H:%M:%S'), '| limite', D['temps'], 's' if FILS > 1 else '(temps deterministe)', flush=True)  # heure locale, pour suivi-juge.js
t0 = time.time(); r = s.Solve(m)
detail.close()
print('statut', s.StatusName(r), '| objectif', round(s.ObjectiveValue()), '| borne', round(s.BestObjectiveBound()), '| depart', round(cout_dep), '| en', round(time.time() - t0), 's', flush=True)
if r not in (cp_model.OPTIMAL, cp_model.FEASIBLE): sys.exit(1)
V = s.Value
out = {
    'graine': graine, 'statut': s.StatusName(r), 'objectif': s.ObjectiveValue(), 'borne': s.BestObjectiveBound(), 'depart': cout_dep,
    'choix': [next(c['z'] for c, v in xs if V(v)) for xs in X],
    'flux': [{'a': a, 'b': b, 'i': i, 'q': V(y) / UN} for (a, b, i), y in Y.items() if V(y) > 0],
    'wagons': [{'a': a, 'b': b, 'sorte': k, 'n': V(w)} for (a, b, k), w in W.items() if V(w) > 0],
    'gares': {z: V(g) for z, g in G.items() if V(g) > 0},
    'cout': {'convoyeurs': sum(c['cout'] for xs in X for c, v in xs if V(v)), 'train': sum(D['train'] * dm(a, b) * V(y) / UN for (a, b, i), y in Y.items())},
}
out['nWagons'] = sum(V(w) for w in W.values()); out['nGares'] = sum(out['gares'].values())
json.dump(out, open(sortie, 'w', encoding='utf-8'))
