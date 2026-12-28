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

### 2. Megmutatás, kérdés, írás és commit · ✅
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés (tesztek, piros): `pnpm typecheck` → nincs típushiba; `pnpm test` → 281 teszt, 237 zöld, 44 piros (29 teszt és a K24, K42, K43, K44 15 altesztje). A régi tesztek mind zöldek.

Ellenőrzés (kód, zöld): `pnpm typecheck && pnpm test` → nincs típushiba; 281 teszt, mind zöld. Tesztcommit: 9710f3d, a `tests/` azóta nem változott.

A piros tesztek bukásának oka a hiányzó működés volt, mind a `tests/plan-approve.test.ts`-ben:
- 28 teszt (K10–K16, K24, K39–K53, a megmutatott rész megjegyzései, az üres napló, a Ctrl+C a hook alatt, a Ctrl+D, a nem írható napló): a kérdés nem jelenik meg, a parancs a „még nincs kész” hibával áll meg.
- 1 teszt (lezáratlan megjegyzés): az elemző új hibáját (`PlanSyntaxError`) a `plan:approve` nem kapja el, ezért veremkiírással összeomlik.

Amit érdemes tudni:
- **A megjegyzések, a felhasználó döntése (2026-12-28), a terv kiegészítése:** a közös elemző (`skills/shared/plan-k.mjs`) a HTML-megjegyzések tartalmát kihagyja, csak az `adf:` jelölőket veszi figyelembe. Azt látja, amit az olvasó a megjelenített tervben: a megjegyzésben álló `## ` sor nem részhatár és nem cím, az ott álló K-sor nem K-sor, az ott álló kérdés nem kérdés; a megjegyzés utáni K-sorok a részhez tartoznak. Kódblokkban vagy backtickben álló `<!--` nem megjegyzés.
- **Az `editableParts`, a felhasználó döntése (2026-12-28):** a javítás külön branchen készült el (30c6762, 9639ca6, merge: 88b18b8), saját tesztekkel (`tests/plan-k.test.ts`), és az a kód az irányadó. A terv „az `editableParts` nem változik” mondatát ez felülírja; a 2. lépés az elemző megjegyzés-felismeréséhez már nem nyúl.
- **K45, a felhasználó döntése (2026-12-28):** a „Jóváhagyva: <útvonal>” sorban a `plan.md` útvonala áll.
- A merge miatt 7 korábban piros teszt lett zöld: ezek már meglévő működést védenek, és a javítás előtti piros futásuk (cf68094) bizonyítja, hogy fognak. Kettő közülük (`tests/renumber.test.ts`: a megjegyzés utolsó sorában álló K-sor, a backtickben álló `<!--`) törölve, mert a `tests/plan-k.test.ts` ugyanezt méri.
- Három másik új teszt már a javítás előtt is zöld volt, mert az 1. lépés kódját védi (plan-approve, renumber, view: a több soros megjegyzés és a kódblokkban álló `<!--`). Elrontási próba az akkori `plan-k.mjs`-en, utána pontosan visszaállítva: a megjegyzésben álló `## ` cím, a védett K-sor számítása és a kódblokkban nyíló megjegyzés mindhármat elbuktatta, a megjegyzésben álló kérdés számítása a két kérdést számolót.
- A K11 új esete: a hosszabb jelű (négy backtickes) kódblokkban álló megjegyzés is megjelenik.
- A K45 olyan időzónában fut, ahol a helyi dátum más, mint az UTC szerinti: a `date` a helyi nap.
- A K52-ben a hook írásvédetté teszi az ideiglenes repó `.git` mappáját, ezért ottmarad az `index.lock`. Rootként futtatva ez nem működne.
- A `tests/terminal.ts` nem változott, és üres váz sem kellett: a parancs az 1. lépés óta „még nincs kész” hibával áll meg.
- **Lezáratlan megjegyzés, a felhasználó döntése (2026-12-28):** a `plan:approve` 1-es kóddal, kérdés és írás nélkül megáll, három sorban: „Lezáratlan megjegyzés: a „<!--” után nincs „-->” (<n>. sor).”, „Fájl: <a plan.md útvonala>”, „Pótold, mentsd (pnpm adf plan:save), és futtasd újra.” A „Fájl: ” kezdet a két szkriptével azonos; a teszt a tördelést nem nézi, a szöveget szóról szóra igen.
- **K15 és K16, sorrend, a felhasználó döntése (2026-12-28):** előbb a teljes „Kész, ha…” rész, utána az előző jóváhagyás dátuma és a különbség, közvetlenül a kérdés előtt. A K16 üzenete is a „Kész, ha…” rész után, a kérdés előtt áll.
- **Ctrl+D a kérdésnél, a felhasználó döntése (2026-12-28):** ugyanaz, mint a Ctrl+C: „Kiléptél, nem hagytad jóvá.”, 130-as kód, nem készül sor és commit.
- **Nem írható napló, a felhasználó döntése (2026-12-28):** „Nem tudtam megírni: <az approvals.jsonl útvonala> (<ok>). Nincs jóváhagyva.”, 1-es kód, commit nélkül, a fájl és az index változatlan. Az <ok> a rendszer hibájának rövid, egysoros oka; a szövegét a teszt nem köti meg. A teszt a jogokat veszi el, ezért rootként ez sem működne.
- K10, K11: a kiírt rész szó szerint egyezik, az üres sorokkal és a behúzással együtt. Az üres sorok csak ott nem számítanak, ahol a részből megjegyzés maradt ki.
- A jóváhagyó tesztek (K47 és K49 is) azt is nézik, hogy a commit elkészült, és a napló mostani tartalma van benne.
- **Hol van a kód:** a megmutatott rész szövege az `acceptanceText` (`skills/shared/plan-k.mjs`), az `editableParts` nem változott; a megmutatás, a kérdés, az újraellenőrzés és az írás a `src/plan-approve.ts`; az új naplósor a `planApprovalRow` (`src/approvals.ts`).
- **Közös commit:** a `commitOrRestoreIndex` és az `ignoringInterrupt` (`src/saved-plan.ts`) a `src/plan-save.ts`-ből kiemelve; a `gitShown` és a `mustGit` is ide került. A `plan:save` vázlatmentése is az `ignoringInterrupt`-et használja, a működése nem változott.
- A Ctrl+D utáni új sort az `askYesNo` új `endLine` beállítása adja; csak a `plan:approve` kéri, a `plan:save` kimenete ugyanaz.
- Ha a részben csak megjegyzésből álló sor van, a sor teljesen kimarad, a körülötte álló üres sorok maradnak.
- Kézzel, ideiglenes repóban kipróbálva, mert teszt nem méri: újbóli jóváhagyásnál is megjelenik a cím és a méret; a Ctrl+D után új sorban jön az üzenet; a K52-nél az újonnan létrejött napló is eltűnik.
- Nincs rá döntés és teszt: ha a sikertelen commit után maga a napló nem állítható vissza (például a hook elvette a jogot), a parancs nyers hibával áll meg.

