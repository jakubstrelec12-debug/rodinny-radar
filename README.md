# Kam s dětmi

Pracovní název aplikace, dříve Rodinný radar. Vzhled používá fialovou a žlutou
a ikonu usměvavého mapového špendlíku s hvězdou. Identita projektu Expo,
bundle ID a klíč uložených dat zůstávají stejné, aby navazovaly dosavadní instalace.
Název není ověřený jako dostupná ochranná známka; podobné názvy používají i jiné
rodinné portály. Před veřejným uvedením je potřeba dokončit výběr značky.

Mobilní pilot pro Jindřichův Hradec a okolí. Dětské profily a uložené akce zůstávají na zařízení.

## Verze 0.6

Samostatné seznamy akcí s termínem a míst pro výlety, hledání podle názvu,
rychlé filtry Dnes / Víkend / Uvnitř / Venku / Zdarma. Praktické informace
v databázi zahrnují poznámku k provozu, sezóně, ceně a rezervaci, pokud byly
ověřené ze zdroje. Aktuální pilot má při ověření 21. 12. 2026 celkem 15
nadcházejících akcí a 9 míst. Importované podklady jsou v `docs/pilot-content.json`;
nejde o automatickou aktualizaci těchto míst.

## Ověření čistého sestavení
Z adresáře `mobile/` s Node.js 22+:
```sh
npm ci
npm test
npx expo-doctor
npm run check:ios
```
Poslední příkaz ověřuje iOS JavaScript bundle, nevytváří podepsanou aplikaci.

## Rychlý místní test na iPhonu
Na iPhonu otevřete Expo Go a v profilu zkontrolujte přihlášený účet. V aktualizovaném checkoutu ze složky `mobile/` spusťte:

```sh
npm ci
npx expo login
npx expo start --go --lan
```

V terminálu se přihlaste **stejným účtem Expo jako na iPhonu** ([požadavek Expo Go pro iOS](https://expo.dev/changelog/expo-go-57-login)). Připojte počítač a iPhone ke stejné Wi-Fi a naskenujte nový QR kód iPhonem. Pokud Expo Go hlásí nekompatibilní SDK, zkontrolujte jeho verzi: aplikace cílí na SDK 58. Tento test nepoužívá TestFlight ani podpis Apple. Zkontrolujte úvod s tipem, přechod do detailu a zpět, pět záložek, věk dětí, GPS (povolenou i zamítnutou) a uložení po restartu.

## První sestavení pro TestFlight

Po přihlášení lze celý místní proces spustit z `mobile/` příkazem
`npm run testflight`. Přihlášení k Expo přes existující relaci v prohlížeči:
`npx --yes eas-cli@28.5.0 login --browser`. Samotný QR pro Expo Go účet pro
podpis a distribuci neověřuje.

Cloudový workflow sestaví a odešle přesně vytvořený build, pokud má EAS
uložený platný podpis a údaje pro App Store Connect. Lze jej spustit ručně;
push na `main` jej spustí jen s označením `[testflight]` ve zprávě commitu.
Podpis Apple nelze nahradit pouhým sestavením JS bundle. Po zpracování je
ještě nutné ověřit přiřazení buildu interní skupině testerů v App Store Connect.
Projekt Expo už je propojený (`strelda12s-team/jakub`). Z připraveného checkoutu v `mobile/` se přihlaste v EAS a spusťte interaktivní cloudové sestavení se správným týmem Expo a Apple. Spustit ho lze z macOS, Windows i Linuxu. [Sestavení z GitHubu](https://docs.expo.dev/build/building-from-github/#a-successful-build-from-your-local-machine) má smysl až po prvním úspěšném sestavení přes EAS CLI:
```sh
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
```
Pokud EAS nemá pro aplikaci podpis, nechte jej po přihlášení k Apple Developer vytvořit nebo použít odpovídající certifikát a provisioning profile. Existující certifikáty neodvolávejte kvůli této chybě. Po úspěšném sestavení použijte `npx eas-cli@latest submit --platform ios --profile production` a vyberte právě vytvořený build. Po zpracování v App Store Connect jej přiřaďte interní skupině TestFlight. Teprve poté ověřte instalaci, povolenou i zamítnutou GPS, ruční lokalitu, profil dítěte a uložení akce po restartu.

## Automatický sběr akcí

Od 22. 12. 2026 běží na Supabase automatický sběr a publikace z DDM,
městského XML kalendáře, Muzea Jindřichohradecka a planetária. Každý zdroj se
kontroluje po dvou hodinách. Neúplná data se nezveřejní, import řeší duplicity,
zrušení a stažení zastaralých nabídek. [Provozní popis](docs/automatic-collection.md)
a [ověření nasazení](docs/collector-verification-2026-12-22.md). Starší pilotní
skript níže je jednorázový nástroj; pravidelný sběr zajišťuje Edge Function.

## Obsah pilotu
Městský [export](https://www.jh.cz/xmlevents) poskytuje místní časy bez offsetu. `scripts/jh-pilot.py` připravuje kontrolovaný vstup pro pilot a převádí časy přes Europe/Prague včetně letního času. Skript vypisuje JSON, nic nezapisuje. Chybějící cena a věk zůstávají neuvedené; záznamy bez ověřených souřadnic v Jindřichově Hradci používají přibližnou vzdálenost, nikoli fiktivní špendlík na mapě. Jednorázový pilotní import není automatický sběr. Obrázky se nepřebírají bez ověřených podmínek.
