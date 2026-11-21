# Resout un modele au format LP (CPLEX) avec HiGHS natif (highspy) et ecrit la solution en JSON :
# { status, objective, gap, columns: { nom: valeur non nulle } }
#   python -I resoudre_lp.py <modele.lp> <solution.json> [temps_s=300] [ecart=0.02]
import json
import sys

import highspy

modele, sortie = sys.argv[1], sys.argv[2]
temps = float(sys.argv[3]) if len(sys.argv) > 3 else 300.0
ecart = float(sys.argv[4]) if len(sys.argv) > 4 else 0.02
h = highspy.Highs()
# journal du solveur dans <solution.json>.log (utilisateur, 18/11/2026 : « tu peux voir la convergence du solveur ? ») :
# bornes primale / duale et ecart au fil du temps, lisible pendant la resolution
h.setOptionValue('output_flag', True)
h.setOptionValue('log_to_console', False)
import os
# en rejeu (REUTILISER_SOL, plus bas), journal a part : celui de la vraie resolution est garde
h.setOptionValue('log_file', sortie + ('.rejeu.log' if os.environ.get('REUTILISER_SOL') == '1' and os.path.exists(sortie) else '.log'))
h.setOptionValue('time_limit', temps)
h.setOptionValue('mip_rel_gap', ecart)
# options de HiGHS au choix (variable d'environnement OPTIONS_HIGHS : cle=valeur;cle=valeur, ex. solver=ipm) : sur le grand
# programme lineaire de une-passe-lp.js (250 000 colonnes), le simplexe dual met plus de 15 min
for _opt in filter(None, os.environ.get('OPTIONS_HIGHS', '').split(';')):
    _k, _v = _opt.split('=', 1)
    for _conv in (int, float, str):
        try:
            _val = _conv(_v)
        except ValueError:
            continue
        if str(h.setOptionValue(_k.strip(), _val)).endswith('kOk'):
            break
h.readModel(modele)
import hashlib, os, time
with open(modele, 'rb') as f:
    empreinte = hashlib.sha1(f.read()).hexdigest()
# rejeu sans resolution (utilisateur, 19/11/2026 : « t'as moyen de relancer uniquement une etape ») : avec REUTILISER_SOL=1,
# la solution deja ecrite est rendue telle quelle si elle va avec ce modele (meme empreinte du .lp quand elle est notee,
# sinon toutes ses variables presentes dans le modele) ; sert a rejouer les passes en amont d'une etape a refaire
if os.environ.get('REUTILISER_SOL') == '1' and os.path.exists(sortie):
    with open(sortie, encoding='utf-8') as f:
        ancienne = json.load(f)
    noms_modele = {h.getColName(i)[1] for i in range(h.getNumCol())}
    if ancienne.get('lp', empreinte) == empreinte and all(k in noms_modele for k in ancienne['columns']):
        print('solution reprise sans resolution')
        print(ancienne['status'], ancienne['objective'], ancienne['gap'])
        sys.exit(0)
    print('solution enregistree incompatible avec ce modele : resolution')
    h.setOptionValue('log_file', sortie + '.log')  # vraie resolution : journal habituel (lu par la page de suivi)
# mise a l'echelle de l'objectif (HiGHS : « Problem has some excessively large costs, consider setting the
# user_objective_scale option ») : puissance de 2 qui ramene le plus grand cout vers 1e6 ; ne change pas la solution
try:
    import math
    couts = [abs(c) for c in h.getLp().col_cost_ if c]
    if couts and max(couts) > 1e6:
        h.setOptionValue('user_objective_scale', -int(math.ceil(math.log2(max(couts) / 1e6))))
except Exception as e:  # option absente d'une ancienne version : on resout sans
    print('mise a l echelle ignoree :', e)
