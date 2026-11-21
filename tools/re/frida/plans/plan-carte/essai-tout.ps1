# Relance complete apres redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement », mines en modules
# de 300) : bilan global (totaux-plan.json, besoins des passes), passes 1 a 4, petrochimie et aluminium refaites depuis la
# passe 1 du 2e tour (essai-rapide.ps1 -Depuis 6 -SansSynthese : passe commune et poles de gare gardes), puis le haut du
# plan avec le nouveau registre des gares (essai-haut.ps1 -NouveauDepart : passe 5, tournees CP-SAT, reseau, carte), puis
# le document des modules. Journaux : rapide.log puis haut.log (pages de suivi l'une apres l'autre).
# -Depuis <etape | rang> de la chaine rapide (defaut 6 : passe 1 du 2e tour) ; ex. -Depuis passe-petrole (20/11/2026 :
# modules de petrochimie de 2 machines, « relance avec cette taille de module »)
param([string]$Depuis = '6')
$dir = $PSScriptRoot
Set-Location $dir
Remove-Item haut.log, tout.log -ErrorAction SilentlyContinue
"debut $(Get-Date -Format o)" | Set-Content tout.log
python bilan-haut.py --global *> chaine-bilan-global.log
if ($LASTEXITCODE -ne 0) { 'ARRET : bilan global' | Add-Content tout.log; exit 1 }
(Select-String -Path chaine-bilan-global.log -Pattern '^points').Line | Add-Content tout.log
powershell -NoProfile -File "$dir\essai-rapide.ps1" -Depuis $Depuis -SansSynthese
if ((Get-Content rapide.log -Tail 1) -ne 'FIN') { 'ARRET : passes 1 a 4' | Add-Content tout.log; exit 1 }
'passes 1 a 4 refaites' | Add-Content tout.log
powershell -NoProfile -File "$dir\essai-haut.ps1" -NouveauDepart
if ((Get-Content haut.log -Tail 1) -ne 'FIN') { 'ARRET : haut du plan' | Add-Content tout.log; exit 1 }
node maj-doc-haut.js *>> tout.log
'FIN' | Add-Content tout.log
