# Niveaux du plan de l'optimiseur (usine.sqlite, tables plan_*) : niveau d'un objet = 1 + niveau max de ses intrants
# (minerais et fluides extraits = 0), par la recette du plan qui le produit. Liste par niveau : objet, debit produit,
# recette, machines, intrants (debits). Usage : python plan-niveaux.py [niveau_min]
import sqlite3, sys, collections
c = sqlite3.connect('file:C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite?mode=ro', uri=True)
nom = dict(c.execute('select objet, nom from plan_objet'))
ext = dict(c.execute('select objet, debit from plan_extraction'))
sink = {o: (d, p) for o, d, p in c.execute('select objet, debit, points from plan_sink')}
rec = {r: dict(nom=n, machine=m, produit=p, machines=k) for r, n, m, a, p, k in c.execute('select * from plan_recette')}
flux = collections.defaultdict(dict)
for r, o, q in c.execute('select recette, objet, par_machine from plan_flux'):
    flux[r][o] = q
gen = list(c.execute('select genre, nombre, flux from plan_generateur'))
NMIN = int(sys.argv[1]) if len(sys.argv) > 1 else 0
niv = {o: 0 for o in ext}
for _ in range(60):
    ch = False
    for r, R in rec.items():
        if R['machines'] <= 1e-6: continue
        ins = [o for o, q in flux[r].items() if q < 0]
        sorties = [o for o, q in flux[r].items() if q > 0]
        if not all(o in niv for o in ins): continue
        n = 1 + max([niv[o] for o in ins] or [0])
        for o in sorties:
            if o in ext: continue
            if o not in niv or (o == R['produit'] and n < niv[o]) or (o != R['produit'] and o not in niv):
                if niv.get(o) != n: niv[o] = n; ch = True
    if not ch: break
prod = collections.defaultdict(float); conso = collections.defaultdict(float)
for r, R in rec.items():
    for o, q in flux[r].items():
        v = q * R['machines']
        (prod if v > 0 else conso)[o] += abs(v)
par_niv = collections.defaultdict(list)
for r, R in rec.items():
    if R['machines'] <= 1e-6: continue
    p = R['produit']
    par_niv[niv.get(p, 99)].append(r)
for n in sorted(par_niv):
    if n < NMIN: continue
    print('=== niveau', n)
    for r in sorted(par_niv[n], key=lambda r: -prod[rec[r]['produit']]):
        R = rec[r]; p = R['produit']; k = R['machines']
        ins = ', '.join(f"{nom.get(o, o)} {(-q * k):.0f}" for o, q in flux[r].items() if q < 0)
        outs = ', '.join(f"{nom.get(o, o)} {(q * k):.0f}" for o, q in flux[r].items() if q > 0 and o != p)
        s = f" | sink {sink[p][0]:.1f}/min ({sink[p][1]:.0f} pts)" if p in sink else ''
        print(f"  {nom.get(p, p):32s} {flux[r][p] * k:9.1f}/min  {R['nom']} x {k:.1f} {R['machine'].replace('Desc_', '').replace('_C', '')}{s}")
        print(f"      <- {ins}" + (f" | aussi -> {outs}" if outs else ''))
print('=== generateurs')
for g, n, f in gen: print('  ', g, n, f)
print('=== sink', {nom.get(o, o): v for o, v in sink.items()})
