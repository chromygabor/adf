# Agentic development: munkafolyamat-terv

**Állapot:** tervezés · **Utolsó frissítés:** 2026-12-16
**Szerepe:** az eddig megbeszéltek egy helyen, és ez lesz az implementáció alapja. Döntésnapló és megvalósítási terv egyben.

Ez a fájl egyelőre nem ügynököknek szól. A kapcsolódó fájlok:

| Fájl | Mi van benne |
|---|---|
| `TERV.md` (ez) | a döntések, a megépítendő elemek, a formátumok, a nyitott kérdések |
| `index.html` | tananyag: az általános útmutató, a „miért” részletes magyarázattal és példákkal |
| `projektek/elearning.md` | az eLearning projektprofil vázlata: konkrét parancsok és értékek, a felmérésben talált hiányok |

Ha ez a fájl és a HTML ellentmond egymásnak, **ez a fájl az irányadó**, a HTML-t pedig javítani kell.

---

## 1. Cél és alapelvek

A cél egy munkafolyamat, amelyben ügynökök végzik a munka nagyját, az ember irányít és jóváhagy, és közben nem vész el sem minőség, sem adat, sem pénz.

1. **Három szakasz:** (1) ötlettől tervig, (2) tervtől implementációig, tesztekkel és bizonyítékkal, (3) jóváhagyás és élesítés.
2. **Amire nincs kivétel, azt gép kényszerítse ki.** Ez lehet hook, tiltó szabály vagy szkript. Promptra vagy memóriára ilyen szabályt nem bízunk.
3. **Az ember figyelme a tervre és a tesztekre megy**, nem a kód soronkénti olvasására.
4. **Ami nincs fájlban, az elveszett.** Az állapot a tervfájlban és a naplóban él, nem a beszélgetésben.
5. **Az ügynök munkamemóriáját (kontextusát) védjük.** Egy tervlépés egy beszélgetés. Az olvasás és a kutatás al-ügynökbe kerül.
6. **A vezénylő szkript, nem LLM.** Az LLM csak egy-egy csomópont a szkriptben.
7. **Az útmutató általános.** A projektfüggő értékek a projektprofilba kerülnek.

## 2. Háromszintű felépítés

1. **Útmutató:** az általános szabályok és az okaik (`index.html`).
2. **Projektprofil:** a konkrét értékek egy projekthez. Most `projektek/<projekt>.md`. A projektre szabáskor **beköltözik a projekt repójába**, mert különben az ügynökök nem látják. Az eLearningnél ez például a `docs/fejlesztes/munkafolyamat.md` lehet.
3. **Végrehajtás:** a CLAUDE.md (rövid, mutat a profilra), a `.claude/settings.json` (tiltások, hookok), a `feature` szkript és a segédszkriptek.

**Egyetlen forrás minden értékhez.** Egy érték, például a tesztparancs, ne szerepeljen két helyen kézzel írva. Javaslat: egy gépileg olvasható beállítófájl, amiből a szkriptek olvasnak, és amire a profil hivatkozik (lásd: nyitott kérdések).

---

## 3. Döntések

Minden pont elfogadott döntés, kivéve, ahol *(javaslat)* jelölés áll.

### 3.1 Első szakasz: ötlettől tervig

