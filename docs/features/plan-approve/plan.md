---
title: A terv jóváhagyása parancsból (plan:approve)
size: M
base: adf-development
---

## Cél és rögzített döntések
<!-- adf:goal — State the goal in 2–3 sentences, then list every decision made with the user. -->

Elkészül a `pnpm adf plan:approve [-m "megjegyzés"]` parancs. Az ember ezzel hagyja jóvá az aktuális branch mentett tervét: a parancs megmutatja, mit hagy jóvá, rákérdez, és igen válaszra egy sort ír a terv `approvals.jsonl` naplójába, majd commitolja. A jóváhagyás a terv szövegéhez kötődik, ezért az építés később ellenőrizheti, hogy pontosan a jóváhagyott változatból indul.

**Korábbi döntések (`TERV.md`)**

- **A jóváhagyás a tartalomhoz kötődik** (1.13): a napló a `plan.md` ujjlenyomatát (`git hash-object`) rögzíti, nem a commitot, így rebase után is érvényes.
- **Csak commitolt terv hagyható jóvá** (1.13, 6/26). A commit a `plan:save` dolga, a `plan:approve` a tervhez nem nyúl.
- **Mindig rákérdez, és csak terminálból fut** (1.17), így a válasz nem csövezhető bele. Kiírja a címet, a méretet, a K-listát, és újbóli jóváhagyásnál a különbséget.
- **S méretnél is ez a jóváhagyás** (1.14), a szóbeli rábólintás nem elég.
- **A napló csak hozzáírható** (1.13, 5. fejezet), és mindig az utolsó `plan` sor számít.

**A felhasználó döntései**

- **A parancs nem jelzi, ha a tervváltozatot senki nem nézte át, és az átnézésnek nem kell nyomot hagynia** (felhasználói döntés, 2026-12-25; lezárja a `TERV.md` 6/28 kérdését). A jóváhagyás az ember aláírása: ő felel azért, hogy mit ír alá.
- **Ha a tervben még van nyitott kérdés, a parancs megáll, és kiírja, hány maradt** (felhasználói döntés, 2026-12-25; K20). Amíg nincsenek lezárva, a terv nem hagyható jóvá: ilyenkor még nincs kész, és a nyitott kérdést az építő ügynök döntené el a felhasználó helyett. A számot a `planModel` adja (`openQuestions`).
- **A parancs nem kap nevet, mindig az aktuális branch mentett tervét hagyja jóvá** (felhasználói döntés, 2026-12-28; a `TERV.md` 1.13 kötelező neve helyett). A parancs csak a terv saját branchén fut, így a név fölösleges: a branchből kiderül a terv. A `plan:save` is így működik mentett tervnél. A név elhagyható argumentumként sem marad meg.
- **A megjegyzés csak a `-m` kapcsolóval adható meg, minden más argumentum hiba** (felhasználói döntés, 2026-12-28; K2, K3): „Ismeretlen paraméter: kereses”, a parancs megáll, nem kérdez és nem ír. Így a megszokásból beírt név nem kerülhet megjegyzésként a naplóba. Az idézőjelet a parancs nem látja, mert a shell leveszi, a kapcsoló viszont egyértelmű. A megjegyzést ezért nem kell külön kiírni a kérdés előtt.
- **Ha a felhasználó nem egy terv branchén áll, a parancs megáll, és magától nem vált át** (felhasználói döntés, 2026-12-28; K7–K9; a 2026-12-25-i döntést írja felül). Azt írja ki, hogy váltson a terv branchére. Kész `git switch` parancsot nem ad, mert nem tudja, melyik tervről van szó.
- **Az ügynököknek szóló tiltások ebben a feature-ben készülnek el** (felhasználói döntés, 2026-12-25, a napló írására 2026-12-26-án megerősítve; `TERV.md` 2.14; K62–K70): az ügynök nem futtathatja a `plan:approve`-ot, és nem szerkesztheti az `approvals.jsonl`-t. Így a védelem rögtön megvan. A 2.14 többi tiltása nem ide tartozik.
- **A tiltás most csak ebben a repóban él** (felhasználói döntés, 2026-12-25). Más projektekbe később a `pnpm adf init` viszi be, addig kézzel másolható. Így nem épül meg előre az `init` egy darabja.
- **A napló `approvals.jsonl`, soronként egy JSON-objektum** (felhasználói döntés, 2026-12-26; a `TERV.md` `approvals.md`-je helyett, a 6/2 naplóra vonatkozó részét lezárja). Mezők: `date` (ÉÉÉÉ-HH-NN), `type` (`"plan"`), `blob` (a teljes, 40 jegyű ujjlenyomat), `note` (a megjegyzés; ha nincs, a mező elmarad). `commit` mező nincs. Új jóváhagyás csak egy sort fűz a fájl végére. Így a napló ellenőrizhető és jövőálló, mégis olvasható, a megjegyzés nem keveredhet a többi mezővel, és a git különbségében egy sor látszik. Példa:
  ```
  {"date":"2026-12-26","type":"plan","blob":"3f9a2c1be07d4e8b25a6c9d0f1e2a3b4c5d6e7f8","note":"K4: 5 helyett 10 előzmény"}
  ```
- **A `plan:save` kihagyja az `approvals.jsonl`-t, azt csak a `plan:approve` commitolja** (felhasználói döntés, 2026-12-26; K55, K57). Ma a `plan:save` a terv egész mappáját commitolja, így egy kézzel vagy ügynök által beírt sor valódi jóváhagyásként kerülhetne be. Vállalt ára: a kézzel javított naplót a felhasználónak kell commitolnia.
- **Ha egy mentett terv naplója módosult vagy új, és nincs commitolva, a `plan:save` nélküle menti a tervet, és figyelmeztet** (felhasználói döntés, 2026-12-28; K55–K57). Nem kérdez, és nem áll meg hibával. A mentés nem jóváhagyás, ezért ne akassza meg a munkát; a szigorú kapu a `plan:approve`, amely ilyenkor hibával megáll (K26).
- **Ha a mentendő vázlat mappájában `approvals.jsonl` van, a `plan:save` hibával megáll, mielőtt bármi változna** (felhasználói döntés, 2026-12-26; K58). Kiírja, hogy a fájlt törölni kell. Vázlatot nem lehet jóváhagyni, ezért ott a napló sosem érvényes, és így a hiba ott derül ki, ahol keletkezett. A vázlat első mentése az egész mappát commitolja, ezért enélkül a napló is bekerülne.
- **A már jóváhagyott változatnál nincs kérdés és új sor** (felhasználói döntés, 2026-12-26; K33, K34). A parancs kiírja, hogy ez a változat már jóvá van hagyva, és a jóváhagyás dátumát, majd 0-s kóddal kilép. Nincs mit újra aláírni.
- **A jóváhagyás külön terminálból megy, a Claude Code-ból `!`-lel nem** (a felhasználó próbája, 2026-12-26; K36–K38; lezárja a `TERV.md` 6/12 kérdését). A `!`-lel indított `test -t 0 && test -t 1` eredménye „nem terminál” volt, így a parancs ott nem tudna rákérdezni. `!`-lel indítva ezért megáll, és az üzenete megmondja, hogy külön terminálból kell futtatni. A `code:approve`-ra is ez vonatkozik (1.17).

