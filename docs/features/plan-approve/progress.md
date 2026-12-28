# plan-approve: haladás

### 1. Ellenőrzések és a napló olvasása · ✅
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés (tesztek, piros): `pnpm typecheck` → nincs típushiba; `pnpm test` → 213 teszt, 176 zöld (a régiek mind), 37 piros (mind új).

Ellenőrzés (kód, zöld): `pnpm typecheck && pnpm test` → nincs típushiba; 213 teszt, mind zöld. Tesztcommit: 8f465af, a `tests/` azóta nem változott.

A piros tesztek bukásának oka a hiányzó működés volt:
- `tests/plan-approve.test.ts`, 32 teszt (K1–K9, K17–K23, K25–K38, a `-m` értéke és az ellenőrzések sorrendje): az üres váz „plan:approve: nincs kész” hibája.
- `tests/plan-approve.test.ts`, 1 teszt: a súgóban még nem volt `plan:approve`.
- `tests/renumber.test.ts` és `tests/view.test.ts`, 2-2 teszt: a régi elemzőt megtévesztette a jelölő korábbi említése és a kódblokkban álló `## ` sor.

Amit érdemes tudni:
- Minden hibaeset terminál nélkül is lefut, az alapeseteik valódi ál-terminálban is: ott derül ki, hogy a parancs nem kérdez.
- A tesztek a teljes kimenetet hasonlítják, a tördeléstől eltekintve: más szöveg nem jelenhet meg mellette.
- Az `inTerminal` új `redirect` beállítása külön ellenőrizve: csak a bemenetet, illetve csak a kimenetet veszi el a termináltól.
- A K23 az első átnézés után bővült: S méretnél az `adf:` név puszta említése a cím alatt nem számít jelölőnek.
- K27, a felhasználó döntése (2026-12-28): ha a naplósor érvényes JSON, de nem objektum (`[]`, `5`), a hiba oka „nem JSON-objektum”.
- K29, a felhasználó döntése (2026-12-28): az alakra jó, de nem létező dátum (`2026-13-45`, `2026-02-30`) is hibás sor, a K29 szövegével.
- Jelölő, a felhasználó döntése (2026-12-28): csak az a sor eleji megjegyzés jelölő, ahol a `<!--` után rögtön (szóköz lehet közte) az `adf:` név jön. Ha a megjegyzés csak a szövege közben említi, nem jelölő.
- K31, a felhasználó döntése (2026-12-28): a csak szóközökből álló naplósor üres sornak számít, ugyanazzal a szöveggel.
- **A 2. lépésnek:** ha minden ellenőrzés jó és van terminál, a parancs most „még nincs kész” hibával, 1-es kóddal áll meg (`approveNotReady`); ezt kell kiváltani. A `parseArgs` a megjegyzést már visszaadja, de még semmi nem használja.
- Már itt elkészült, de a tesztje a 2. lépésé: az üres napló nem hiba (K14), az S méretű terv átengedése (K24), és az elemző része a K12-ből és a K13-ból.
- Behúzott `<!-- adf:… -->` nem jelölő: a terv szerint a jelölő „csak a sor elején” áll. Teszt nincs rá.
- A `code` sor nem szöveges `note` mezője nem hiba: a terv szerint a `note`-ot csak a `plan` sornál kell nézni, „a `code` sor többi mezőjét a `code:approve` terve dönti el”. Teszt nincs rá.
- Megjegyzésben álló `## ` sor sem cím, mint a kódblokkban álló: különben K-sorok maradnának ki szó nélkül. Teszt nincs rá.
- Az `editableParts` a hosszabb (négy backtickes) kódblokkot nem kezeli külön: a benne álló három backtickes sor lezárja. Ez régi korlát, a terv szerint a függvény nem változik.
- A számozó a részcím K-listájánál a kódblokkban álló `#` kezdetű sort még a rész végének veszi (`renumber.mjs`); a lépés ezt nem kéri, ezért nem változott.
- A gitignore-olt `plan.md` vagy `approvals.jsonl` nem számít nem commitolt változásnak, mert a `git status` nem mutatja (`hasChanges`).

### 2. Megmutatás, kérdés, írás és commit · ⏳
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés (tesztek, piros): `pnpm typecheck` → nincs típushiba; `pnpm test` → 264 teszt, 216 zöld (a 213 régi mind, és 3 új), 48 piros (mind új: 33 teszt és a K24, K42, K43, K44 15 altesztje).

A piros tesztek bukásának oka a hiányzó működés:
- `tests/plan-approve.test.ts`, 26 teszt (K10–K16, K24, K39–K53, a megmutatott rész megjegyzései, az üres napló, a Ctrl+C a hook alatt): a kérdés nem jelenik meg, a parancs a „még nincs kész” hibával áll meg.
- `tests/plan-approve.test.ts`, `tests/renumber.test.ts` és `tests/view.test.ts`, 7 teszt: az elemző a megjegyzések egy részét még rosszul kezeli (lent).

Amit érdemes tudni:
- **A megjegyzések, a felhasználó döntése (2026-12-28), a terv kiegészítése:** a közös elemző (`skills/shared/plan-k.mjs`) a HTML-megjegyzések tartalmát kihagyja, csak az `adf:` jelölőket veszi figyelembe. Azt látja, amit az olvasó a megjelenített tervben: a megjegyzésben álló `## ` sor nem részhatár és nem cím, az ott álló K-sor nem K-sor, az ott álló kérdés nem kérdés; a megjegyzés utáni K-sorok a részhez tartoznak. Kódblokkban vagy backtickben álló `<!--` nem megjegyzés.
- Ebből ma még hibás: a megjegyzés utolsó sorában álló K-sor vagy lépés, ha a lezárás után szöveg áll; a megjegyzésben álló cím a számozó részcímlistájánál; a sor közbeni megjegyzés a K-nézet kártyáin és címeiben; a backtickben álló `<!--`.
- Három új teszt már most zöld, mert az 1. lépés kódját védi (plan-approve, renumber, view: a több soros megjegyzés és a kódblokkban álló `<!--`). Elrontási próba a `plan-k.mjs`-en, utána pontosan visszaállítva: a megjegyzésben álló `## ` cím, a védett K-sor számítása és a kódblokkban nyíló megjegyzés mindhármat elbuktatta, a megjegyzésben álló kérdés számítása a két kérdést számolót.
- A K45 olyan időzónában fut, ahol a helyi dátum más, mint az UTC szerinti: a `date` a helyi nap.
- A K52-ben a hook írásvédetté teszi az ideiglenes repó `.git` mappáját, ezért ottmarad az `index.lock`. Rootként futtatva ez nem működne.
- A `tests/terminal.ts` nem változott, és üres váz sem kellett: a parancs az 1. lépés óta „még nincs kész” hibával áll meg.

<!-- adf:question --> 🛑 KÉRDÉS: a terv szerint „az `editableParts` nem változik”, de az új döntéshez a backtickben álló `<!--` kezelésének ott is változnia kell, mert a számozó is ebből dolgozik. Megváltozhat? (A) Igen, csak a backtick miatt; (B) nem, helyette egy új függvény készül, és mindhárom használó arra vált. Javaslat: A. A tesztek mindkettővel jók.

<!-- adf:question --> 🛑 KÉRDÉS: a K45 „Jóváhagyva: <útvonal>” sorában melyik fájl útvonala álljon? (A) a `plan.md`-é; (B) az `approvals.jsonl`-é. A terv nem mondja ki. Javaslat: A, mert a tervet hagyják jóvá; a K45 és a K53 tesztje most ezt várja.