| # | Döntés | Röviden miért |
|---|---|---|
| 1.1 | **Hat lépés:** tisztázás → méret → kutatás → terv → független átnézés → jóváhagyás | egy rossz tervsor több száz sor rossz kódot szül |
| 1.2 | **Tisztázás egy kérdéssel egyszerre.** Az ember dönt a látható és a nehezen visszafordítható dolgokról, az ügynök a technikai részletekről, és ezekről utólag beszámol | a kimondatlan döntést az ügynök csendben meghozza |
| 1.3 | **Méret S/M/L.** S: rövid leírás, kutatás nélkül. M: rövid terv. L: kutatás + teljes terv. A méret csak a részletességet határozza meg | a túl nehéz folyamatot kikerülik |
| 1.4 | **A típus határozza meg a helyet:** új funkció `feature/<név>` branch + `docs/features/<név>.md`; javítás `fix/<név>` + `docs/fixes/<név>.md`. Nagy feladatnál mappa: `<név>/terv.md` + `kutatas.md` | a branchből a gép megtalálja a tervet |
| 1.5 | **Névszabály:** ékezet nélkül, kötőjellel, a branchben és a fájlnévben ugyanaz | git és fájlrendszer, gépi párosítás |
| 1.6 | **A tervfájl a branch első commitja.** Minden branchnek van fájlja, kivétel nélkül | a branch története maga a folyamat |
| 1.7 | **A kutatást al-ügynök végzi.** A hivatkozás név szerinti (függvény, fájl), nem sorszámos | tiszta kontextus; a sorszám elavul |
| 1.8 | **Tervsablon (M):** Cél és rögzített döntések · Mi van meg, mi hiányzik · Lépések · Kész, ha… · Nyitott kérdések · Telepítés (L) · Haladás · Bizonyíték | egységes, gépileg is olvasható |
| 1.9 | **Minden lépéshez futtatható ellenőrzés tartozik** (parancs + várt eredmény) | a „kész” bizonyítható legyen |
| 1.10 | **A „Kész, ha…” HA–AKKOR (EARS) mondatokból áll**, K-számozva, részekre bontva (végpontonként, plusz egy „teljes út” rész). A lépések K-számmal hivatkoznak rájuk („Lefedi: K1–K3”). A feltételek nincsenek bemásolva a lépésekbe | egy helyen jóváhagyható, minden K-ból teszt lesz |
| 1.11 | **Minden részhez legalább egy „mi NE történjen” feltétel** (pl. más felhasználó adata nem látszik) | ezeket felejtik ki, és gyakran biztonsági kérdések |
| 1.12 | **A tervet friss, csak olvasó al-ügynök nézi át**, rögzített kérdéslistával: léteznek-e a hivatkozott dolgok · minden döntés meg van-e hozva · minden lépéshez van-e ellenőrzés · mérhetők-e a K-k · minden K-t lefed-e egy lépés · van-e „mi ne történjen” feltétel · van-e veszélyes elem (migráció, adattörlés, élesítés). Súlyosság szerint rangsorol, stílussal nem foglalkozik, a „nincs érdemi probléma” is elfogadható | a szerző nem látja a saját hibáját; az átnéző mindig talál valamit |
| 1.13 | **1. kapu: az ember jóváhagyja a tervet**, és ez a terv fejlécében rögzül. Nincs külön jóváhagyási lista | a gép ezt ellenőrzi, mielőtt kódot enged írni |
| 1.14 | **S méretnél** a rövid leírás is elég, külön jóváhagyási kör nélkül, ha az ember szóban rábólintott | arányos folyamat |
| 1.15 | **A javítási leírás négy része:** tünet · ok · helyes viselkedés (HA–AKKOR, ebből lesz a piros, majd zöld teszt) · ellenőrzés. Nagy javításnál teljes tervvé bővül | a javításnak is van nyoma és bizonyítéka |
| 1.16 | **A terv csendben nem változik.** Ha egy pont nem tartható, az ügynök megáll, beírja a tervbe, és kérdez (`🛑 KÉRDÉS:`) | ne kerüljön be jóvá nem hagyott döntés |

### 3.2 Második szakasz: implementáció, tesztek, bizonyíték