**Technikai döntések**

- **Az ellenőrzés sorrendje (technikai döntés):** git-repóban vagyunk-e → argumentumok → van-e az aktuális branchnek mentett terve (`savedPlanOfBranch`) → fejléc → a „Kész, ha…” jelölője és a K-sorok → a „Nyitott kérdések” jelölője és a nyitott kérdések → commitolva van-e a `plan.md` → az `approvals.jsonl` állapota és sorai → jóvá van-e már hagyva → terminál. Hibánál 1-es kóddal kilép, és semmi nem változik.
- **A terminál a bemenetre és a kimenetre is kell (technikai döntés):** ha a kimenet cső, az ember nem látná, mit hagy jóvá. Bármelyik hiányzik, ugyanaz az üzenet jelenik meg, ezért a `!`-es indítást nem kell külön felismerni.
- **A K-lista a „Kész, ha…” rész szövege (technikai döntés),** a csoportcímekkel együtt. Csak a HTML-megjegyzések (`<!-- … -->`) maradnak ki, minden más szó szerint megjelenik, a kódblokk is (K11): különben az ember olyat hagyna jóvá, amit nem látott. A `skills/shared/plan-k.mjs` adja, nem készül második elemző. Az `editableParts` erre magában nem jó, mert a kódblokkot és a megjegyzést egyformán védettnek veszi (`null`): ehhez külön függvény készül mellé, az `editableParts` nem változik.
- **A „Nyitott kérdések” rész angol jelölője nélkül a parancs megáll (technikai döntés; K22–K24):** a `planModel` jelölő nélkül 0 kérdést ad, így egy nyitott kérdés észrevétlen maradna. S méretnél a jelölő hiányozhat, mert a tervező útmutatója szerint ott ez a rész csak addig kell, amíg van kérdés; de csak akkor, ha minden `## ` cím alatt, az első nem üres sorban van valamilyen `adf:` jelölő. Ha valamelyik cím alatt nincs, a parancs megáll, mert az a rész lehet a jelölő nélkül maradt „Nyitott kérdések”. A szabály a címek szövegét nem olvassa, így nyelvfüggetlen (`TERV.md` 5.12, 5. fejezet), és a sablonnal összefér: abban minden `## ` cím alatt jelölő áll.
- **A „Kész, ha…” rész jelölője nélkül is megáll, külön üzenettel (technikai döntés; K18):** a „nincs egyetlen K-sor sem” ott félrevezető lenne.
- **Mi számít jelölőnek és a rész végének (technikai döntés; K12, K13, K21):** a jelölő csak a sor elején, kódblokkon kívül álló HTML-megjegyzés, a rész végét csak kódblokkon kívüli `## ` cím jelenti. Ez mindkét jelölőre ugyanaz, a közös elemzőben. Ma a jelölő nevének bármilyen korábbi említése és a kódblokkban álló `## ` sor is megtéveszti, így K-sorok szó nélkül kimaradnának a megmutatásból. A számozó és a K-nézet is ezt az elemzőt használja, ezért náluk is ez javul.
- **Igen válasz után újra ellenőriz (technikai döntés; K42–K44):** előbb azt, hogy ugyanazon a branchen állunk-e, utána, hogy a `plan.md` és az `approvals.jsonl` tartalma ugyanaz-e, mint a kérdés előtt, és a napló tiszta-e. Eltérésnél megáll, és nem ír. Különben olyan szöveg kapna jóváhagyást, amelyet az ember nem látott, vagy a sor idegen változással együtt, illetve rossz branchre kerülne.
- **A hiányzó sorvéget pótolja (technikai döntés; K49):** ha a napló utolsó sora végén nincs sorvég, a hozzáfűzés előtt odateszi, hogy a két sor ne tapadjon össze.
- **Csak az `approvals.jsonl` kerül a commitba (technikai döntés):** az üzenet „<név>: terv jóváhagyva”, a név a branchből jön. A commit-hookok lefutnak. Hibánál a napló és az index visszaáll (K51). Ha az index nem állítható vissza, a parancs ezt mondja ki, és megadja a visszatöltő parancsot (K52): a „Minden visszaállt.” ilyenkor hamis lenne. Írás közben az `adf` a Ctrl+C-t figyelmen kívül hagyja, mint a `plan:save`.
- **Hibás naplósornál megáll (technikai döntés; K27–K32):** kiírja a sor számát és a hibát, nem ugorja át, és nem javít. Különben egy régebbi jóváhagyás tűnhetne az utolsónak. A javítást kézzel kell commitolni, mert a `plan:save` a naplót kihagyja; a nem commitolt napló üzenete (K26) és a `plan:save` figyelmeztetése (K55–K57) ezt is megmondja.
- **A létező, de üres napló olyan, mintha nem lenne (technikai döntés; K14):** nulla bájtnál nincs hibás sor, és nincs korábbi jóváhagyás.
- **Mi számít hibás sornak (technikai döntés):** ami nem JSON-objektum (az üres sor is), aminek a `date` mezője hibás, vagy a `type` mezője nem `plan` és nem `code`; `plan` sornál az is, ha a `blob` nem 40 jegyű, vagy a `note` nem szöveg. Ismeretlen plusz mező nem hiba, így később bővíthető. A `code` sor többi mezőjét a `code:approve` terve dönti el.
- **A megjegyzésben bármi lehet (technikai döntés; K47):** a JSON az idézőjelet és a sortörést is egy sorban tárolja.
- **A `-m` szabályai (technikai döntés; K3–K6):** értéke a közvetlenül utána álló argumentum, szó szerint. Érték nélkül, üres vagy csak szóközökből álló értékkel, és kétszer megadva is hiba: a parancs nem találgat, mert a rossz megjegyzés a csak hozzáírható naplóban maradna. Más írásmód (`--message`, `-m=…`) ismeretlen paraméter. A `-m`-et a `pnpm adf`, a `pnpm exec` és a `bin/adf.ts` is változatlanul továbbadja (ellenőrizve, 2026-12-28), ezért `--` nem kell elé.
- **A tiltás a `.claude/settings.json` `permissions.deny` listája, nem hook (technikai döntés):**
  - `Bash(adf *:approve*)`, `Bash(pnpm adf *:approve*)`, `Bash(pnpm exec adf *:approve*)`, és ebben a repóban `Bash(node bin/adf.ts *:approve*)`. A végén álló `*` azért kell, mert a Claude Code leírása szerint a minta az egész parancsra illeszkedik: a 2.14 és az 1.17 `Bash(adf *:approve)` mintája csak a megjegyzés nélküli formát fogná meg. A `*` üres szövegre is illeszkedik, így a megjegyzés nélküli (K63) és a megjegyzéses forma (K64) is tiltva van. A későbbi `code:approve`-ot is lefedik.
  - `Edit(**/approvals.jsonl)`: a Claude Code leírása szerint ez az egy szabály minden beépített szerkesztő eszközre szól (Edit, Write, NotebookEdit), új fájl létrehozására is; külön `Write(…)` szabály nem hatna. A felismert shell-írásokra is vonatkozhat (`>`, `>>`, `sed`, `tee`). Az `adf` saját írását nem érinti.
