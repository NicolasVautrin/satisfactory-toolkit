# Modele en une passe resolu par CP-SAT (utilisateur, 21/11/2026 : « mon idee est de tout optimise en une passe », « go, grille
# de 8 m et 16 directions », gares en couples, « non la petrochimie doit trouver sa place », « carburant aussi », « go pour la
# 2 ») : tout le plan place d'un coup, positions libres, sans sites ni poles.
#   - donnees : une-passe.json (une-passe-donnees.js) ; un module = une position (X, Y) en cases de --grille UU (8 m) ;
#     gisements et nucleaire fixes ; modules de petrochimie caoutchouc / plastique / mixte facultatifs (actifs ou non) ;
#   - intrants : chaque intrant d'un module (decoupe en lignes : 1 200/min par convoyeur, 600/min par tuyau) est servi par
#     convoyeur depuis ses --ksrc sources les plus proches dans la solution courante (gisements, modules), ou par train ;
#     une ligne coute --ligne par m, longueur <= --rmax (700 m, RMAX des passes ; uranium : --ru, cout x --uranium) ;
#   - distance sur --directions directions : D >= cos(t) dx + sin(t) dy pour chaque direction (linéaire), comptee seulement
#     si la ligne est posee ;
#   - trains : couples de gares (une gare qui charge, une qui decharge, en miroir, 4 quais au plus, un objet par quai,
#     plafond du quai par objet) ; positions des deux bouts libres ; une source rejoint le bout de chargement par une ligne,
#     un intrant le bout de dechargement par une ligne ; conservation par objet dans chaque couple ; cout : --gare par couple
#     ouvert, --quai par quai, --train par m entre les deux bouts ;
#   - emprise au sol : rectangles sans chevauchement (modules et bouts de gares) ;
#   - manque : --manque par objet/min non livre.
# Tours : apres chaque resolution, les candidats (sources, couples) sont recalcules sur les nouvelles positions et la solution
# sert de depart au tour suivant.
#   python une_passe_cpsat.py [--temps 600] [--tours 3] [--ksrc 8] [--kgare 4] [--fils 16] [--depart une-passe-sol.json]
import argparse, json, math, os, sys, time
from ortools.sat.python import cp_model

S = os.path.dirname(os.path.abspath(__file__)) + os.sep
ap = argparse.ArgumentParser()
ap.add_argument('--temps', type=float, default=600)
ap.add_argument('--tours', type=int, default=3)
ap.add_argument('--ksrc', type=int, default=8)
ap.add_argument('--kgare', type=int, default=4)
ap.add_argument('--fils', type=int, default=16)
ap.add_argument('--grille', type=float, default=800)
ap.add_argument('--directions', type=int, default=16)
ap.add_argument('--ligne', type=float, default=100)
ap.add_argument('--rmax', type=float, default=700)
ap.add_argument('--ru', type=float, default=4500)
ap.add_argument('--uranium', type=float, default=0.1)
ap.add_argument('--train', type=float, default=50)
ap.add_argument('--gare', type=float, default=6e6)
ap.add_argument('--quai', type=float, default=5e5)
ap.add_argument('--manque', type=float, default=1e5)
ap.add_argument('--couples', type=int, default=0)
# pre-resolution allegee (21/11/2026 : complete, elle a pris les 300 s de l'essai ; sans elle, CP-SAT 9.15 s'arrete sur
# « Check failed: heuristics.fixed_search != nullptr ») : --presolve 0 la coupe, --sondage et --iter-presolve la dosent
ap.add_argument('--presolve', type=int, default=1)
ap.add_argument('--sondage', type=int, default=0)
ap.add_argument('--iter-presolve', type=int, default=1)
ap.add_argument('--depart', default='')
ap.add_argument('--sortie', default='une-passe-sol.json')
A = ap.parse_args()
t00 = time.time()

D = json.load(open(S + 'une-passe.json', encoding='utf-8'))
TY, EX, GIS, FIX = D['types'], D['exemplaires'], D['gisements'], D['fixes']
FL, QUAI, SANS = set(D['fluides']), D['quais'], set(D['sansTrain'])
G = A.grille
M_CASE = G / 100  # metres par case
DIX = 10  # debits en dixiemes d'objet/min (entiers pour CP-SAT)

