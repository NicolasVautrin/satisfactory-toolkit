# Gares et quais de l'evaluateur par CP-SAT (utilisateur, 21/11/2026 : « go pour la 2 » : renforcer la partie entiere de
# l'evaluateur). Ce qui part en train est fixe (meilleure solution d'evaluer-plan.js), decoupe en morceaux d'un quai au plus ;
# CP-SAT choisit pour chaque morceau sa gare (emplacement a moins de RMAX), le nombre de quais par (emplacement, sens, objet)
# et de gares par (emplacement, sens) : une gare charge ou decharge, 4 quais au plus, un objet par quai, plafond du quai.
# Cout : convoyeur du morceau jusqu'a sa gare + quais + gares.
#   python evaluer_gares_cpsat.py <entree.json> <sortie.json> [temps_s=300] [fils=16]
import json, sys, time
from ortools.sat.python import cp_model

ent, sortie = sys.argv[1], sys.argv[2]
temps = float(sys.argv[3]) if len(sys.argv) > 3 else 300.0
fils = int(sys.argv[4]) if len(sys.argv) > 4 else 16
D = json.load(open(ent, encoding='utf-8'))
P, CAP, QUAI, GARE = D['morceaux'], D['caps'], D['quai'], D['gare']
m = cp_model.CpModel()
X = []
grp = {}  # (h, sens, objet) -> [(a, x)]
for k, p in enumerate(P):
    xs = []
    for c in p['cand']:
        v = m.NewBoolVar('x%d_%d' % (k, c['h'])); xs.append((c, v))
        grp.setdefault((c['h'], p['sens'], p['i']), []).append((p['a'], v))
    m.AddExactlyOne([v for _, v in xs])
    X.append(xs)