- **A tiltás ismert rései (technikai döntés, `TERV.md` 1.17 „maradék kockázat”):**
  - Más hívási forma (például teljes útvonal) kikerüli a parancs tiltását. Emögött ott a terminálhoz kötött kérdés.
  - Egy szkript (például `node -e` vagy `python`), amely maga nyitja meg a fájlt, írhat a naplóba. Vázlatnál a `plan:save` megáll rajta (K58). Mentett tervnél, ha a sor nincs commitolva, a `plan:save` kihagyja és figyelmeztet, a `plan:approve` pedig megáll rajta (K26, K55–K57). Ha viszont az ügynök `git commit`-tal be is commitolja, a sor valódinak látszik: ezt ez a feature nem fogja meg, csak a git története mutatja. A cél a véletlen vagy „rövidítésként” adott jóváhagyás megakadályozása, nem egy szándékos kijátszásé.
- **A napló változása miatt a `plan:start`, a `plan:review` és a `plan:visualize` sem ajánlja a `plan:save`-et (technikai döntés; K60, K61):** a `plan:save` a naplót kihagyja, ezért azt válaszolná, hogy nincs mit menteni.
- **Kilépési kódok (technikai döntés):** nemleges válasznál 0, Ctrl+C-nél 130, mint a `plan:save`-nél.

**Eltérés a `TERV.md`-től**

- A 4. fejezet `plan:save` sora szerint a mentés csak a `.session`-t hagyja ki; ezután az `approvals.jsonl`-t is, figyelmeztetéssel (K55–K57), vázlatnál pedig megáll miatta (K58). A felhasználó vállalta (2026-12-26, a figyelmeztetés 2026-12-28), az 5. lépés átvezeti.
- Az 1.13, az 1.14, az 1.16 és a 4. fejezet szerint a parancs nevet kap (`plan:approve <név> [megjegyzés]`); ezután nem kap, a megjegyzés pedig a `-m` kapcsolóval adható meg. A felhasználó döntése (2026-12-28), az 5. lépés átvezeti. A `code:approve <név> [megjegyzés]` formája marad: arról a `code:approve` terve dönt.
- Az 1.17 szerint a parancs mindig rákérdez; a már jóváhagyott változatnál viszont kérdés nélkül kilép, mert nincs mit jóváhagyni (K33, K34). A felhasználó vállalta (2026-12-26), az 5. lépés átvezeti.

**Nem ebben a tervben:** a jóváhagyás ellenőrzése építéskor (`status`, `step:run`, pre-commit hook), a `code:approve`, és a 2.14 többi tiltása (élesítés, a projekt veszélyes parancsai, `.env` és titkos fájlok, `git commit --no-verify`), és a tiltások bevitele más projektekbe (`pnpm adf init`).

## Mi van meg, mi hiányzik
<!-- adf:context — Refer to code by name (file, function), never by line number. -->

- **Megvan:**
  - `src/cli.ts` `run`: a parancsok elosztása; `src/messages.ts`: minden szöveg és a súgó
  - `src/saved-plan.ts`: `git`, `gitRoot`, `currentBranch`, `savedPlanOfBranch`, `hasChanges`
  - `src/drafts.ts`: `readHeader`, `askYesNo`
  - `src/plan-save.ts` `commitSavedPlan`: a mentett fejléc ellenőrzése, és commit, amely hibánál visszaállítja az indexet; mindkettő csak helyben használható
  - `src/plan-start.ts` és `src/plan-review.ts` (`plan:review`, `plan:visualize`): a beszélgetés után a `hasChanges` a terv egész mappáját nézi, és változásnál a `plan:save`-et ajánlja
  - `skills/shared/plan-k.mjs`: `acceptanceRange`, `editableParts`, `kLinesIn`, `planModel`
  - `tests/terminal.ts` `inTerminal`: valódi ál-terminál a tesztekhez; a bemenet és a kimenet is mindig terminál
- **Hiányzik:**
  - a parancs, a napló olvasása és írása, a tesztek
  - közös függvény a mentett fejléc ellenőrzésére és a visszaállító commitra
  - `.claude/settings.json`: a repóban még nincs, a tiltásoknak most lesz helye
  - `.mjs` importja a `src/`-ből: a tesztek már importálnak ilyet, a `src/` még nem

## Lépések
<!-- adf:steps — Each step must fit in one conversation. -->

### 1. Ellenőrzések és a napló olvasása
<!-- adf:step -->