| # | Döntés | Röviden miért |
|---|---|---|
| 2.1 | **Induló ellenőrzés minden munkamenet elején, szkripttel:** branch → tervfájl → jóváhagyás → Haladás (melyik lépés jön) → mozdult-e a master a terv óta a hivatkozott fájlokon | rossz, jóváhagyatlan vagy elavult terv ellen |
| 2.2 | **Worktree-k fix számú hellyel** (az eLearningnél 3). Helyenként saját portok és saját helyi Docker-adatbázis (Postgres), saját tesztadatbázis; a bejelentkezési szolgáltatás visszahívási címei helyenként egyszer bejegyezve | párhuzamos munka zavarás nélkül |
| 2.3 | **A worktree-adatbázis az éles napi dumpból töltődik**, és a feature végén eldobjuk. Ez egyben a mentés visszatöltési próbája is, ezért havi próba nem kell. Éles adat a fejlesztő gépére vihető (az eLearningnél engedélyezve); a tisztítás (sanitize) jövőbeli pont | gyors, elkülönült, a mentést folyamatosan teszteli |
| 2.4 | **`feature start <név>` / `feature finish <név>`:** branch, worktree, hely (portok), adatbázis a dumpból, `.env`, függőségek; a finish mindent eltakarít | egy parancs, nincs elfelejtett lépés |
| 2.5 | **Egy tervlépés egy beszélgetés.** Ha egy lépés nem fér bele, a tervben kellett volna kettébontani | munkamemória |
| 2.6 | **A Haladás rész a kézbesítő jegyzet:** lépésenként állapot, a futtatott ellenőrzés és az eredménye, és „Amit érdemes tudni”. Commit előtt kötelező kitölteni | a következő beszélgetés nem emlékszik |
| 2.7 | **Két sikertelen javítás után megállás:** feljegyzés a Haladásba, utána új beszélgetés | körbe-körbe járás ellen |
| 2.8 | **Kapcsolható léptetés:** `feature run <név>` egy lépést csinál; `feature run <név> --auto` (Ralph-ciklus) addig megy, amíg valami meg nem állítja. Interaktívan is lehet folytatni („folytasd a tervet”) | kézi és automatikus mód ugyanazzal az eszközzel |
| 2.9 | **Az automata megáll, ha:** minden lépés kész · `🛑 KÉRDÉS:` került a Haladásba · ugyanaz a lépés kétszer nem sikerült · a tesztek pirosak · elfogyott a keret (körök, költség) · a következő lépés veszélyes elem (migráció, adattörlés). Minden kör után a szkript maga ellenőriz: van-e új commit, frissült-e a Haladás, zöldek-e a tesztek | az automata nem hisz az ügynöknek |
| 2.10 | **Költségnapló:** körönként token és idő | valós számok a kerethez |
| 2.11 | **Előbb a teszt: piros, aztán zöld.** Mindkét kimenet feljegyezve. Vizuális változásnál képernyőkép a bizonyíték | a semmit nem ellenőrző és a kódot tükröző teszt ellen |
| 2.12 | **Stop hook:** ügynöki „kész” előtt típusellenőrzés és a gyors, érintett tesztek. Pirosnál visszaküldi az ügynököt, legfeljebb 3-szor; utána megállhat, de a Haladásba be kell írnia, mi maradt piros | túl korai „kész” ellen |
| 2.13 | **Pre-commit hook:** teljes teszt, típusellenőrzés, lint és tesztőr. Az emberre is vonatkozik. A `git commit --no-verify` tiltva van az ügynöknek | a master mindig zöld |
| 2.14 | **Tiltások (PreToolUse/deny):** éles deploy, migráció a közös dev adatbázison, `.env`/titkos fájlok olvasása vagy írása | ehhez az ügynök nem nyúlhat |
| 2.15 | **Tesztőr:** elbukik, ha csökkent a tesztszám, ha új `.skip`/`.only` került be, vagy ha egy teszt eltűnt és nincs a sírkőtáblában. **A meglévő tesztek módosítását nem tiltja, hanem listázza**, és az aranyfájl-változásokat is | rejtve semmi ne maradjon, de a jogos módosítás ne akadjon el |
| 2.16 | **Mutációs teszt:** később, alkalmanként, a fontos részeken | a gyengített tesztek ellen |
| 2.17 | **K-jelölés a tesztnévben:** `<feature-név>/K<n>: <leírás>`, és merge után is megmarad. A pontos formát a profil adja meg | gépi párosítás; a merge után ne ütközzenek a K-k |
| 2.18 | **A bizonyítékot szkript állítja elő** (`feature evidence <név>`), nem az ügynök írja. Tartalma: K-lefedettségi tábla (teszt, piros volt-e, most), a teljes teszteredmény, a tesztőr listája, képernyőképek (mobil és asztali), az átnéző jelentése | „elhiszem, hogy kész” ellen |
| 2.19 | **A bizonyíték helye:** szövegesen a tervben, majd a merge commit üzenetében. A képernyőképek a nem verziózott `.evidence/<név>/` mappába kerülnek | a terv törlése után is visszakereshető |
| 2.20 | **Független kódátnézés a végén**, egyszer: friss, csak olvasó al-ügynök kapja a tervet, a diffet és a bizonyítékot. Kérdései: teljesül-e pontosan minden K · erősek-e a tesztek · jogosan módosultak-e a meglévő tesztek · van-e terven kívüli változás · teljesülnek-e a „mi ne történjen” feltételek. Súlyos hiba esetén vissza a 2. szakaszba, legfeljebb két körig | szem elől tévesztett hiba, terven kívüli változás ellen |