# --- repere : cases de G UU depuis le coin de la carte (marge de 2 km autour des gisements et des modules)
xs = [e['x'] for e in EX] + [g['x'] for g in GIS] + [f['x'] for f in FIX]
ys = [e['y'] for e in EX] + [g['y'] for g in GIS] + [f['y'] for f in FIX]
X0, Y0 = min(xs) - 200000, min(ys) - 200000
W, H = int(math.ceil((max(xs) + 200000 - X0) / G)), int(math.ceil((max(ys) + 200000 - Y0) / G))
case = lambda x, y: (int(round((x - X0) / G)), int(round((y - Y0) / G)))
uu = lambda cx, cy: (X0 + cx * G, Y0 + cy * G)
DMAX = int(math.ceil(math.hypot(W, H)))
RMAX, RU = int(A.rmax / M_CASE), int(A.ru / M_CASE)

# --- emprise : HARDCODE (estimation) : 400 m2 par pile de 6 machines (machine + convoyeurs autour) ; bout de gare 16 x 80 m
# (gare + 4 quais) ; a remplacer par l'emprise des montages releves en jeu
def cote(t):
    m = t.get('machines') or 6
    return max(2, int(math.ceil(math.sqrt(m / 6 * 400) / M_CASE)))
GARE_W, GARE_H = int(math.ceil(80 / M_CASE)), int(math.ceil(16 / M_CASE))

# --- entites mobiles : modules puis bouts de gares
ents = []
for k, e in enumerate(EX):
    t = TY[e['type']]; c = cote(t)
    ents.append({'k': 'ex', 'i': k, 'w': c, 'h': c, 'x': e['x'], 'y': e['y'], 'opt': bool(e.get('facultatif')), 'actif': (not e.get('facultatif')) or bool(e.get('actif0'))})
# couples de gares : paires du plan (gares-plan.json : a charge, b decharge), une par gare, + 25 % en reserve
paires = json.load(open(S + 'gares-plan.json', encoding='utf-8'))['paires']
cpl0 = [(p['a'], p['b']) for p in paires for _ in range(max(1, p['gares']))]
NC = A.couples or int(len(cpl0) * 1.25)
for c in range(NC):
    a, b = cpl0[c % len(cpl0)]
    ouvert = c < len(cpl0)
    ents.append({'k': 'L', 'c': c, 'w': GARE_W, 'h': GARE_H, 'x': a['x'], 'y': a['y'], 'opt': True, 'actif': ouvert})
    ents.append({'k': 'U', 'c': c, 'w': GARE_W, 'h': GARE_H, 'x': b['x'], 'y': b['y'], 'opt': True, 'actif': ouvert})
iL = {e['c']: n for n, e in enumerate(ents) if e['k'] == 'L'}
iU = {e['c']: n for n, e in enumerate(ents) if e['k'] == 'U'}

# depart : solution precedente (positions, activations)
if A.depart and os.path.exists(S + A.depart):
    prev = json.load(open(S + A.depart, encoding='utf-8'))
    for n, p in enumerate(prev['entites']):
        if n < len(ents) and p['k'] == ents[n]['k']: ents[n].update({'x': p['x'], 'y': p['y'], 'actif': p['actif']})
    print('depart :', A.depart, flush=True)

# --- sources et intrants
# source : {'e': entite mobile ou None, 'p': case fixe, 'i': objet, 'cap': dixiemes}
SRC = []
for g in GIS:
    if g['q'] > 0: SRC.append({'e': None, 'p': case(g['x'], g['y']), 'i': g['res'], 'cap': int(round(g['q'] * DIX)), 'nom': g['path']})
for n, en in enumerate(ents):
    if en['k'] != 'ex': continue
    e = EX[en['i']]; t = TY[e['type']]
    SRC.append({'e': n, 'i': t['sortie'], 'cap': int(round(e['debit'] * DIX))})
    for i, c in t['coproduits'].items():
        if c * e['debit'] >= 0.5: SRC.append({'e': n, 'i': i, 'cap': int(round(c * e['debit'] * DIX))})
for f in FIX:
    for i, q in f['offres'].items():
        if q >= 0.5: SRC.append({'e': None, 'p': case(f['x'], f['y']), 'i': i, 'cap': int(round(q * DIX))})