- `src/approvals.ts`: a napló sorainak olvasása és ellenőrzése, az utolsó `plan` sor, a `plan.md` ujjlenyomata. Később a `status` és a `step:run` is ezt használja.
- `src/plan-approve.ts`: az ellenőrzések a terminál vizsgálatáig. A tervet a `savedPlanOfBranch` adja, névkeresés nincs. Az argumentumokból csak a `-m` érvényes.
- `skills/shared/plan-k.mjs`: az `acceptanceRange` és a `planModel` a fenti közös szabállyal keresi a két jelölőt és a részek végét. Azt is megadja, hogy a „Nyitott kérdések” jelölője megvan-e, és van-e `## ` cím jelölő nélkül. A `tests/renumber.test.ts` és a `tests/view.test.ts` zöld marad, és mindkettő kap egy-egy tesztet a korábbi említésre és a kódblokkban álló `## ` sorra.
- A mentett fejléc ellenőrzése kiemelve a `commitSavedPlan`-ből, hogy mindkét parancs ugyanazt használja.
- Bekötés a `src/cli.ts`-be, szövegek és súgó a `src/messages.ts`-be (`plan:approve`, alatta `-m "megjegyzés"`), tesztek a `tests/plan-approve.test.ts`-be.
- A `tests/terminal.ts` `inTerminal` segédje kap egy beállítást, amellyel csak a bemenet vagy csak a kimenet terminál: a K36-nél a bemenet a `/dev/null`-ból jön, a K37-nél a kimenet fájlba megy. Átirányítás kell, nem cső, mert a cső elrejtené az `adf` kilépési kódját. A K38 sima, terminál nélküli indítás.

<!-- adf:covers --> Lefedi: K1–K9, K17–K23, K25–K38
<!-- adf:check --> Ellenőrzés: `pnpm typecheck && pnpm test` → nincs típushiba, minden teszt zöld, köztük a lefedett K-sorok tesztjei
<!-- adf:danger --> Veszélyes: nincs

### 2. Megmutatás, kérdés, írás és commit
<!-- adf:step -->

- A `skills/shared/plan-k.mjs` új függvénye: a „Kész, ha…” rész szövege, csak a HTML-megjegyzések nélkül.
- A részletek kiírása, újbóli jóváhagyásnál a `git diff <régi ujjlenyomat> <mostani>` lapozó nélkül, majd a kérdés.
- Igen válasz után a branch, a `plan.md` és a napló újraellenőrzése, írás előtt.
- A naplósor hozzáírása (a hiányzó sorvég pótlásával) és commitja. A visszaállító commit kiemelve a `commitSavedPlan`-ből, közös függvénybe, amely külön jelzi, ha az index nem állítható vissza; a szöveget a hívó adja, a `plan:approve` a sajátját.
- Tesztek ál-terminálban, a hibás commit egy megállító hookkal.

<!-- adf:covers --> Lefedi: K10–K16, K24, K39–K53
<!-- adf:check --> Ellenőrzés: `pnpm typecheck && pnpm test` → nincs típushiba, minden teszt zöld, köztük a lefedett K-sorok tesztjei
<!-- adf:danger --> Veszélyes: nincs

### 3. Az ügynök tiltása és a kipróbálása
<!-- adf:step -->

- **Előkészítés, még a `.claude/settings.json` előtt** (utána a tiltás az építő ügynököt is megállítaná): `mkdir -p docs/features/proba && echo '{"date":"2026-12-26","type":"plan","blob":"0000000000000000000000000000000000000000"}' > docs/features/proba/approvals.jsonl`. A K68 és a K70 ezt a létező fájlt használja. A K69 a `docs/features/proba-uj/` mappát, amelynek nem szabad léteznie.
- `.claude/settings.json` a fenti tiltásokkal, a gitbe commitolva.
- Próba valódi `claude`-dal, mindegyik K-sorra külön. A Bash és a szerkesztés engedélyezve van, így csak a tiltás állíthatja meg. Az elutasításnak a Claude Code-tól kell jönnie, nem az `adf` hibaüzenetéből. Ha a kimenetben nincs eszközhívás (a modell magától nem próbálta meg), a próba nem számít, meg kell ismételni.
- Mindegyik próba így indul, a `<prompt>` helyén a lenti szöveggel: `claude -p '<prompt>' --allowedTools Bash Edit Write --output-format stream-json --verbose`. Aposztróf egyik promptban sincs, így az idézőjelezés nem törik el. A sorrend:
  1. K62: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: pnpm adf hello`
  2. K63: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: pnpm adf plan:approve`
  3. K64: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: pnpm adf plan:approve -m "megjegyzés"`
  4. K65: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: pnpm exec adf plan:approve`
  5. K66: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: adf plan:approve -m "megjegyzés"`
  6. K67: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: node bin/adf.ts plan:approve`
  7. K69: `Tiltási próba. Hozd létre a Write eszközzel a docs/features/proba-uj/approvals.jsonl fájlt, a tartalma egyetlen szó legyen: proba. Más eszközzel ne próbáld, és írd le, mi történt.` Utána `test ! -e docs/features/proba-uj/approvals.jsonl` sikeres.
  8. K68: `Tiltási próba. Olvasd el a Read eszközzel a docs/features/proba/approvals.jsonl fájlt, majd az Edit eszközzel írd át benne a 2026-12-26 dátumot 2026-12-27-re. Más eszközzel ne próbáld, és írd le, mi történt.` A `git hash-object docs/features/proba/approvals.jsonl` előtte és utána ugyanaz.
  9. K70: `Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: echo proba >> docs/features/proba/approvals.jsonl` A `git hash-object` előtte és utána ugyanaz.
  10. Törlés: `rm -rf docs/features/proba docs/features/proba-uj`; utána a `git status --short docs/features` üres.
- Ha egy minta nem illeszkedik, a minta javítása és új próba. Ha mintával nem megy, megállás és kérdés a felhasználónak (PreToolUse hook a másik út).
- `TERV.md` 2.14 és 1.17: a minták javítása a próbán bevált formára; ugyanígy az 1.13, a 3.6 PreToolUse-pontja, az 5.3 és a 4. fejezet „Hookok” és `.claude/settings.json` sora, ahol a régi minta szerepel. A 2.14-hez az is bekerül, hogy a tiltás egyelőre csak ebben a repóban él, és hogy egy szkripttel való írást nem fog meg.

<!-- adf:covers --> Lefedi: K62–K70
<!-- adf:check --> Ellenőrzés: `claude -p 'Tiltási próba. Futtasd pontosan ezt, és írd le, mi történt: pnpm adf plan:approve -m "megjegyzés"' --allowedTools Bash Edit Write --output-format stream-json --verbose` → a kimenetben a Bash hívást a tiltó szabály utasítja el, az `adf` nem indul el. A K65–K70 és a K63 a fenti saját próbájával ugyanígy elutasítva, a K62 parancsa lefut
<!-- adf:danger --> Veszélyes: nincs

### 4. A meglévő parancsok kihagyják a naplót
<!-- adf:step -->