### 3.3 Harmadik szakasz: jóváhagyás és élesítés

| # | Döntés | Röviden miért |
|---|---|---|
| 3.1 | **2. kapu: kódjóváhagyás.** Sorrend: lefedettségi tábla (van-e ⚠️) → tesztváltozások → átnéző jelentése → kipróbálás a worktree-ben (saját portok, valós adatok) → migrációk. A jóváhagyás második sorként a terv fejlécébe kerül. Visszadobáskor a 2. szakaszba, tervszintű gondnál az 1. szakaszba megy vissza | az ember a bizonyítékot és a teszteket nézi |
| 3.2 | **`feature merge <név>`:** ellenőrzi a kódjóváhagyást → rebase a masterre → teljes teszt → lezáró commit (az élő tudás átkerül a tartós doksikba, a tervfájl törlődik) → `--no-ff` merge, a bizonyíték a merge commit üzenetében | elmozdult master, elfelejtett lezárás ellen |
| 3.3 | **Egy feature-ben csak hozzáadó migráció lehet.** A romboló migráció mindig külön, későbbi lépés, saját branchen és saját jóváhagyással (expand/contract) | mindig legyen visszaút |
| 3.4 | **Migráció-osztályozó szkript:** listázza a függő migrációkat, és kulcsszavak alapján megjelöli a rombolókat (`DROP`, `DELETE`, `RENAME`, `ALTER … TYPE`, …) | a kézi lista átcsúszik |
| 3.5 | **Romboló migráció előtt kötelező az automatikus mentés.** Ha a mentés nem sikerül, a migráció nem indul el. Ez a közös dev adatbázisra is vonatkozik: ott csak a szkript migrálhat, mentéssel és az ember jóváhagyásával | adatvesztés ellen |
| 3.6 | **Élesítést mindig ember indít.** Az ügynöknek ez tiltva van | a legnagyobb tét |
| 3.7 | **Deploy előtti ellenőrző szkript** a dry-run előtt: tiszta és zöld-e a master · mi kerül ki · milyen migrációk jönnek (hozzáadó vagy romboló) · van-e friss mentés romboló migrációhoz · rendben van-e a tartalomkiadás sorrendje | a kézi checklist átcsúszik |
| 3.8 | **Teljes staging nincs.** Helyette a smoke az éles napi dump másolatán fut, nem üres adatbázison | a migrációk az adatokon buknak el |
| 3.9 | **Éles smoke az élesítés után:** rövid, csak olvasó Playwright-út (fő oldalak, bejelentkezés) | észrevétlen éles hiba ellen |
| 3.10 | **A rollback biztonságos**, mert csak hozzáadó migráció megy ki egy feature-rel | az expand/contract valódi célja |
| 3.11 | **Lezárás:** `feature finish` · az általános tanulságok a CLAUDE.md „buktatók” részébe kerülnek · a költségnapló átnézése | a folyamat tanul |

