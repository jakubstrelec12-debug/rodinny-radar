# Podklad k formuláři App Privacy

Podklad z kontroly kódu pro 0.6.1; nejde o odeslané prohlášení v App Store Connect.
Odpovědi musí zahrnovat i skutečné zpracování u dodavatelů, nikoli jen to,
že v kódu není analytický SDK.

| Oblast | Zjištěné chování |
| --- | --- |
| Účet | Aplikace nemá registraci ani přihlášení koncového uživatele. |
| Profily dětí | Přezdívka a věk se ukládají pouze přes AsyncStorage na zařízení. Nejsou obsažené v API požadavcích. |
| Oblíbené a nastavení | Lokální úložiště, případně systémové zálohy iOS. |
| Poloha | Dobrovolné oprávnění v popředí. Souřadnice se ukládají místně a slouží k místnímu filtrování; mohou být použité systémovým geokódováním a mapami Apple. Neodesílají se do naší databáze. |
| Ruční hledání města | Zadávaný text se při hledání odesílá na photon.komoot.io; požadavek zároveň předává běžná síťová metadata. |
| Načítání obsahu | HTTPS požadavky do Supabase. IP a provozní metadata mohou být v infrastrukturních protokolech. |
| Obrázky | Vlastní ilustrace jsou přibalené; případný image_url načítá obrázek od příslušného hostitele. |
| Podpora | E-mail a obsah zprávy jen pokud uživatel napíše podpoře. |
| Reklama a sledování | Žádná reklama, reklamní identifikátor ani sledovací/analytický SDK v závislostech aplikace. |
| Externí weby | Zdroj, rezervace a navigace se otevírají mimo aplikaci; mají vlastní pravidla. |

Nevybírat automaticky "Data Not Collected" jen podle lokálních profilů. Před
potvrzením formuláře je potřeba ověřit rozsah a uchování provozních protokolů
Supabase a Photon. Údaje zpracovávané výhradně v zařízení se podle pravidel Apple
do sběru nepočítají; to samo nevylučuje jiné síťové zpracování.

Oficiální podklad: https://developer.apple.com/app-store/app-privacy-details/

Kategorie Kids se nevybírá jen proto, že aplikace doporučuje dětské aktivity.
Uživatelé aplikace jsou rodiče. Věkové hodnocení vyplnit podle dotazníku Apple
a skutečného obsahu.