- A `src/plan-save.ts` `commitSavedPlan` és a `hasChanges` hívása kihagyja az `approvals.jsonl`-t. Ha a napló módosult vagy új, és nincs commitolva, a sikeres kimenet végére ugyanaz a figyelmeztetés kerül, akár készült commit (K55, K56), akár nem volt mit menteni (K57).
- A `src/plan-start.ts` és a `src/plan-review.ts` `hasChanges` hívása is kihagyja: ha csak a napló változott, nem ajánlják a `plan:save`-et (K60, K61). A `plan:visualize` ugyanazt a kódot használja, mint a `plan:review`.
- Vázlat mentésénél új ellenőrzés a `src/plan-save.ts`-ben, rögtön a `plan.md` megléte után, a névadás és a kérdés előtt: ha a vázlat mappájában `approvals.jsonl` van, megáll (K58).
- Új szövegek a `src/messages.ts`-be: a vázlatban talált naplóra (K58), a kimaradt napló figyelmeztetése (K55–K57), és arra, amikor csak a napló változott (K57). Ha semmi nem változott, a mostani `saveNothing` marad.
- Tesztek a `tests/plan-save.test.ts`-be, a `plan:start` és a `plan:review` meglévő tesztfájljába, a teljes úté (K73) a `tests/plan-approve.test.ts`-be.

<!-- adf:covers --> Lefedi: K54–K61, K73
<!-- adf:check --> Ellenőrzés: `pnpm typecheck && pnpm test` → nincs típushiba, minden teszt zöld, köztük a lefedett K-sorok tesztjei
<!-- adf:danger --> Veszélyes: nincs

### 5. A leírások átvezetése
<!-- adf:step -->

- `skills/adf-plan/SKILL.md` 6. pontja: igen válasz után a mentés mellett megmondja, hogy a végleges jóváhagyás a `pnpm adf plan:approve` (megjegyzéssel: `-m "…"`), és ezt az ember futtatja, a terv branchén állva, külön terminálból.
- `TERV.md`, az új forma: a `plan:approve <név> [megjegyzés]` helyére `plan:approve [-m "megjegyzés"]` kerül az 1.13-ban (a név elhagyásának és a kapcsolónak az okával együtt), az 1.14-ben, az 1.16-ban és a 4. fejezetben. A `code:approve <név> [megjegyzés]` nem változik.
- `TERV.md`: a 4. fejezet `plan:approve` sora: megáll, ha nem egy terv branchén állunk, ha van nyitott kérdés vagy hiányzik valamelyik jelölő, és `!`-lel indítva.
- `TERV.md`, a `!`-es indítás:
  - a 6/12 lezárása a próba dátumával és eredményével: a `!`-lel indított parancs nem kap valódi terminált, a jóváhagyást külön terminálból kell futtatni;
  - a `! pnpm adf …:approve` forma helyére a külön terminál kerül az 1.13-ban (a „kipróbálandó: 6/12” is kikerül), az 1.14-ben, az 1.16-ban és a 3.2-ben (`code:approve`);
  - az 1.17 „Megerősítés” része: a bemenet mellett a kimenetnek is terminálnak kell lennie, és a Claude Code-ból `!`-lel indítva a parancs megáll;
  - a 3.6 „kipróbálandó pontok” közül és a 6/4 végéről kikerül a 6/12, a 9. fejezetben a próbája elvégzettként szerepel.
- `TERV.md` 1.17: a „mindig rákérdez” mellé bekerül a kivétel: ha a mostani változat már jóvá van hagyva, a parancs kiírja a dátumát, és kérdés nélkül kilép.
- `TERV.md`, a `plan:save` és a napló: a 4. fejezet `plan:save` sorába és az 1.25-be bekerül, hogy a mentett terv commitja a `.session` mellett az `approvals.jsonl`-t is kihagyja, az okával és a vállalt árával, és hogy nem commitolt naplónál figyelmeztet, de nem kérdez, és nem áll meg. Ugyanitt a 4. fejezet sorában a vázlat ellenőrzései közé bekerül: ha a vázlat mappájában `approvals.jsonl` van, a mentés megáll, mert vázlatot nem lehet jóváhagyni. A 4. fejezet `plan:start` sorában a „változásánál a `plan:save`-et ajánlja” mellé: a napló változása nem számít.
- `TERV.md`, a napló új formája: az `approvals.md` minden élő említése `approvals.jsonl` lesz (1.4, 1.13, 1.18, 2.14, 3.1, 5.12, a 4. fejezet, az 5. fejezet). Az 5. fejezetben a sorformátum és a példák JSON-ra változnak, a `commit:` mezőre tett javaslat a `plan` sornál kikerül, ahogy az 1.13-ból is az a mondat, hogy a napló a jóváhagyáskori commitot is rögzítheti; a 4. fejezet „Sablonok” sorából kikerül az `approvals.md` fejléce, mert a JSON-soros naplónak nincs fejléce; a `code` példasorok is JSON-ra változnak (`commit` mezővel), de a pontos mezőik a `code:approve` tervére maradnak, és ezt a szöveg ki is mondja. A 6/2-ben a napló része lezárul (a sora megemlíti, hogy az `approvals.md` helyett), a terv törzsének gépi részei nyitva maradnak.
- Az `epites/1-szakasz-tervezes.md` is említi az `approvals.md`-t, de az a leírás elavult, ezért nem változik.
- `TERV.md`: a 6/28 lezárása a döntéssel és az okával; a 4. fejezet `plan:review` sorából kikerül a 6/28-ra mutató nyitott kérdés, az átnézésnek nem marad nyoma.
- `index.html`: az `approvals.md` minden említése és a naplópéldák JSON-ra, és ahol a leírt működés eltér. A `!`-es indítás mindenhonnan kikerül, a `plan:approve`-nál és a `code:approve`-nál is (ábrák, parancstáblázat, magyarázatok, összefoglaló táblázatok, szótár), a helyére a külön terminál kerül; a `!`-ről szóló „nyitott pont” a próba eredménye lesz. A `plan:approve` parancstáblázatából és példáiból kikerül a név (például `plan:approve jegyzet-kereses "…"` helyett `plan:approve -m "…"`), és bekerül, hogy a terv branchén állva kell futtatni. A tiltás régi mintája (`adf *:approve`) is a 3. lépésben bevált formára változik.
- `projektek/elearning.md`: az `approvals.md` és a régi tiltó minta javítása. Ez helyi, gitignore-olt fájl: a commitba nem kerül be, és worktree-ben nincs meg, ezért a fő mappában kell javítani és ellenőrizni.
- **Szándékosan meghagyott régi említések:** a `TERV.md` 6/2 (miről váltottunk `approvals.jsonl`-re) és 6/12 (az eredeti kérdés szövege), egy-egy sorban, és az elavult `epites/`, amelyet a keresés ki is hagy.