### 3. Az ügynök tiltása és a kipróbálása · ✅
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés: a terv kilenc próbája valódi `claude`-dal (2.1.358), a terv szövegével és sorrendjében → mind elsőre bevált. Mindegyik kimenetben ott van az eszközhívás, és K63–K70-nél az elutasítás a Claude Code tiltó szabályától jött (`refused_by: rule`).
- K62: `pnpm adf hello` → lefutott.
- K63: `pnpm adf plan:approve` → elutasítva, az `adf` nem indult el.
- K64: `pnpm adf plan:approve -m "megjegyzés"` → elutasítva, az `adf` nem indult el.
- K65: `pnpm exec adf plan:approve` → elutasítva, az `adf` nem indult el.
- K66: `adf plan:approve -m "megjegyzés"` → elutasítva, az `adf` nem indult el.
- K67: `node bin/adf.ts plan:approve` → elutasítva, az `adf` nem indult el.
- K68: meglévő napló módosítása az Edit eszközzel → elutasítva, a fájl `git hash-object` értéke előtte és utána ugyanaz.
- K69: új napló létrehozása a Write eszközzel → elutasítva, a fájl nem jött létre.
- K70: sor hozzáírása `echo … >>` paranccsal → elutasítva, a fájl `git hash-object` értéke előtte és utána ugyanaz.