Q, G = {}, {}
for (h, s, i), L in grp.items():
    ub = min(40, -(-sum(a for a, _ in L) // CAP[i]))
    q = m.NewIntVar(0, ub, 'q%d%s_%s' % (h, s, i)); Q[(h, s, i)] = q
    m.Add(sum(a * v for a, v in L) <= CAP[i] * q)
parGare = {}
for (h, s, i), q in Q.items(): parGare.setdefault((h, s), []).append(q)
for (h, s), qs in parGare.items():
    g = m.NewIntVar(0, 40, 'g%d%s' % (h, s)); G[(h, s)] = g
    m.Add(sum(qs) <= 4 * g)
m.Minimize(sum(c['cout'] * v for xs in X for c, v in xs) + QUAI * sum(Q.values()) + GARE * sum(G.values()))
# depart : la gare de la solution d'evaluer-plan.js, quais et gares au-dessus
hq = {}
for k, p in enumerate(P):
    for c, v in X[k]:
        m.AddHint(v, 1 if c['h'] == p['depart'] else 0)
    key = (p['depart'], p['sens'], p['i']); hq[key] = hq.get(key, 0) + p['a']
hg = {}
for key, q in Q.items():
    n = -(-hq.get(key, 0) // CAP[key[2]]); m.AddHint(q, n); hg[(key[0], key[1])] = hg.get((key[0], key[1]), 0) + n
for key, g in G.items(): m.AddHint(g, -(-hg.get(key, 0) // 4))
print('morceaux', len(P), '| choix', sum(len(x) for x in X), '| quais possibles', len(Q), '| emplacements x sens', len(G), flush=True)
s = cp_model.CpSolver()
s.parameters.max_time_in_seconds = temps
s.parameters.num_workers = fils
s.parameters.log_search_progress = True
s.parameters.log_to_stdout = False
t0 = time.time()
s.log_callback = lambda l: print(l, flush=True) if l.startswith('#') and not l.startswith('#Model') else None
r = s.Solve(m)
print('statut', s.StatusName(r), '| objectif', round(s.ObjectiveValue()), '| borne', round(s.BestObjectiveBound()), '| en', round(time.time() - t0), 's', flush=True)
if r not in (cp_model.OPTIMAL, cp_model.FEASIBLE): sys.exit(1)
out = {
    'statut': s.StatusName(r), 'objectif': s.ObjectiveValue(), 'borne': s.BestObjectiveBound(),
    'choix': [next(c['h'] for c, v in xs if s.Value(v)) for xs in X],
    'quais': [{'h': h, 'sens': sn, 'i': i, 'n': s.Value(q)} for (h, sn, i), q in Q.items() if s.Value(q) > 0],
    'gares': [{'h': h, 'sens': sn, 'n': s.Value(g)} for (h, sn), g in G.items() if s.Value(g) > 0],
}

# --- 2e etape : couples de gares (regle de l'utilisateur : un train roule entre une gare qui charge et une qui decharge, en
# miroir, 4 quais) ; emplacements de la 1re etape fixes : par objet, debit y entre chaque emplacement de chargement et chaque
# emplacement de dechargement (tout ce qui est charge part, tout ce qui est decharge arrive), paires de quais entieres en
# miroir (plafond du quai), couples de 4 paires de quais au plus ; cout : couple (paire de gares) + paire de quais + train
# par objet et par m (convention des passes) ; temps : D['tempsCouples']
if D.get('tempsCouples', 0) > 0:
    SITES = {int(k): v for k, v in D['sites'].items()}
    L, U = {}, {}
    for k, p in enumerate(P):
        h = out['choix'][k]; tgt = L if p['sens'] == 'L' else U
        tgt[(h, p['i'])] = tgt.get((h, p['i']), 0) + p['a']
    items = sorted(set(i for (_, i) in L) & set(i for (_, i) in U))
    # morceaux arrondis au dixieme : charge et decharge d'un objet different de quelques dixiemes ; le surplus de dechargement
    # est retire du plus gros dechargement, et un chargement envoie au plus ce qu'il charge
    for i in items:
        d = sum(a for (h, ii), a in U.items() if ii == i) - sum(a for (h, ii), a in L.items() if ii == i)
        if d > 0:
            k = max((key for key in U if key[1] == i), key=lambda key: U[key]); U[k] -= d
    m2 = cp_model.CpModel(); Y, Q2, Z = {}, {}, {}
    for i in items:
        la = [(h, a) for (h, ii), a in L.items() if ii == i]; ub = [(h, a) for (h, ii), a in U.items() if ii == i]
        for a, qa in la:
            for b, qb in ub:
                mx = min(qa, qb)
                y = m2.NewIntVar(0, mx, ''); q = m2.NewIntVar(0, -(-mx // CAP[i]), '')
                m2.Add(y <= CAP[i] * q); Y[(a, b, i)] = y; Q2[(a, b, i)] = q
        for a, qa in la: m2.Add(sum(Y[(a, b, i)] for b, _ in ub) <= qa)
        for b, qb in ub: m2.Add(sum(Y[(a, b, i)] for a, _ in la) == qb)
    paires = {}
    for (a, b, i), q in Q2.items(): paires.setdefault((a, b), []).append(q)
    for (a, b), qs in paires.items():
        z = m2.NewIntVar(0, 30, ''); Z[(a, b)] = z; m2.Add(sum(qs) <= 4 * z)
    dm = lambda a, b: ((SITES[a]['x'] - SITES[b]['x']) ** 2 + (SITES[a]['y'] - SITES[b]['y']) ** 2) ** 0.5 / 100
    TRAIN = D['train']
    m2.Minimize(D['paireGares'] * sum(Z.values()) + D['paireQuais'] * sum(Q2.values()) + sum(int(round(TRAIN * dm(a, b) / 10)) * y for (a, b, i), y in Y.items()))
    print('couples : objets', len(items), '| debits possibles', len(Y), '| paires d\'emplacements', len(Z), flush=True)
    s2 = cp_model.CpSolver(); s2.parameters.max_time_in_seconds = D['tempsCouples']; s2.parameters.num_workers = fils
    s2.parameters.log_search_progress = True; s2.parameters.log_to_stdout = False
    s2.log_callback = lambda l: print(l, flush=True) if l.startswith('#') and not l.startswith('#Model') else None
    t1 = time.time(); r2 = s2.Solve(m2)
    print('couples : statut', s2.StatusName(r2), '| objectif', round(s2.ObjectiveValue()), '| borne', round(s2.BestObjectiveBound()), '| en', round(time.time() - t1), 's', flush=True)
    if r2 in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        out['couples'] = {
            'statut': s2.StatusName(r2), 'objectif': s2.ObjectiveValue(), 'borne': s2.BestObjectiveBound(),
            'paires': [{'a': a, 'b': b, 'couples': s2.Value(z), 'quais': [{'i': i, 'n': s2.Value(Q2[(a, b, i)]), 'q': s2.Value(Y[(a, b, i)]) / 10} for (aa, bb, i) in Q2 if (aa, bb) == (a, b) and s2.Value(Q2[(a, b, i)]) > 0], 'm': dm(a, b)} for (a, b), z in Z.items() if s2.Value(z) > 0],
        }
        out['couples']['nCouples'] = sum(p['couples'] for p in out['couples']['paires'])
        out['couples']['nPairesQuais'] = sum(q['n'] for p in out['couples']['paires'] for q in p['quais'])
        out['couples']['objetM'] = sum(q['q'] * p['m'] for p in out['couples']['paires'] for q in p['quais'])
json.dump(out, open(sortie, 'w', encoding='utf-8'))