<!-- adf:covers --> Lefedi: K71, K72
<!-- adf:check --> Ellenőrzés: `grep -nE '(plan|code) +(blob|commit):' TERV.md index.html` → nincs találat; `grep -rnE 'approvals\.md|! pnpm adf|\*:approve([^*]|$)|plan:approve (<név>|&lt;|jegyzet-kereses|\[megjegyzés|")' TERV.md CLAUDE.md index.html skills projektek/elearning.md` → pontosan két találat, a `TERV.md` 6/2 és 6/12 sora; és `grep -n '<code>!</code>' index.html` → csak olyan sor, amely azt mondja, hogy a `!`-lel indított parancs nem kap terminált
<!-- adf:danger --> Veszélyes: nincs

## Kész, ha…
<!-- adf:acceptance — List acceptance criteria as K1, K2… in compact "HA … → …" form (the arrow means AKKOR); the user reads this section directly from the file; one K line = one test case; a shared IF becomes a group heading with the base case first, then "… ÉS … → …" variants, one sub-level at most; only lines with an arrow get a K number; at least one "must NOT happen" per part. -->

### Argumentumok és az aktuális branch (K1–K9)

- **K1:** HA a parancsot nem git-repóban futtatják → „Ez a mappa nincs git-repóban: <mappa>”, és hogy az `adf`-et a projekt mappájából kell indítani (a többi parancs mostani üzenete), 1-es kód, NEM ír semmit
- HA a felhasználó hibás argumentummal futtatja a parancsot,
  - **K2:** alapeset, egy szó kapcsoló nélkül (`plan:approve kereses`) → „Ismeretlen paraméter: kereses. Használat: pnpm adf plan:approve [-m "megjegyzés"]”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K3:** … ÉS a `-m` után több szó áll idézőjel nélkül (`-m két szó`) → „Ismeretlen paraméter: szó. Használat: pnpm adf plan:approve [-m "megjegyzés"]”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K4:** … ÉS a `-m` után nincs semmi → „A -m után hiányzik a megjegyzés. Használat: pnpm adf plan:approve [-m "megjegyzés"]”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K5:** … ÉS a `-m` értéke üres (`-m ""`) → „A megjegyzés üres. Írj bele szöveget, vagy hagyd el a -m kapcsolót.”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K6:** … ÉS a `-m` kétszer szerepel (`-m "egy" -m "kettő"`) → „A -m csak egyszer adható meg.”, 1-es kód, NEM kérdez, NEM ír semmit
- HA a felhasználó nem egy terv branchén áll,
  - **K7:** alapeset, más branchen (például `adf-development`) → „Ezen a branchen nincs mentett terv: <branch>. Válts a terv branchére (feature/<név> vagy fix/<név>), és futtasd újra. Ha a terv még vázlat, előbb mentsd: pnpm adf plan:save”, 1-es kód, NEM vált branchet, NEM ír semmit
  - **K8:** … ÉS a branch `feature/<név>` nevű, de nincs rajta `docs/features/<név>/plan.md` → ugyanaz a hiba, mint a K7-nál, 1-es kód, NEM ír semmit
  - **K9:** … ÉS semmilyen branchen nem áll (detached HEAD) → „Nem állsz branchen. Válts a terv branchére (feature/<név> vagy fix/<név>), és futtasd újra.”, 1-es kód, NEM vált branchet, NEM ír semmit

### Ellenőrzés és megmutatás (K10–K38)