# intrant : {'e' ou 'p', 'i', 'a' (dixiemes)} ; decoupe en lignes (1 200/min solide, 600/min fluide)
DEM = []
def ajd(e, p, i, q):
    lim = 600 if i in FL else 1200
    n = max(1, int(math.ceil(q / lim - 1e-9)))
    for _ in range(n):
        a = int(round(q / n * DIX))
        if a > 0: DEM.append({'e': e, 'p': p, 'i': i, 'a': a})
for n, en in enumerate(ents):
    if en['k'] != 'ex': continue
    e = EX[en['i']]; t = TY[e['type']]
    for i, c in t['par'].items(): ajd(n, None, i, c * e['debit'])
for f in FIX:
    for i, q in f['demandes'].items(): ajd(None, case(f['x'], f['y']), i, q)
parObjet = {}
for k, s in enumerate(SRC): parObjet.setdefault(s['i'], []).append(k)
print('modules', sum(1 for e in ents if e['k'] == 'ex'), '| couples possibles', NC, '| sources', len(SRC), '| intrants (lignes)', len(DEM), '| grille', W, 'x', H, 'cases de', M_CASE, 'm', flush=True)

DIRS = [(int(round(1000 * math.cos(2 * math.pi * k / A.directions))), int(round(1000 * math.sin(2 * math.pi * k / A.directions)))) for k in range(A.directions)]

# depart sans chevauchement : chaque entite active est posee sur la case libre la plus proche de sa position (spirale), les
# modules d'un meme groupe du plan, empiles au meme point, s'etalent autour de lui
def etale():
    occ = bytearray(W * H)
    libre = lambda cx, cy, w, h: 0 <= cx and 0 <= cy and cx + w <= W and cy + h <= H and all(occ[(cy + j) * W + cx + i] == 0 for j in range(h) for i in range(w))
    deplaces = 0
    for en in ents:
        if not en['actif']: continue
        cx, cy = case(en['x'], en['y']); w, h = en['w'], en['h']
        cx, cy = min(max(cx, 0), W - w), min(max(cy, 0), H - h)
        trouve = None
        for r in range(0, max(W, H)):
            pts = [(cx + i, cy + j) for i in range(-r, r + 1) for j in (-r, r)] + [(cx + i, cy + j) for j in range(-r + 1, r) for i in (-r, r)] if r else [(cx, cy)]
            for (px, py) in pts:
                if libre(px, py, w, h): trouve = (px, py); break
            if trouve: break
        if trouve != (cx, cy): deplaces += 1
        for j in range(h):
            for i in range(w): occ[(trouve[1] + j) * W + trouve[0] + i] = 1
        en['x'], en['y'] = uu(*trouve)
    return deplaces

