# Rodinný radar
Mobilní pilot pro Jindřichův Hradec a okolí. Dětské profily a uložené akce zůstávají na zařízení.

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
V aktualizovaném checkoutu spusťte `npm ci` a `npx expo start --go --lan` ze složky `mobile/`. Připojte počítač a iPhone ke stejné Wi-Fi a naskenujte QR kód iPhonem. Tento test používá Expo Go, nikoli TestFlight, a nepotřebuje podpis Apple. Zkontrolujte úvod s tipem, přechod do detailu a zpět, pět záložek, věk dětí, GPS (povolenou i zamítnutou) a uložení po restartu.

## První sestavení pro TestFlight
Z připraveného checkoutu v `mobile/` se přihlaste v EAS a spusťte interaktivní build se správným týmem Expo a Apple:
```sh
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
```
Pokud EAS nemá pro aplikaci podpis, nechte jej po přihlášení k Apple Developer vytvořit nebo použít odpovídající certifikát a provisioning profile. Existující certifikáty neodvolávejte kvůli této chybě. Po úspěšném sestavení použijte `npx eas-cli@latest submit --platform ios --profile production` a vyberte právě vytvořený build. Po zpracování v App Store Connect jej přiřaďte interní skupině TestFlight. Teprve poté ověřte instalaci, povolenou i zamítnutou GPS, ruční lokalitu, profil dítěte a uložení akce po restartu.

## Obsah pilotu
Městský [export](https://www.jh.cz/xmlevents) poskytuje místní časy bez offsetu. `scripts/jh-pilot.py` připravuje kontrolovaný vstup pro pilot a převádí časy přes Europe/Prague včetně letního času. Skript vypisuje JSON, nic nezapisuje. Chybějící cena a věk zůstávají neuvedené; záznamy bez ověřených souřadnic v Jindřichově Hradci používají přibližnou vzdálenost, nikoli fiktivní špendlík na mapě. Jednorázový pilotní import není automatický sběr. Obrázky se nepřebírají bez ověřených podmínek.