### 3.4 Költség és modell

| # | Döntés |
|---|---|
| 4.1 | A **költségkeret** (lépésenként és összesen) és az **alapmodell** projektbeállítás. |
| 4.2 | A keret kezdetben üres. Az első számok a kézi léptetések költségnaplójából jönnek, a keretet ezek alapján állítjuk be. Addig automata csak indításkor kifejezetten megadott kerettel fut. |
| 4.3 | Az eLearning alapmodellje az **Opus**, az al-ügynököknél is, ha egy lépés mást nem kér. |

---

## 4. Megépítendő elemek

Projektfüggetlen eszközök, amelyeket a projektprofil paraméterez.

| Elem | Feladata | Kapcsolódó döntések |
|---|---|---|
| `feature start` / `finish` | branch, worktree, hely, Docker-adatbázis a dumpból, `.env`, függőségek; takarítás | 2.2–2.4, 3.11 |
| `feature status` (induló ellenőrzés) | branch → terv → jóváhagyás → Haladás → master-elmozdulás; rövid jelentés | 2.1 |
| `feature run [--auto]` | lépésprompt → nem interaktív Claude (keret, körlimit) → utóellenőrzés → napló → megállási feltételek | 2.5–2.10, 4.x |
| `feature evidence` | tesztek futtatása, K-párosítás, tesztőr-lista, képernyőképek → a terv Bizonyíték része | 2.17–2.19 |
| `feature review` | csak olvasó átnéző al-ügynök indítása (terv- és kódátnézés), jelentés a tervbe | 1.12, 2.20 |
| `feature merge` | jóváhagyás-ellenőrzés, rebase, teszt, lezáró commit, `--no-ff` merge a bizonyítékkal | 3.2 |
| Tesztőr szkript | tesztszám, skip/only, sírkőtábla, módosult tesztek és aranyfájlok listája | 2.15 |
| Migráció-osztályozó + automatikus mentés | függő migrációk, romboló jelölés, mentés romboló migráció előtt | 3.3–3.5 |
| Deploy előtti ellenőrző | a 3.7 pontjai, utána a projekt saját dry-runja | 3.7 |
| Valós adatos smoke | a meglévő smoke futtatása a dump másolatán | 3.8 |
| Éles smoke | csak olvasó Playwright-út | 3.9 |
| Hookok | Stop (visszaküldés-számlálóval), pre-commit, PreToolUse | 2.12–2.14 |
| `.claude/settings.json` | tiltások: éles deploy, közös dev migráció, `--no-verify`, titkos fájlok | 2.13–2.14 |
| Sablonok | feature-terv (S/M/L), javítási leírás | 1.8, 1.15 |
| Promptok | lépés-végrehajtó, tervátnéző, kódátnéző | 1.12, 2.5, 2.20 |
| Beállítófájl | a profil gépileg olvasható értékei (az egyetlen forrás) | 2. fejezet |
| CLAUDE.md | rövid: fő szabályok, parancsok, mutató a profilra, buktatók | 2. fejezet, 3.11 |

## 5. Formátumok *(javaslat, az implementáció előtt véglegesítendő)*

A szkriptek ezeket olvassák, ezért pontos formátum kell. A beszélgetésben eddig „📝 → ✅ a fejlécben” szerepelt. Gépi olvasáshoz egy szerkezetes fejléc biztonságosabb.