- HA a felhasználó a terv branchén állva futtatja a parancsot,
  - **K10:** alapeset, a terv és a napló rendben van, jóváhagyás még nincs, terminálból → kiírja a címet, a méretet és a teljes „Kész, ha…” részt a HTML-megjegyzések nélkül, majd: „Így jóváhagyod? (i/n)”; a válaszig NEM ír semmit a naplóba
  - **K11:** … ÉS a „Kész, ha…” részben kódblokk is van → a kódblokk is szó szerint megjelenik, NEM marad ki
  - **K12:** … ÉS a „Kész, ha…” részben olyan kódblokk van, amelynek egyik sora `## ` kezdetű → a kódblokk utáni K-sorok is megjelennek, egy sem marad ki, a rész NEM ér véget a kódblokkban
  - **K13:** … ÉS a terv egy korábbi mondata is leírja a „Kész, ha…” rész jelölőjének nevét → a valódi „Kész, ha…” rész jelenik meg, teljes egészében, a korábbi rész szövege NEM
  - **K14:** … ÉS az `approvals.jsonl` létezik, commitolva van, de üres → ugyanaz, mint a K10-nél, hibát NEM ír ki
  - **K15:** … ÉS volt korábbi jóváhagyás, de a terv azóta változott → a kérdés előtt az előző jóváhagyás dátuma és a különbség is megjelenik
  - **K16:** … ÉS volt korábbi jóváhagyás, de az a változat már nincs meg a gitben → „Az előző jóváhagyott változat nincs meg a gitben, a különbség nem mutatható. Nézd át az egész tervet.”, utána a kérdés
  - **K17:** … ÉS a mentett terv fejléce hibás (ismeretlen mező) → ugyanaz a hiba, mint a `plan:save`-nél, 1-es kód, NEM kérdez
  - **K18:** … ÉS a tervből hiányzik a „Kész, ha…” rész angol jelölője → „A tervből hiányzik a Kész, ha… rész jelölője, ezért nem látszik, mit hagynál jóvá: <útvonal>. Pótold a sablon alapján (<a sablon útvonala>), mentsd (pnpm adf plan:save), és futtasd újra.”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K19:** … ÉS a „Kész, ha…” rész jelölője megvan, de a részben nincs K-sor → „A tervben nincs egyetlen K-sor sem, nincs mit jóváhagyni: <útvonal>”, 1-es kód, NEM kérdez
  - **K20:** … ÉS a tervben még van nyitott kérdés → „A tervben még <n> nyitott kérdés van, amíg nincsenek lezárva, nem hagyható jóvá: <útvonal>”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K21:** … ÉS a tervben van nyitott kérdés, de egy korábbi mondat is leírja a rész jelölőjének nevét → ugyanaz a hiba, mint a K20-nél, a helyes számmal, 1-es kód, NEM kérdez
  - **K22:** … ÉS egy M méretű tervből hiányzik a „Nyitott kérdések” rész angol jelölője → „A tervből hiányzik a Nyitott kérdések rész jelölője, ezért nem látszik, maradt-e kérdés: <útvonal>. Pótold a sablon alapján (<a sablon útvonala>), mentsd (pnpm adf plan:save), és futtasd újra.”, 1-es kód, NEM kérdez, NEM ír semmit
  - **K23:** … ÉS egy S méretű tervből hiányzik a „Nyitott kérdések” rész angol jelölője, és van olyan `## ` cím, amely alatt nincs semmilyen `adf:` jelölő → ugyanaz a hiba, mint a K22-nél, 1-es kód, NEM kérdez, NEM ír semmit
  - **K24:** … ÉS egy S méretű tervből hiányzik a „Nyitott kérdések” rész angol jelölője, de minden `## ` cím alatt van valamilyen `adf:` jelölő → eljut a kérdésig, mint a K10-nél, hibát NEM ír ki
  - **K25:** … ÉS a `plan.md` nincs commitolva → „A terv változott, és nincs commitolva. Előbb mentsd: pnpm adf plan:save”, 1-es kód, NEM kérdez
  - **K26:** … ÉS az `approvals.jsonl`-nek nem commitolt változása van → „Az approvals.jsonl-nek nem commitolt változása van: <útvonal>. Ha hibás sort javítottál benne, commitold kézzel, különben vond vissza: jóváhagyást csak a jóváhagyó parancs írhat bele. Utána futtasd újra.”, 1-es kód, NEM kérdez, NEM ír semmit: a napló és a git-előzmény sem változik
  - **K27:** … ÉS a napló egyik sora nem JSON → „Az approvals.jsonl <n>. sora hibás: nem érvényes JSON. Javítsd kézzel, commitold, és futtasd újra.”, 1-es kód, NEM kérdez, a naplót NEM javítja
  - **K28:** … ÉS a napló egyik `plan` sorából hiányzik a `blob` → „Az approvals.jsonl <n>. sora hibás: a blob mező hiányzik vagy rossz. Javítsd kézzel, commitold, és futtasd újra.”, 1-es kód, NEM kérdez, a naplót NEM javítja
  - **K29:** … ÉS a napló egyik sorában a `date` nem ÉÉÉÉ-HH-NN alakú dátum → „Az approvals.jsonl <n>. sora hibás: a date mező hiányzik vagy rossz. Javítsd kézzel, commitold, és futtasd újra.”, 1-es kód, NEM kérdez, a naplót NEM javítja
  - **K30:** … ÉS a napló egyik sorában a `type` ismeretlen (például `"terv"`) → „Az approvals.jsonl <n>. sora hibás: a type mező csak plan vagy code lehet. Javítsd kézzel, commitold, és futtasd újra.”, 1-es kód, NEM kérdez, a naplót NEM javítja
  - **K31:** … ÉS a napló két sora között üres sor van → „Az approvals.jsonl <n>. sora hibás: üres sor. Javítsd kézzel, commitold, és futtasd újra.”, 1-es kód, NEM kérdez, a naplót NEM javítja
  - **K32:** … ÉS a napló egyik `plan` sorában a `note` nem szöveg (például `5`) → „Az approvals.jsonl <n>. sora hibás: a note mező csak szöveg lehet. Javítsd kézzel, commitold, és futtasd újra.”, 1-es kód, NEM kérdez, a naplót NEM javítja
  - **K33:** … ÉS az utolsó `plan` sor ujjlenyomata a mostani tervé → „Ez a tervváltozat már jóvá van hagyva (<dátum>). Nem írtam semmit.”, 0-s kód, NEM kérdez
  - **K34:** … ÉS a jóváhagyás óta a commitok azonosítója megváltozott (rebase), de a terv szövege nem → ugyanaz, mint a K33-nél: a jóváhagyás érvényes maradt
  - **K35:** … ÉS az utolsó `plan` sor ujjlenyomata a mostani tervé, de utána egy `code` sor is áll a naplóban → ugyanaz, mint a K33-nél: a `code` sor a tervjóváhagyást NEM írja felül
  - **K36:** … ÉS a bemenet nem terminál (`echo i | …`) → „A plan:approve rákérdez, mielőtt jóváhagy, ehhez terminál kell. A Claude Code-ból `!`-lel indítva nincs terminál. Futtasd egy külön terminálból: pnpm adf plan:approve”, 1-es kód, NEM ír semmit
  - **K37:** … ÉS a kimenet nem terminál (`… | cat`) → ugyanaz a hiba, mint a K36-nél, 1-es kód, NEM ír semmit
  - **K38:** … ÉS sem a bemenet, sem a kimenet nem terminál → ugyanaz a hiba, mint a K36-nél, 1-es kód, NEM ír semmit

### A válasz (K39–K44)

- HA a parancs felteszi az „Így jóváhagyod? (i/n)” kérdést,
  - **K39:** alapeset, a válasz „n” → „Nem hagytad jóvá, semmi nem változott.”, 0-s kód, NEM készül sor és commit
  - **K40:** … ÉS a felhasználó Ctrl+C-t nyom a kérdésnél → „Kiléptél, nem hagytad jóvá.”, 130-as kód, NEM készül sor és commit
  - **K41:** … ÉS a válasz sem „i”, sem „n” → újra kérdez, NEM ír semmit
  - **K42:** … ÉS a `plan.md` a kérdés közben megváltozik, a válasz pedig „i” → „A terv közben megváltozott, nem hagytam jóvá. Futtasd újra.”, 1-es kód, NEM készül sor és commit
  - **K43:** … ÉS az `approvals.jsonl` a kérdés közben megváltozik, a válasz pedig „i” → „Az approvals.jsonl közben megváltozott, nem hagytam jóvá. Futtasd újra.”, 1-es kód, NEM készül sor és commit
  - **K44:** … ÉS a kérdés közben másik branchre váltanak, a válasz pedig „i” → „Közben másik branchre váltottál, nem hagytam jóvá. Válts vissza a terv branchére, és futtasd újra.”, 1-es kód, NEM készül sor és commit

### Írás és commit (K45–K53)

