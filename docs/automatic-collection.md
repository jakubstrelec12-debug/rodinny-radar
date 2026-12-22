# Automatický sběr akcí

Nasazení 22. 12. 2026. Běží na serveru Supabase bez otevřeného počítače a bez
aktualizace iOS aplikace. Publikované řádky načítá již vydaná verze 0.6.1.

| Zdroj | Čtený podklad | Spouštění (UTC) |
| --- | --- | --- |
| DDM Jindřichův Hradec | seznam akcí a jejich detaily | každé dvě hodiny v :00 |
| Město Jindřichův Hradec | veřejný XML export https://www.jh.cz/xmlevents | každé dvě hodiny v :05 |
| Muzeum Jindřichohradecka | výstavy a akce včetně stránkování a detailů | každé dvě hodiny v :10 |
| Hvězdárna a planetárium Františka Nušla | tabulky měsíčního programu | každé dvě hodiny v :15 |

Všechny hodiny jsou sudé. V Česku se liší o +1 hodinu v zimě a +2 v létě.
Sběr respektuje příslušné skupiny a cesty robots.txt, minimálně 1,5 sekundy mezi
požadavky na jeden server a odpovědi 429/503. Žádné obcházení přihlášení či blokací.

## Co se zveřejní

- Strukturovaně doložený název, datum, místo, odkaz a případně výslovný věk/cena.
- Rodinné a dětské akce města a muzea; program planetária a dětské akce DDM.
- První oblast je Jindřichův Hradec. Neznámá či jiná lokalita se nesmí automaticky
  přepsat na Jindřichův Hradec. Stávající místa a výlety z pilotu jsou samostatná
  kurátorovaná data, ne předstírané aktuální akce.
- Chybějící údaje zůstanou prázdné; vzdálenost bez přesných souřadnic je v klientu
  přibližná. Rozsah výstavy se neprezentuje jako každodenní otevření.
- Fotografie, plakáty a původní popisy se nekopírují. Používají se vlastní ilustrace
  a stručný vlastní text s původním odkazem.

Nejde o pokrytí všech akcí na internetu. Facebook a Instagram nejsou připojené;
bez oficiálního přístupu není jejich obsah skrytě stahován.

## Aktualizace a kontrola

Časy se převádějí přes Europe/Prague včetně letního času. Neplatné nebo
nejednoznačné časy se nepustí do veřejné nabídky. Prošlé termíny klient odfiltruje.
Opakované spuštění aktualizuje stejný identifikátor; původní odkazy z více zdrojů
vedou na společnou položku. Přímý pořadatel má přednost před městským přehledem.

Výslovně zrušená akce se označí `cancelled`. Zmizelá akce se po alespoň třech
úspěšných úplných kontrolách a 24 hodinách stáhne do `draft`; samotný výpadek webu
se za zrušení nepovažuje. Automaticky spravované záznamy bez ověření po 7 dnech
se stáhnou při následujícím dokončeném běhu nebo nezávislou hodinovou úklidovou
úlohou i při nedostupné Edge Function.

Každý běh má zápis v `radar_collection_runs`, vazby původních zdrojů jsou
v `radar_event_origins`. Tyto tabulky a zapisovací RPC nejsou přístupné veřejnému
klientovi. Tajemství spouštění je pouze v Supabase Vault.

## Dohled

`GET https://tyvwhyobokwbwiapdoew.supabase.co/functions/v1/radar-collector?health=1`
vrací jen stav zdrojů a časy. HTTP 503 znamená chybějící úspěšný běh po 8 hodinách
nebo alespoň tři chyby za sebou. GitHub Actions kontroluje tento endpoint každou
hodinu a při problému skončí jako failed. Doručení e-mailu závisí na uživatelově
nastavení oznámení GitHub Actions; samostatná e-mailová/SMS služba není zapojená.

Ruční ověření bez zápisu:

```sh
node --test tests/collector/core.test.mjs
node scripts/check-collector-health.mjs
```

`tests/collector/database.sql` ověřuje publikaci, opakovaný import, deduplikaci,
zrušení, stažení a oddělení oprávnění v transakci zakončené ROLLBACK.