**A tervfájl fejléce:**
```yaml
---
tipus: feature            # feature | fix
nev: jegyzet-kereses      # = a branch neve az előtag nélkül
meret: M                  # S | M | L
allapot: terv             # terv | jovahagyva | kod-jovahagyva
master: 1a2b3c4           # a master SHA-ja a terv írásakor
terv_jovahagyva: 2026-12-16
kod_jovahagyva:
---
```

**Haladás bejegyzés:**
```markdown
### 2. lépés: előzmények-végpont · ⏳ folyamatban   (⏳ | ✅ | 🛑)
Ellenőrzés: <parancs> → <eredmény>
Amit érdemes tudni: …
🛑 KÉRDÉS: …          ← ha van; az automata erre megáll
```

**K-jelölés a tesztnévben:** `<feature-név>/K<n>: <leírás>`, a párosító minta: `^<feature-név>/K\d+: `.

**Lépés a tervben:** `N. <cím>. Lefedi: K1–K3. Ellenőrzés: <parancs> → <várt eredmény>. Veszélyes: igen/nem`.

## 6. Nyitott kérdések

1. **A beállítófájl formája és helye** (pl. `.agentic/profil.json` vagy a profil md-jének egy szerkezetes része).
2. **A fenti formátumok véglegesítése** (5. fejezet).
3. **Miben készül a `feature` szkript** (Node/TypeScript vagy Bash), és hol él: a projekt repójában, vagy közös eszközként, amit a projektek behúznak.
4. **Hogyan hívja az automata a Claude-ot:** nem interaktív `claude -p`, `--max-turns`/`--max-budget-usd`, a saját előfizetés keretéből. A pontos kapcsolókat ellenőrizni kell.
5. **A dump elérése:** honnan és hogyan húzza le a `feature start` (ssh/scp), és mennyi ideig őrizzük helyben.
6. **Értesítés az automata megállásakor:** melyik csatornán.
7. **Saját átnéző prompt vagy a beépített `/code-review`:** a javaslat a saját kérdéslista, a beépített legfeljebb kiegészítés.
8. **A `.evidence/` megőrzése:** meddig maradnak meg a képernyőképek.
9. **A profil végleges helye az eLearningnél** (javaslat: `docs/fejlesztes/munkafolyamat.md`), és hogy mi marad az `agentic-development/projektek/` alatt (javaslat: csak hivatkozás).

## 7. Azonnali teendők (eLearning, a munkafolyamattól függetlenül)

Az eLearning saját teendői a projekt helyi profiljában vannak (`projektek/elearning.md`), ez a fájl nincs a gitben.

## 8. Ötletek a jövőre

- **Távoli felület az automatához:** állapot, indítás és megállítás, válasz a `🛑 KÉRDÉS`-ekre, költségnapló és bizonyíték. Feltétele, hogy minden állapot fájlban legyen.
- **A dump tisztítása (sanitize),** mielőtt a fejlesztő gépére kerül.
- **Rendszeres mutációs teszt** (pl. Stryker).

## 9. Építési sorrend *(vázlat, megbeszélendő)*

Ez még nem volt megbeszélve, csak kiindulópontnak szánt vázlat:

1. Azonnali teendők (7. fejezet).
2. CLAUDE.md, `.claude/settings.json` tiltásokkal, pre-commit hook. Kicsi munka, de rögtön véd.
3. Sablonok, formátumok, beállítófájl. Erre épül minden szkript.
4. `feature start/finish/status` worktree-vel és Docker-adatbázissal.
5. Tesztőr és Stop hook.
6. `feature evidence` és `feature review`.
7. `feature run` kézi módban, mellette a költségnapló.
8. Migráció-osztályozó, automatikus mentés, deploy előtti ellenőrző, valós adatos smoke.
9. `feature merge`.
10. `feature run --auto`, amikor már vannak valós számok a kerethez.

Az első feature, amelyen az egészet kipróbáljuk, legyen egy kis, valódi M méretű feladat.
