# Ověření nasazeného sběru — 22. 12. 2026

- Supabase `radar-collector`, nasazená verze 7.
- Čtyři aktivní plánované úlohy, každá po dvou hodinách; samostatný hodinový stale guard.
- DDM: úspěšný import, následný běh 0 nových / 2 aktualizované.
- Planetárium: první běh 34 nových, druhý 0 nových / 34 aktualizovaných.
- Muzeum: první běh 1 nová / 2 aktualizované, po doplnění stránkování 0 nových / 3 aktualizované.
- Město: HTML adaptér nahrazen úplným oficiálním XML exportem. Úspěšný průchod
  207 záznamy, rodinné termíny filtrovány a zveřejněny; poslední běh 11 nových /
  13 existujících (včetně zdrojových aliasů).
- Datová vrstva stávající aplikace (`loadEvents`, anonymní veřejný API klíč):
  62 probíhajících/budoucích akcí a 9 míst, z toho 47 nových automatických akcí.
  Všech 62 akcí má pro klienta přesnou nebo přibližnou lokalitu.
- 15 regresních testů prošlo: zimní/letní čas, neexistující data, více termínů,
  věk/cena, cílení na děti, zrušení, výstavní období, robots.txt a chyba zdroje.
- Transakční databázové testy prošly a byly vráceny ROLLBACK: opakovaný import,
  více původních zdrojů pro jeden event, zrušení/obnovení, stažení, zámek běhu,
  zápis chyby a nepřístupnost zapisovacích RPC pro anon/authenticated.
- Žádný nový soukromý klíč nebyl vytvořen ani uložen do repozitáře. Používá se
  stávající Vault secret. Veřejný stav nevrací tajemství ani syrové zdrojové HTML.
- Kontrola Supabase nezjistila nové bezpečnostní nálezy; zůstává dříve existující
  upozornění na rozšíření pg_net v public schématu.

Počty jsou snímek ověření, nikoliv pevně daná velikost nabídky. Sběr pokračuje
automaticky; skutečné chyby/časy dalších běhů jsou v databázi a v health endpointu.