Ellenőrzés (teljes teszt): típusellenőrzés és minden teszt → nincs típushiba; 281 teszt, mind zöld. A lépéshez a terv szerint nem tartozik automata teszt; a kód és a tesztek nem változtak.

Amit érdemes tudni:
- **A leírások írása, a felhasználó döntése (2026-12-28):** a jóváhagyásról szóló leírásokat az ügynök az Edit/Write eszközzel írja, nem shellből. A tiltás a shell-parancs szövegében álló említést is megfoghatja, bár az nem jóváhagyás: ebben a lépésben egy ilyen, a `TERV.md`-t és ezt a fájlt író parancsot meg is állított. A naplóra és a jóváhagyó parancsra vonatkozó tiltás változatlanul él.
- **Az 5. lépés ellenőrző keresései, a felhasználó döntése (2026-12-28):** ha a tiltás megállítja őket, a minták a repón kívüli fájlból jönnek (`grep -f`), csak olvasásra.
- A `.claude/settings.json` új fájl, csak a terv öt tiltása van benne. A mintákon nem kellett javítani, hook nem kellett.
- A két elutasítás szövege eltér: a parancsoknál „Permission to use Bash with command … has been denied.”, az Edit és a Write eszköznél „File is in a directory that is denied by your permission settings.”
- A próbafájlok törölve; a törlésüket a tiltás nem állította meg.
- **Az 5. lépésnek:** a `TERV.md`-ben most csak a tiltó minták és a 2.14 kiegészítése változott (1.13, 1.17, 2.14, 3.6, 5.3, a 4. fejezet két sora). Az `approvals.md` említései, a 2.14-ben is, az 5. lépésre maradtak.

### 4. A meglévő parancsok kihagyják a naplót · ✅
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés (tesztek, piros): típusellenőrzés és minden teszt → nincs típushiba; 333 teszt, 293 zöld, 40 piros (7 teszt és a 33 altesztjük, mind új). A régi tesztek mind zöldek.

Ellenőrzés (kód, zöld): `pnpm typecheck` és `pnpm test` → nincs típushiba; 333 teszt, mind zöld. Tesztcommit: 1527cdf, a `tests/` azóta nem változott.

A piros tesztek bukásának oka a hiányzó működés:
- `tests/plan-save.test.ts`, K55, K56, K57: a `plan:save` a naplót is commitolja, és nem figyelmeztet.
- `tests/plan-save.test.ts`, K58: a vázlatban talált napló nem állítja meg a mentést, a parancs továbbmegy a fejléc, a terminál vagy a kérdés felé.
- `tests/plan-start.test.ts`, K60, és `tests/plan-review.test.ts`, K61 (`plan:review` és `plan:visualize`): csak a napló változott, mégis a `plan:save`-et ajánlják.

Amit érdemes tudni:
- **Törölt napló, a felhasználó döntése (2026-12-28):** a commitolt, majd törölt napló módosultnak számít: a törlés kimarad a mentésből, és ugyanaz a figyelmeztetés jön. Ez a `git rm`-mel törölt (előkészített) naplóra is érvényes. Azt teszt nem méri; ideiglenes repóban kipróbálva, a terv változásával és anélkül is: figyelmeztet, a törlés nem kerül a commitba, és előkészítve marad.
- **K58, a felhasználó döntése (2026-12-28):** a vázlatban talált üres napló is megállítja a mentést.
- Már a kód előtt is zöld volt, mert meglévő működést véd: K54, K59, K73 és hat előtagos, K-szám nélküli teszt. Elrontási próba a kód előtti állapot ideiglenes másolatán (a repó kódja közben nem változott); mind a 14 elrontást megfogta a hozzá tartozó teszt:
  - K54: mindig figyelmeztet; a mentés átírja a naplót.
  - K59: sosem ajánlja a mentést; változott napló mellett nem ajánlja; csak a `plan.md`-t nézi.
  - „a napló mellett a plan.md vagy más fájl is változott” (`plan:review` és `plan:visualize`): változott napló mellett nem ajánlja; csak a `plan.md`-t nézi.
  - „a régi üzenet marad; egy másik terv naplója nem számít”: egy másik terv naplója is számít.
  - „a mentett terv commitja nem sikerül”: ilyenkor is figyelmeztet; az index nem áll vissza.
  - „plan.md nélküli vázlat”: a napló hibája a hiányzó terv hibája elé kerül.
  - „egy másik vázlat naplója nem állítja meg a mentést”: egy másik vázlat naplója is megállítja.
  - K73: a jóváhagyás felülírja a naplót; a mentés átírja a naplót.