# solution de depart optionnelle (5e argument : JSON { nom: valeur }) : point de depart du solveur, qui ne peut que l'ameliorer
# (ou variable d'environnement DEPART ; un fichier de solution { columns: ... } convient aussi)
fichier_depart = sys.argv[5] if len(sys.argv) > 5 else os.environ.get('DEPART')
if fichier_depart and os.path.exists(fichier_depart):
    with open(fichier_depart, encoding='utf-8') as f:
        depart = json.load(f)
    if isinstance(depart.get('columns'), dict):
        depart = depart['columns']
    print('solution de depart :', fichier_depart, len(depart), 'variables')
    nc = h.getNumCol()
    idx = {h.getColName(i)[1]: i for i in range(nc)}
    valeurs = [0.0] * nc
    for k, v in depart.items():
        if k in idx:
            valeurs[idx[k]] = float(v)
    s = highspy.HighsSolution()
    s.col_value = valeurs  # liste complete (affecter case par case ne passerait pas la frontiere pybind)
    s.value_valid = True
    h.setSolution(s)
# arret sur ralentissement (utilisateur, 19/11/2026 : « pour moi lorsque la convergence ralentit on peut s'arreter ») :
# variable d'environnement STAGNATION = secondes ; on interrompt quand la meilleure solution n'a pas gagne au moins
# STAGNATION_GAIN (defaut 1 %) depuis STAGNATION secondes (apres au moins STAGNATION_MIN secondes de calcul).
# STAGNATION_ECART (optionnel, desactive par defaut) : n'arreter que sous cet ecart. Ecarte comme critere le 19/11
# (utilisateur : « on n'est jamais descendu en dessous de 20 % en 20 et 40 min, pourquoi 15 % ») : l'ecart atteint depend
# de la passe et de la version du modele (passe 4 : 13, 29, 26 % a 20 min) ; ce qui est stable, c'est la longueur des
# paliers avant un nouveau gain (jusqu'a 7,5 min pour la passe 4 et les tournees : analyse-convergence.js) -> c'est la
# fenetre STAGNATION qui doit les depasser
STAG = float(os.environ.get('STAGNATION', '0') or 0)
etat = {'ref': None, 't_ref': time.time(), 't0': time.time(), 'arret': False}
if STAG > 0:
    GAIN = float(os.environ.get('STAGNATION_GAIN', '0.01'))
    TMIN = float(os.environ.get('STAGNATION_MIN', '60'))
    ECART_MAX = float(os.environ.get('STAGNATION_ECART', 'inf'))
    def ameliore(e):
        v = e.data_out.objective_function_value
        if etat['ref'] is None or v < etat['ref'] - GAIN * abs(etat['ref']):
            etat['ref'], etat['t_ref'] = v, time.time()
    def interruption(e):
        t = time.time()
        ecart_courant = getattr(e.data_out, 'mip_gap', 0.0)
        if etat['ref'] is not None and t - etat['t0'] > TMIN and t - etat['t_ref'] > STAG and ecart_courant < ECART_MAX:
            etat['arret'] = True
            e.interrupt()
    h.cbMipImprovingSolution.subscribe(ameliore)
    h.cbMipInterrupt.subscribe(interruption)
h.run()
if etat['arret']:
    print('arret : pas de gain de plus de %g %% depuis %d s (apres %d s)' % (100 * float(os.environ.get('STAGNATION_GAIN', '0.01')), STAG, time.time() - etat['t0']))
info = h.getInfo()
sol = h.getSolution()
n = h.getNumCol()
noms = [h.getColName(i)[1] for i in range(n)]
vals = list(sol.col_value)
res = {
    'status': h.modelStatusToString(h.getModelStatus()),
    'objective': info.objective_function_value,
    'gap': getattr(info, 'mip_gap', None),
    'lp': empreinte,
    'columns': {k: v for k, v in zip(noms, vals) if abs(v) > 1e-9},
}
with open(sortie, 'w', encoding='utf-8') as f:
    json.dump(res, f)
print(res['status'], res['objective'], res['gap'])