def resoudre(tour):
    print('depart etale :', etale(), 'entites deplacees', flush=True)
    pos = lambda n: case(ents[n]['x'], ents[n]['y'])
    ou = lambda r: pos(r['e']) if r['e'] is not None else r['p']
    m = cp_model.CpModel()
    X, Y, ACT = {}, {}, {}
    for n, en in enumerate(ents):
        X[n] = m.NewIntVar(0, W - en['w'], 'x%d' % n); Y[n] = m.NewIntVar(0, H - en['h'], 'y%d' % n)
        if en['opt']: ACT[n] = m.NewBoolVar('a%d' % n)
    # couple ouvert = ses deux bouts presents
    OC = {}
    for c in range(NC):
        OC[c] = ACT[iL[c]]; m.Add(ACT[iU[c]] == OC[c])
    xe = lambda r: X[r['e']] if r['e'] is not None else r['p'][0]
    ye = lambda r: Y[r['e']] if r['e'] is not None else r['p'][1]
    act = lambda r: ACT.get(r['e']) if r['e'] is not None else None

    def distance(nom, xa, ya, xb, yb, lit, ub):
        d = m.NewIntVar(0, ub, nom)
        for c, s in DIRS: m.Add(1000 * d >= c * (xa - xb) + s * (ya - yb)).OnlyEnforceIf(lit)
        return d

    obj = []
    PC = A.ligne * M_CASE  # cout d'une ligne par case
    # convoyeurs : intrant <- ses ksrc sources les plus proches (meme objet, autre entite)
    sortants = {k: [] for k in range(len(SRC))}
    entrants = {d: [] for d in range(len(DEM))}
    liens = []
    for d, r in enumerate(DEM):
        i = r['i']; pr = ou(r)
        cand = [k for k in parObjet.get(i, []) if SRC[k]['e'] is None or SRC[k]['e'] != r['e']]
        cand.sort(key=lambda k: math.hypot(ou(SRC[k])[0] - pr[0], ou(SRC[k])[1] - pr[1]))
        ksrc = A.ksrc * (2 if i in SANS else 1)
        for k in cand[:ksrc]:
            s = SRC[k]; ub = min(r['a'], s['cap'])
            u = m.NewBoolVar(''); f = m.NewIntVar(0, ub, '')
            m.Add(f <= ub * u); m.Add(f >= u)
            lim = RU if i == 'Uranium' else RMAX
            dd = distance('', xe(r), ye(r), xe(s), ye(s), u, lim)
            obj.append((PC * (A.uranium if i == 'Uranium' else 1), dd))
            for a in (act(r), act(s)):
                if a is not None: m.AddImplication(u, a)
            sortants[k].append(f); entrants[d].append(f)
            liens.append(('c', d, k, u, f, dd))
    # trains : intrant -> bout de dechargement, source -> bout de chargement (kgare couples les plus proches)
    tr_in, tr_out = {}, {}  # (c, objet) -> flux
    for d, r in enumerate(DEM):
        if r['i'] in SANS: continue
        pr = ou(r)
        cs = sorted(range(NC), key=lambda c: math.hypot(pos(iU[c])[0] - pr[0], pos(iU[c])[1] - pr[1]))[:A.kgare]
        for c in cs:
            v = m.NewBoolVar(''); g = m.NewIntVar(0, r['a'], '')
            m.Add(g <= r['a'] * v); m.Add(g >= v); m.AddImplication(v, OC[c])
            if act(r) is not None: m.AddImplication(v, act(r))
            dd = distance('', xe(r), ye(r), X[iU[c]], Y[iU[c]], v, RMAX)
            obj.append((PC, dd)); entrants[d].append(g)
            tr_in.setdefault((c, r['i']), []).append(g)
            liens.append(('td', d, c, v, g, dd))
    for k, s in enumerate(SRC):
        if s['i'] in SANS: continue
        ps = ou(s)
        cs = sorted(range(NC), key=lambda c: math.hypot(pos(iL[c])[0] - ps[0], pos(iL[c])[1] - ps[1]))[:A.kgare]
        for c in cs:
            w = m.NewBoolVar(''); h = m.NewIntVar(0, s['cap'], '')
            m.Add(h <= s['cap'] * w); m.Add(h >= w); m.AddImplication(w, OC[c])
            if act(s) is not None: m.AddImplication(w, act(s))
            dd = distance('', xe(s), ye(s), X[iL[c]], Y[iL[c]], w, RMAX)
            obj.append((PC, dd)); sortants[k].append(h)
            tr_out.setdefault((c, s['i']), []).append(h)
            liens.append(('ts', k, c, w, h, dd))
    # capacite des sources, couverture des intrants (manque penalise)
    for k, s in enumerate(SRC):
        if not sortants[k]: continue
        a = act(s)
        m.Add(sum(sortants[k]) <= s['cap'] * (a if a is not None else 1))
    MQ = []
    for d, r in enumerate(DEM):
        q = m.NewIntVar(0, r['a'], 'm%d' % d); MQ.append(q)
        a = act(r)
        m.Add(sum(entrants[d]) + q == r['a'] * (a if a is not None else 1))
        obj.append((A.manque / DIX, q))
    # couples : conservation par objet, quais (un objet par quai, plafond), 4 quais, distance entre les bouts
    QV = {}
    for c in range(NC):
        its = set(i for (cc, i) in tr_in if cc == c) | set(i for (cc, i) in tr_out if cc == c)
        qs = []
        for i in its:
            ins, outs = tr_in.get((c, i), []), tr_out.get((c, i), [])
            m.Add(sum(outs) == sum(ins))
            q = m.NewIntVar(0, 4, ''); QV[(c, i)] = q; qs.append(q)
            m.Add(sum(outs) <= int(QUAI[i] * DIX) * q)
            obj.append((A.quai, q))
        if qs: m.Add(sum(qs) <= 4 * OC[c])
        obj.append((A.gare, OC[c]))
        tc = distance('t%d' % c, X[iL[c]], Y[iL[c]], X[iU[c]], Y[iU[c]], OC[c], DMAX)
        obj.append((A.train * M_CASE, tc))
    # emprise au sol
    xi, yi = [], []
    for n, en in enumerate(ents):
        if n in ACT:
            xi.append(m.NewOptionalFixedSizeIntervalVar(X[n], en['w'], ACT[n], '')); yi.append(m.NewOptionalFixedSizeIntervalVar(Y[n], en['h'], ACT[n], ''))
        else:
            xi.append(m.NewFixedSizeIntervalVar(X[n], en['w'], '')); yi.append(m.NewFixedSizeIntervalVar(Y[n], en['h'], ''))
    m.AddNoOverlap2D(xi, yi)
    # symetrie : modules facultatifs d'une meme sorte actives dans l'ordre
    par_type = {}
    for n, en in enumerate(ents):
        if en['k'] == 'ex' and en['opt']: par_type.setdefault(EX[en['i']]['type'], []).append(n)
    for ns in par_type.values():
        for a, b in zip(ns, ns[1:]): m.Add(ACT[a] >= ACT[b])
    m.Minimize(sum(int(round(c)) * v for c, v in obj))
    # depart : positions des entites (etalees sans chevauchement), activations
    for n, en in enumerate(ents):
        cx, cy = pos(n)
        m.AddHint(X[n], min(max(cx, 0), W - en['w'])); m.AddHint(Y[n], min(max(cy, 0), H - en['h']))
        if n in ACT: m.AddHint(ACT[n], 1 if en['actif'] else 0)
    st = m.Proto()
    print('tour', tour, ': modele', len(st.variables), 'variables,', len(st.constraints), 'contraintes, construit en', round(time.time() - t00), 's', flush=True)
    sol = cp_model.CpSolver()
    sol.parameters.max_time_in_seconds = A.temps
    sol.parameters.num_workers = A.fils
    sol.parameters.log_search_progress = True
    sol.parameters.repair_hint = True
    sol.parameters.cp_model_presolve = bool(A.presolve)
    sol.parameters.cp_model_probing_level = A.sondage
    sol.parameters.max_presolve_iterations = A.iter_presolve
    # journaux (utilisateur, 21/11/2026 : « je crois qu'il y a un handler pour pouvoir recuperer plus de logs ») : journal complet
    # de CP-SAT horodate dans <sortie>.cpsat.log (lignes « # » de progression recopiees ici), progres de la borne, et a chaque
    # solution une ligne de bilan ; meilleure solution ecrite dans <sortie> au plus toutes les 60 s (carte en cours de route)
    jf = open(S + A.sortie.replace('.json', '') + '.cpsat.log', 'a', encoding='utf-8')
    t0 = time.time()
    def journal(l):
        jf.write('%7.1f %s\n' % (time.time() - t0, l)); jf.flush()
        if l.startswith('#'): print(l, flush=True)
    sol.parameters.log_to_stdout = False
    sol.log_callback = journal
    sol.best_bound_callback = lambda b: print('   borne %.0f a %.0f s' % (b, time.time() - t0), flush=True)

    def extraire(V, statut, objectif, borne):
        lc = [(d, k, V(f), V(dd)) for (t, d, k, u, f, dd) in liens if t == 'c' and V(u)]
        ltd = [(d, c, V(g), V(dd)) for (t, d, c, v, g, dd) in liens if t == 'td' and V(v)]
        lts = [(k, c, V(h), V(dd)) for (t, k, c, w, h, dd) in liens if t == 'ts' and V(w)]
        ouverts = [c for c in range(NC) if V(OC[c])]
        quais = {(c, i): V(q) for (c, i), q in QV.items() if V(q) > 0}
        mq = sum(V(q) for q in MQ) / DIX
        pos_ = [uu(V(X[n]), V(Y[n])) for n in range(len(ents))]
        act_ = [bool(V(ACT[n])) if n in ACT else True for n in range(len(ents))]
        km = lambda L: sum(x[3] for x in L) * M_CASE / 1000
        bilan = {'lignes': len(lc), 'km': round(km(lc), 1), 'lignesGares': len(ltd) + len(lts), 'kmGares': round(km(ltd) + km(lts), 1), 'couples': len(ouverts), 'quais': sum(quais.values()), 'manque': round(mq),
                 'facultatifs': {t: sum(1 for n in ns if act_[n]) for t, ns in par_type.items()}}
        res = {
            'tour': tour, 'statut': statut, 'objectif': objectif, 'borne': borne, 'bilan': bilan,
            'entites': [{'k': e['k'], 'x': pos_[n][0], 'y': pos_[n][1], 'actif': act_[n], 'i': e.get('i'), 'c': e.get('c'), 'type': EX[e['i']]['type'] if e['k'] == 'ex' else None} for n, e in enumerate(ents)],
            'convoyeurs': [{'intrant': d, 'objet': DEM[d]['i'], 'source': k, 'q': f / DIX, 'm': dd * M_CASE} for (d, k, f, dd) in lc],
            'dechargements': [{'intrant': d, 'objet': DEM[d]['i'], 'couple': c, 'q': g / DIX, 'm': dd * M_CASE} for (d, c, g, dd) in ltd],
            'chargements': [{'source': k, 'objet': SRC[k]['i'], 'couple': c, 'q': h / DIX, 'm': dd * M_CASE} for (k, c, h, dd) in lts],
            'quais': [{'couple': c, 'objet': i, 'quais': q} for (c, i), q in quais.items()],
            'couples': ouverts, 'manque': mq,
            'intrants': [{'e': r['e'], 'p': r['p'], 'i': r['i'], 'a': r['a'] / DIX} for r in DEM],
            'sources': [{'e': s_['e'], 'p': s_.get('p'), 'i': s_['i'], 'cap': s_['cap'] / DIX} for s_ in SRC],
            'repere': {'X0': X0, 'Y0': Y0, 'G': G},
        }
        return res

    class Suivi(cp_model.CpSolverSolutionCallback):
        def __init__(self):
            super().__init__(); self.n = 0; self.ecrit = -1e9
        def on_solution_callback(self):
            self.n += 1; t = time.time() - t0
            ecrire = t - self.ecrit >= 60
            r_ = extraire(self.Value, 'en cours', self.ObjectiveValue(), self.BestObjectiveBound())
            b_ = r_['bilan']
            print('solution %d a %.0f s : objectif %.0f | borne %.0f | manque %d objets/min | convoyeurs %d lignes %.1f km | gares %d couples %d quais, %d lignes %.1f km | petrochimie %s' % (
                self.n, t, self.ObjectiveValue(), self.BestObjectiveBound(), b_['manque'], b_['lignes'], b_['km'], b_['couples'], b_['quais'], b_['lignesGares'], b_['kmGares'], b_['facultatifs']), flush=True)
            if ecrire:
                json.dump(r_, open(S + A.sortie, 'w', encoding='utf-8')); self.ecrit = t

    r = sol.Solve(m, Suivi())
    jf.close()
    print('tour', tour, ':', sol.StatusName(r), '| objectif', round(sol.ObjectiveValue()), '| borne', round(sol.BestObjectiveBound()), '| en', round(time.time() - t0), 's', flush=True)
    if r not in (cp_model.OPTIMAL, cp_model.FEASIBLE): return None
    res = extraire(sol.Value, sol.StatusName(r), sol.ObjectiveValue(), sol.BestObjectiveBound())
    for n, en in enumerate(ents):
        en.update({'x': res['entites'][n]['x'], 'y': res['entites'][n]['y'], 'actif': res['entites'][n]['actif']})
    print('   bilan :', json.dumps(res['bilan'], ensure_ascii=False), flush=True)
    return res

for tour in range(1, A.tours + 1):
    res = resoudre(tour)
    if res is None: print('pas de solution au tour', tour); break
    json.dump(res, open(S + A.sortie, 'w', encoding='utf-8'))
    print('ecrit', A.sortie, flush=True)
print('fin en', round(time.time() - t00), 's')