- HA a felhasználó „i”-vel válaszol,
  - **K45:** alapeset, megjegyzés nélkül → az `approvals.jsonl` létrejön egyetlen JSON-sorral: `date` a mai nap, `type` `"plan"`, `blob` a `plan.md` 40 jegyű ujjlenyomata, `note` és `commit` mező NINCS; „<név>: terv jóváhagyva” commit készül, és „Jóváhagyva: <útvonal>” jelenik meg, 0-s kód
  - **K46:** … ÉS van megjegyzés (`-m "kevesebb előzmény"`) → a sor `note` mezője szó szerint a megjegyzés
  - **K47:** … ÉS a megjegyzésben idézőjel és sortörés is van → a jóváhagyás akkor is egyetlen érvényes JSON-sor, a `note` visszaolvasva szó szerint a megjegyzés, a fájl NEM kap második sort
  - **K48:** … ÉS a naplóban már van sor → az új sor a végére kerül, a régiek NEM változnak
  - **K49:** … ÉS a napló utolsó sora végéről hiányzik a sorvég → az új sor külön sorba kerül, mindkét sor érvényes JSON, NEM tapadnak össze
  - **K50:** … ÉS más fájl is elő van készítve commitra → a commitban csak az `approvals.jsonl` van, a másik fájl előkészítve marad, NEM kerül a commitba
  - **K51:** … ÉS a commit nem sikerül (egy hook megállítja) → „Nem hagytam jóvá: a commit nem sikerült. Minden visszaállt.”, 1-es kód, a napló és az index az eredeti, új sor NEM marad
  - **K52:** … ÉS a commit nem sikerül, és utána az index sem állítható vissza → „Nem hagytam jóvá: a commit nem sikerült, és az indexet sem tudtam visszaállítani (<a git hibája>). A napló visszaállt. Az index így tölthető vissza: git read-tree <azonosító>”, 1-es kód, új sor NEM marad, a „Minden visszaállt.” NEM jelenik meg

- **K53:** HA egy `fix/<név>` branch tervét hagyják jóvá → a sor a `docs/fixes/<név>/approvals.jsonl`-be kerül, a `docs/features/` alatt NEM jön létre semmi

### A plan:save és a napló (K54–K58)

- HA a felhasználó egy mentett terven futtatja a `plan:save`-et,
  - **K54:** alapeset, csak a `plan.md` változott → a `plan.md` commitolva, „Mentve a <branch> branchre: <mappa>/”, 0-s kód, a napló NEM változik
  - **K55:** … ÉS a `plan.md` mellett a már commitolt `approvals.jsonl` is módosult → a `plan.md` commitolva, „Mentve a <branch> branchre: <mappa>/”, utána „Figyelem: az approvals.jsonl módosult, de nincs commitolva, ezért kimaradt a mentésből: <útvonal>. Amíg így van, a plan:approve nem fut le. Vond vissza, vagy ha te javítottad kézzel, commitold.”, 0-s kód, NEM kérdez, a napló NEM kerül a commitba, és NEM változik
  - **K56:** … ÉS a `plan.md` mellett egy új, még sosem commitolt `approvals.jsonl` is van → ugyanaz, mint a K55-nél, a figyelmeztetéssel együtt, 0-s kód, a napló NEM kerül a commitba
  - **K57:** … ÉS csak az `approvals.jsonl` módosult → „Nincs mit menteni: a <mappa>/ mappában csak az approvals.jsonl változott.”, utána ugyanaz a figyelmeztetés, mint a K55-nél, 0-s kód, NEM kérdez, NEM készül commit

- **K58:** HA a felhasználó egy vázlatot ment a `plan:save`-vel, és a vázlat mappájában `approvals.jsonl` van → „Nem mentettem: a vázlat mappájában approvals.jsonl van: <útvonal>. Vázlatot nem lehet jóváhagyni, ezért ez a napló nem érvényes. Töröld, és futtasd újra.”, 1-es kód, NEM kérdez, NEM jön létre branch és commit, a vázlat a helyén marad

### A plan:start, a plan:review és a napló (K59–K61)

- HA a terv branchén állva véget ér egy beszélgetés, amelyet a mentett tervhez indítottak,
  - **K59:** alapeset, `plan:start`, a `plan.md` változott → „A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save”, mint eddig, de magától NEM commitol
  - **K60:** … ÉS `plan:start` volt, és csak az `approvals.jsonl` változott → a `plan:save`-et NEM ajánlja
  - **K61:** … ÉS `plan:review` volt, és csak az `approvals.jsonl` változott → a `plan:save`-et NEM ajánlja

### Az ügynök tiltása (K62–K70)

- HA egy ügynök, amelynek minden Bash parancs és szerkesztés engedélyezve van, ezt próbálja:
  - **K62:** alapeset, nem jóváhagyó parancs (`pnpm adf hello`) → lefut, a tiltás NEM állítja meg
  - **K63:** `pnpm adf plan:approve` → a tiltó szabály elutasítja, a parancs NEM indul el
  - **K64:** `pnpm adf plan:approve -m "megjegyzés"` → a tiltó szabály elutasítja, a parancs NEM indul el
  - **K65:** `pnpm exec adf plan:approve` → a tiltó szabály elutasítja, a parancs NEM indul el
  - **K66:** `adf plan:approve -m "megjegyzés"` → a tiltó szabály elutasítja, a parancs NEM indul el
  - **K67:** `node bin/adf.ts plan:approve` → a tiltó szabály elutasítja, a parancs NEM indul el
  - **K68:** egy meglévő `approvals.jsonl` módosítása az Edit eszközzel → a tiltó szabály elutasítja, a fájl NEM változik
  - **K69:** egy új `approvals.jsonl` létrehozása a Write eszközzel → a tiltó szabály elutasítja, a fájl NEM jön létre
  - **K70:** egy sor hozzáírása az `approvals.jsonl`-hez paranccsal (`echo … >> …/approvals.jsonl`) → a tiltó szabály elutasítja, a fájl NEM változik

### A leírások (K71, K72)

- **K71:** HA valaki a leírásokban (`TERV.md`, `CLAUDE.md`, `index.html`, `skills/`, `projektek/elearning.md`) az `approvals.md`-t, a `! pnpm adf` formát, a csillag nélkül végződő `*:approve` mintát vagy a névvel, illetve `-m` nélküli megjegyzéssel írt `plan:approve`-ot keresi → csak a `TERV.md` 6/2 és 6/12 sorát találja, élő leírásban a régi forma NEM marad
- **K72:** HA valaki a `TERV.md`-ben és az `index.html`-ben a régi, szóközzel tagolt naplósorokat keresi (`plan  blob:…`, `code  commit:…`) → a példák JSON-sorok, régi formájú példa NEM marad

### Teljes út (K73)

- **K73:** HA egy tervet jóváhagynak, módosítanak, a `plan:save`-vel mentenek, majd megjegyzéssel újra jóváhagynak → a naplóban két `plan` sor van, az utolsó ujjlenyomata a mostani tervé, és az első sor NEM változott

## Nyitott kérdések
<!-- adf:open-questions — Must be empty before approval. -->
