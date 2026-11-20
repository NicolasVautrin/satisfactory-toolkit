# Plan complet pour plusieurs portees de convoyeur vers les poles de gare (utilisateur, 18/11/2026 : « 1,2 km pour les
# convoyeurs c'est beaucoup ») : poles-gare.js --R, chaine des passes, mesures du reseau ; resultats dans portees.log et
# copies par portee (poles-gare-R.json, gares-plan-R.json, chaine-passe4-R.log)
$dir = $PSScriptRoot
Set-Location $dir
Remove-Item portees.log -ErrorAction SilentlyContinue
foreach ($R in 500, 700, 900, 1200) {
  node poles-gare.js --R $R *> "poles-gare-$R.log"
  Remove-Item chaine.log -ErrorAction SilentlyContinue
  pwsh -NoProfile -File chaine-passes.ps1
  if (-not ((Get-Content chaine.log -Raw) -match 'FIN')) { "R $R : chaine en echec" | Add-Content portees.log; continue }
  Copy-Item poles-gare.json "poles-gare-$R.json"; Copy-Item gares-plan.json "gares-plan-$R.json"; Copy-Item chaine-passe4.log "chaine-passe4-$R.log"
  $res = node reseau-plan.js 2>&1 | Out-String
  $hub = (Get-Content "poles-gare-$R.log" | Select-Object -First 1)
  $reg = ([regex]::Match($res, '== registre[^\r\n]*')).Value
  $tr = ([regex]::Match($res, 'troncons les plus charges \(trains[^\r\n]*')).Value
  $manque = (Select-String -Path chaine-passe*.log -Pattern 'manque [1-9]' | ForEach-Object { $_.Line -replace '^.*== ', '' }) -join ' ; '
  $conv = node -e "const fs=require('fs');let n=0,m=0,t=0;for(const f of ['passe2.json','passe3.json','passe4.json','passe-alu.json']){const j=JSON.parse(fs.readFileSync(f,'utf8'));for(const c of j.convoyeurs||[]){n++;m=Math.max(m,c.m);t+=c.m;}}console.log('convoyeurs internes',n,'| plus long',m,'m | total',(t/1000).toFixed(1),'km')"
  "R $R | $hub" | Add-Content portees.log
  "   $reg" | Add-Content portees.log
  "   $tr" | Add-Content portees.log
  "   $conv" | Add-Content portees.log
  "   manques : $manque" | Add-Content portees.log
}
'FIN' | Add-Content portees.log