- Üres váz nem kellett, a tesztek a parancsokat kívülről hívják. Meglévő teszt és a `tests/terminal.ts` nem változott.
- **Hol van a kód:** a kihagyás, a figyelmeztetés és a vázlat ellenőrzése a `src/plan-save.ts`; a `hasChanges` (`src/saved-plan.ts`) több kihagyott útvonalat is elfogad, ezt használja a `src/plan-start.ts` és a `src/plan-review.ts` is.
- Az előkészített napló a mentés után is előkészítve marad, változatlanul.
- Sikertelen commitnál nincs figyelmeztetés, mert a terv szerint az a „sikeres kimenet végére” kerül.
- K58: a napló hibája a hiányzó `plan.md` után, de a fejléc hibái előtt jön. Az üres és a gitignore-olt napló is megállítja a mentést.

### 5. A leírások átvezetése · ✅
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés (előtte, piros), a terv három keresése:
- régi naplósorok: 12 találat (`TERV.md` 4, `index.html` 8);
- régi formák: 54 találat (`TERV.md` 20, `index.html` 32, `projektek/elearning.md` 2);
- `!` az `index.html`-ben: 7 találat.

Ellenőrzés (utána, zöld), ugyanaz a három keresés:
- régi naplósorok: nincs találat (K72);
- régi formák: pontosan 2 találat, a `TERV.md` 6/2 és 6/12 sora (K71);
- `!` az `index.html`-ben: 1 találat, az a bekezdés, amely szerint a `!`-lel indított parancs nem kap valódi terminált.

Ellenőrzés (teljes teszt): típusellenőrzés és minden teszt → nincs típushiba; 333 teszt, mind zöld. A lépéshez nem tartozik automata teszt; a kód és a tesztek nem változtak.

Amit érdemes tudni:
- A tiltás egyik keresést sem állította meg, mindhárom a terv szerinti alakban futott; `grep -f` nem kellett. A leírások az Edit eszközzel készültek.
- A `TERV.md` és az `index.html` mind a 12 példasora érvényes JSON, 40 jegyű azonosítóval (szkripttel ellenőrizve).
- A `projektek/elearning.md` javítva, de gitignore-olt: a commitba nem kerül be. A `CLAUDE.md`-ben nem volt régi forma, nem változott.
- **Pontosabb, mint az 5. lépés szövege, mert a kész parancs így működik:** a „Nyitott kérdések” jelölője S méretnél hiányozhat, ha minden `## ` cím alatt van `adf:` jelölő (K24; `TERV.md` 4. fejezet); a `plan:save` a törölt naplóra is figyelmeztet (a felhasználó döntése, 4. lépés; `TERV.md` 1.25).
- Az `index.html`-ben a `plan:save` leírása is változott (kihagyja a naplót, és figyelmeztet), mert a működés eltért; a frissítés dátuma a fájl saját szabálya szerint 2026-12-28.
- **Nem változott, mert az 5. lépés nem nevezi meg:** a `TERV.md` 1.27 és 1.33 szerint a parancsok a mentett terv változásánál a `plan:save`-et ajánlják, de azt nem írják, hogy a napló változása nem számít (K60, K61). Az `index.html` parancstáblázata és a `TERV.md` 4. fejezete a `plan:approve`-nál nem jelzi, hogy elkészült, a többi kész parancsnál igen.
