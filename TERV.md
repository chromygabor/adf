# Agentic development: munkafolyamat-terv

**Állapot:** tervezés · **Utolsó frissítés:** 2026-12-17
**Szerepe:** az eddig megbeszéltek egy helyen, és ez lesz az implementáció alapja. Döntésnapló és megvalósítási terv egyben.

Ez a fájl egyelőre nem ügynököknek szól. A kapcsolódó fájlok:

| Fájl | Mi van benne |
|---|---|
| `TERV.md` (ez) | a döntések, a megépítendő elemek, a formátumok, a nyitott kérdések |
| `index.html` | tananyag: az általános útmutató, a „miért” részletes magyarázattal és példákkal |
| `projektek/elearning.md` | az eLearning projektprofil vázlata, csak gyűjtőhely a tervezés idejére: konkrét parancsok és értékek, a felmérésben talált hiányok. A `pnpm adf init` futásakor átkerül a projekt repójába (2. fejezet), és innen törölhető |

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
2. **Projektprofil:** a konkrét értékek egy projekthez, két részben, mindkettő **a projekt repójában** (különben az ügynökök nem látják): az **értékek** a `.agentic/config.json`-ban, a **magyarázat** (miért ezek az értékek) egy rövid doksiban, az eLearningnél pl. `docs/fejlesztes/adf.md`. A mostani `projektek/<projekt>.md` csak gyűjtőhely a tervezés idejére: a `pnpm adf init` futásakor a tartalma átkerül a két helyre, és innen törölhető (6/9, eldöntve).
3. **Végrehajtás:** a CLAUDE.md (rövid, mutat a profilra), a `.claude/settings.json` (tiltások, hookok), a skillek és az **`adf`** eszköz (agentic-development-framework; központi, TypeScriptben készül, lásd 3.5). A projektben a `pnpm adf init` építi fel ezeket.

**Egyetlen forrás minden értékhez.** Egy érték, például a tesztparancs, ne szerepeljen két helyen kézzel írva. Ez egy gépileg olvasható beállítófájl, a projekt repójában: `.agentic/config.json`. Ebből olvas az `adf`, és erre hivatkozik a magyarázó doksi (a formátum részletei: lásd nyitott kérdések).

**Egy adat csak egy helyen legyen.** Ami máshonnan (a mappából, a branchből, a gitből, a naplóból) kiderül, azt nem írjuk le még egyszer, mert a másolat elavulhat. Ezért minimális a terv fejléce is (1.18).

---

## 3. Döntések

Minden pont elfogadott döntés, kivéve, ahol *(javaslat)* jelölés áll.

### 3.1 Első szakasz: ötlettől tervig

| # | Döntés | Röviden miért |
|---|---|---|
| 1.1 | **Hat lépés:** tisztázás → méret → kutatás → terv → független átnézés → jóváhagyás | egy rossz tervsor több száz sor rossz kódot szül |
| 1.2 | **Tisztázás egy kérdéssel egyszerre.** Az ember dönt a látható és a nehezen visszafordítható dolgokról, az ügynök a technikai részletekről, és ezekről utólag beszámol | a kimondatlan döntést az ügynök csendben meghozza |
| 1.3 | **Méret S/M/L.** S: rövid leírás, kutatás nélkül. M: rövid terv. L: kutatás + teljes terv. A méret csak a részletességet határozza meg | a túl nehéz folyamatot kikerülik |
| 1.4 | **A típus határozza meg a helyet, és minden feladat mappát kap:** új funkció `feature/<név>` branch + `docs/features/<név>/`; javítás `fix/<név>` + `docs/fixes/<név>/`. A mappában: `terv.md` (a „szerződés”, ezt hagyja jóvá az ember), `haladas.md` (munkanapló, az ügynök írja), `bizonyitek.md` (a szkript állítja elő), `jovahagyasok.md` (csak hozzáírható jóváhagyási napló), L méretnél opcionálisan `kutatas.md`. A korábbi „nagy feladatnál mappa” kivétel megszűnt | a branchből a gép megtalálja a tervet; a jóváhagyás csak a `terv.md`-hez kötődik, így a haladás-bejegyzések nem érvénytelenítik; nincs kivétel, a szkript mindig ugyanazt keresi |
| 1.5 | **Névszabály:** ékezet nélkül, kötőjellel, a branchben és a fájlnévben ugyanaz | git és fájlrendszer, gépi párosítás |
| 1.6 | **A feature-mappa a `terv.md`-vel a branch első commitja.** Minden branchnek van mappája és terve, kivétel nélkül. **A branch csak ekkor, az első commit előtt jön létre**, a tervezés végi mentéskor (2.4); addig a terv commitolatlan piszkozat | a branch története maga a folyamat; ha a tisztázás közben kiderül, hogy az ötletnek nincs értelme, nem marad utána szemét branch |
| 1.7 | **A kutatást al-ügynök végzi.** A hivatkozás név szerinti (függvény, fájl), nem sorszámos | tiszta kontextus; a sorszám elavul |
| 1.8 | **Tervsablon (M):** Cél és rögzített döntések · Mi van meg, mi hiányzik · Lépések · Kész, ha… · Nyitott kérdések · Telepítés (L). A Haladás és a Bizonyíték külön fájlban van (`haladas.md`, `bizonyitek.md`, lásd 1.4) | egységes, gépileg is olvasható |
| 1.9 | **Minden lépéshez futtatható ellenőrzés tartozik** (parancs + várt eredmény) | a „kész” bizonyítható legyen |
| 1.10 | **A „Kész, ha…” HA–AKKOR (EARS) mondatokból áll**, K-számozva, részekre bontva (végpontonként, plusz egy „teljes út” rész). A lépések K-számmal hivatkoznak rájuk („Lefedi: K1–K3”). A feltételek nincsenek bemásolva a lépésekbe | egy helyen jóváhagyható, minden K-ból teszt lesz |
| 1.11 | **Minden részhez legalább egy „mi NE történjen” feltétel** (pl. más felhasználó adata nem látszik) | ezeket felejtik ki, és gyakran biztonsági kérdések |
| 1.12 | **A tervet friss, csak olvasó al-ügynök nézi át**, rögzített kérdéslistával: léteznek-e a hivatkozott dolgok · minden döntés meg van-e hozva · minden lépéshez van-e ellenőrzés · mérhetők-e a K-k · minden K-t lefed-e egy lépés · van-e „mi ne történjen” feltétel · van-e veszélyes lépés (pl. adattörlés, élesítés, adatbázisos projektnél migráció). Súlyosság szerint rangsorol, stílussal nem foglalkozik, a „nincs érdemi probléma” is elfogadható | a szerző nem látja a saját hibáját; az átnéző mindig talál valamit |
| 1.13 | **1. kapu: az ember jóváhagyja a tervet, és a jóváhagyás a tartalomhoz kötődik, nem a dátumhoz.** A `pnpm adf plan:approve <név> [megjegyzés]` egy sort ír a `jovahagyasok.md`-be: dátum, `plan`, a jóváhagyott `terv.md` **tartalom-ujjlenyomata** (git blob hash, `git hash-object terv.md`), és a megjegyzés; utána ezt commitolja. Az ujjlenyomat csak a fájl tartalmától függ, attól nem, hogy melyik commitban van, ezért **rebase után is ugyanaz marad** (a commit-SHA nem: lásd 11. nyitott kérdés, eldöntve). A napló tájékoztatásul a jóváhagyáskori commitot is rögzítheti, de ez nem része az érvényességnek: ha rebase miatt elérhetetlenné válik, a jóváhagyás attól érvényes marad. A parancs előbb ellenőrzi, hogy a `terv.md` commitolva van és tiszta. A napló csak hozzáírható, több jóváhagyás is lehet. **Érvényességi szabály:** mindig az utolsó tervjóváhagyás számít, de csak akkor, ha a `terv.md` mostani ujjlenyomata megegyezik az abban rögzítettel. Nincs tervjóváhagyás → 📝 terv; van, és a terv azóta nem változott → ✅ jóváhagyva; van, de a terv azóta változott → ⚠️ módosítva a jóváhagyás után: nem lehet továbbmenni (az automata megáll, a pre-commit nem enged kódot commitolni). Az újbóli jóváhagyásnál a szkript a különbséget mutatja meg (`git diff <rögzített ujjlenyomat> <mostani ujjlenyomat>`, ez két blob között is működik), csak azt kell elolvasni. **Az approve-ot mindig ember futtatja:** az ügynöknek minden `adf *:approve` parancs és a `jovahagyasok.md` szerkesztése tiltva van (tiltó szabály vagy hook); a beszélgetésből `! pnpm adf plan:approve <név> "megjegyzés"` formában (a `!` előtaggal az ember futtatja, nem az ügynök; hogy ez működik-e a rákérdezéssel, kipróbálandó: 6/12). A parancs mindig rákérdez (1.17) | egy dátum nem mondja meg, hogy a terv azóta változott-e; hasonlat: az aláírás a szövegre vonatkozik, nem a napra (és nem a borítékra: az ujjlenyomat a szövegről készül, nem a commitról, amelyben van). A gép ezt ellenőrzi, mielőtt kódot enged írni. Ha az ügynök hagyhatná jóvá, egy célratörő ügynök a saját módosítását hagyná jóvá |
| 1.14 | **S méretnél** a rövid leírás is elég, átnézési kör nélkül, de a jóváhagyás itt is az approve paranccsal történik, amelyet az ember futtat (egy sor: `! pnpm adf plan:approve <név>`). A korábbi „szóban rábólintott” megszűnt | arányos folyamat, de minden feladat egyformán működik, és a gép S-nél is ellenőrizni tudja |
| 1.15 | **A javítási leírás négy része:** tünet · ok · helyes viselkedés (HA–AKKOR, ebből lesz a piros, majd zöld teszt) · ellenőrzés. Nagy javításnál teljes tervvé bővül | a javításnak is van nyoma és bizonyítéka |
| 1.16 | **A terv csendben nem változik.** Ha egy pont nem tartható, az ügynök megáll, a `haladas.md`-be beírja: `🛑 KÉRDÉS: …` (a szkript az előtte álló `adf:question` jelölőt keresi, 5. fejezet). Menete: (1) megállás és kérdés → (2) megbeszélés után a `terv.md` módosul, ettől a jóváhagyás automatikusan érvénytelen (⚠️) → (3) az ember megnézi a különbséget, és megjegyzéssel újra jóváhagyja (`! pnpm adf plan:approve <név> "K4: 5 → 10"`) → (4) az automata megy tovább. Nagy változásnál (pl. új lépések) a független tervátnéző újra lefuttatható, csak a különbségre | ne kerüljön be jóvá nem hagyott döntés; a módosítás ténye gépileg látszik |
| 1.17 | **A jóváhagyó parancs mindig rákérdez.** A `pnpm adf plan:approve` és a `pnpm adf code:approve` **mindig interaktív**: kiírja a részleteket (tervnél: a cím, a méret, a K-lista, és ha volt korábbi jóváhagyás, a különbség az óta; kódnál: a bizonyíték összefoglalója, vagyis K-lefedettség, tesztek, tesztőr-lista, az átnéző súlyos tételei, és a jóváhagyandó commit), majd megkérdezi: „Így jóváhagyod? (i/n)”. Csak igen válaszra ír a naplóba. **Megerősítés:** csak valódi terminálról (TTY) indítva fut; ha a bemenet nem terminál (pl. `echo i \| pnpm adf plan:approve …`), megtagadja a futást, így a válasz nem csövezhető bele. **Ez a második védelmi vonal.** Az első a tiltó szabály (`Bash(adf *:approve)`, 2.14), amely a parancs szövegére illeszkedik, ezért a felsorolt formákon (`adf`, `pnpm adf`, `pnpm exec adf`) kívül mással kikerülhető (pl. `npx adf …`, teljes útvonal). A két vonal együtt elég. **Maradék kockázat:** egy nagyon elszánt folyamat terminált is tud utánozni (pl. a `script` paranccsal). A cél nem egy rosszindulatú támadó megállítása, hanem az, hogy az ügynök ne tudjon véletlenül vagy „rövidítésként” jóváhagyni | a jóváhagyás az ember tudatos döntése legyen, és látszódjon, mit hagy jóvá; egy szövegminta-tiltás egymagában kikerülhető |
| 1.18 | **A terv fejléce minimális:** csak `title` és `size` (5. fejezet). Elv: egy adat csak egy helyen (2. fejezet). A típus és a név a mappából és a branchből jön; az állapot és a jóváhagyás a `jovahagyasok.md`-ből és a gitből; a kiinduló master-állapot a gitből (merge-base: ahol a branch elvált a mastertől), ami rebase után magától frissül, a fejlécbe írt érték viszont elavulna. **Elvetett változatok:** (A) nincs fejléc: a méretet szövegből kellene kibányászni, ami törékeny; (C) bő fejléc ellenőrzött ismétléssel: több a zaj, és több dolog csúszhat el | ami két helyen van, az előbb-utóbb ellentmond önmagának |

### 3.2 Második szakasz: implementáció, tesztek, bizonyíték

| # | Döntés | Röviden miért |
|---|---|---|
| 2.1 | **Induló ellenőrzés minden munkamenet elején, szkripttel (`pnpm adf status`):** branch → feature-mappa és `terv.md` → a jóváhagyás érvényessége (a napló utolsó tervjóváhagyása és a `terv.md` azóta változott-e; ⚠️ esetben kiírja, mi változott, pl. „A terv a 12-16-i jóváhagyás óta módosult. Változás: K4 (5 → 10).”) → `haladas.md` (melyik lépés jön) → mozdult-e a master a hivatkozott fájlokon a branch elágazása óta (a kiindulópont a gitből: `git merge-base master HEAD`, nem a fejlécből, lásd 1.18) | rossz, jóváhagyatlan, utólag módosított vagy elavult terv ellen |
| 2.2 | **Worktree-k fix számú hellyel** (az eLearningnél 3). Helyenként saját portok és saját helyi Docker-adatbázis (Postgres), saját tesztadatbázis; a bejelentkezési szolgáltatás visszahívási címei helyenként egyszer bejegyezve. **Hol vannak** (eldöntve, 2026-12-17): a projekt mappájában, `.worktrees/<név>` alatt (a config `worktreeDir` mezője). **A `.worktrees/` legyen a projekt `.gitignore`-jában;** ezt a `pnpm adf init` írja be (5.7), addig kézzel kell. Mivel a kód így kétszer van meg a projekt mappájában, a keresők és a tesztfuttatók **csomagonként** induljanak, vagy zárják ki a `.worktrees/` mappát: a gitignore-t nem mindegyik veszi figyelembe, a gyökérből, beállítás nélkül indított vitest például minden tesztet kétszer talál meg (kipróbálva) | párhuzamos munka zavarás nélkül; minden egy helyen van, a projekt mellett nem keletkezik külön mappa |
| 2.3 | **A worktree-adatbázis az éles napi dumpból töltődik** (ezt a projekt `env:setup` parancsa végzi, lásd 5.9; az `adf` a dumpról nem tud), és a feature végén eldobjuk. Ez egyben a mentés visszatöltési próbája is, ezért havi próba nem kell. Éles adat a fejlesztő gépére vihető (az eLearningnél engedélyezve); a tisztítás (sanitize) jövőbeli pont | gyors, elkülönült, a mentést folyamatosan teszteli |
| 2.4 | **`pnpm adf feature:start <név>`: interaktív tervezés, a branch csak mentéskor.** (a) **Előtte** az `adf` ellenőriz (jó helyen vagyunk-e, van-e már ilyen nevű feature), és betölti a skillt és a kontextust. (b) Elindít egy **interaktív Claude-munkamenetet**, amelyben a tervező skill (`adf-plan`) rögtön be van töltve; a terminál az emberé. A tervezés **a fő mappában fut, csak olvasva**; a terv commitolatlan piszkozatként készül *(javaslat: `.agentic/piszkozat/<név>/terv.md`, gitignore-ban, hogy véletlenül se kerülhessen master-commitba)*. (c) **Utána** az `adf` megnézi az eredményt (kész-e a piszkozat), és **mentéskor egy lépésben**: (1) létrehozza a branchet a saját worktree-jében (`git worktree add .worktrees/<név> -b feature/<név> …`), (2) lefuttatja benne a `pnpm install`-t (5.13), (3) átteszi oda a piszkozatot (`docs/features/<név>/terv.md`), (4) ott commitolja (ez a branch első commitja, 1.6), (5) a fő mappából eltávolítja. **A fő mappa végig a masteren marad.** **Buktató:** ha a branch a fő mappában jönne létre (`git switch -c`), a fő mappa átállna rá, és félbeszakadna a masteren folyó munka. **A környezet** (Docker, adatbázis a dumpból, `.env`; a függőségek nem, azokat a (2) pont már telepítette) **csak a tervjóváhagyás után kell**, a 2. szakasz elején: ekkor az `adf` lefoglal egy helyet (portok), és meghívja a projekt `env:setup` parancsát, ha még nem futott (5.9). **`pnpm adf feature:finish <név>`:** meghívja az `env:teardown`-t, törli a worktree-t, felszabadítja a helyet | egy parancs, nincs elfelejtett lépés; az elvetett ötlet nem hagy szemetet; a drága környezet csak jóváhagyott tervhez készül |
| 2.5 | **Egy tervlépés egy beszélgetés.** Ha egy lépés nem fér bele, a tervben kellett volna kettébontani | munkamemória |
| 2.6 | **A Haladás a kézbesítő jegyzet, külön fájlban: `haladas.md`.** Lépésenként állapot, a futtatott ellenőrzés és az eredménye, és „Amit érdemes tudni”. Commit előtt kötelező kitölteni. Az ügynök szabadon írja; nem része a jóváhagyott tervnek | a következő beszélgetés nem emlékszik; a haladás-bejegyzés ne érvénytelenítse a jóváhagyást |
| 2.7 | **Két sikertelen javítás után megállás:** feljegyzés a `haladas.md`-be, utána új beszélgetés | körbe-körbe járás ellen |
| 2.8 | **Kapcsolható léptetés:** `pnpm adf step:run <név>` egy lépést csinál; `pnpm adf step:run <név> --auto` (Ralph-ciklus) addig megy, amíg valami meg nem állítja. Interaktívan is lehet folytatni („folytasd a tervet”). A lépés nem interaktív `claude -p … --output-format json` hívás (a kapcsolók: 3.6); indítás előtt az `adf` ellenőrzi, hogy nincs-e beállítva `ANTHROPIC_API_KEY`, és ha igen, figyelmeztet (különben az API-kulcsról fizetünk, nem az előfizetésből) | kézi és automatikus mód ugyanazzal az eszközzel |
| 2.9 | **Az automata megáll, ha:** minden lépés kész · `adf:question` jelölő (🛑 KÉRDÉS) került a `haladas.md`-be · a terv jóváhagyása érvénytelenné vált (a `terv.md` a jóváhagyás óta változott) · ugyanaz a lépés kétszer nem sikerült · a tesztek pirosak · elfogyott a keret (körök, költség) · a következő lépés a tervben veszélyesnek van jelölve (5. fejezet). Minden kör után a szkript maga ellenőriz: van-e új commit, frissült-e a Haladás, zöldek-e a tesztek | az automata nem hisz az ügynöknek |
| 2.10 | **Költségnapló:** körönként költség, körszám és idő; a nem interaktív hívás JSON-kimenetéből (`total_cost_usd`, ami becslés, `num_turns`, `session_id`), a megállási ok a `subtype` mezőből (3.6) | valós számok a kerethez |
| 2.11 | **Előbb a teszt: piros, aztán zöld.** Mindkét kimenet feljegyezve. Vizuális változásnál képernyőkép a bizonyíték | a semmit nem ellenőrző és a kódot tükröző teszt ellen |
| 2.12 | **Stop hook:** ügynöki „kész” előtt típusellenőrzés és a gyors, érintett tesztek. Pirosnál visszaküldi az ügynököt (exit 2 vagy `{"decision":"block","reason":…}`, az indoklással), legfeljebb 3-szor; utána megállhat, de a Haladásba be kell írnia, mi maradt piros. **A visszaküldés-számlálót az `adf` vezeti** (pl. a munkamenet-azonosítóhoz kötve), mert a Claude Code csak egy igen/nem jelzést ad (`stop_hook_active`); a beépített felső határ 8 egymás utáni visszaküldés (3.6) | túl korai „kész” ellen |
| 2.13 | **Pre-commit hook:** teljes teszt, típusellenőrzés, lint és tesztőr. Az emberre is vonatkozik. A `git commit --no-verify` tiltva van az ügynöknek. **Feature-branchen kódot csak érvényes tervjóváhagyással enged commitolni;** a feature-mappa fájljait (terv, haladás, bizonyíték, napló) jóváhagyás nélkül is | a master mindig zöld; jóvá nem hagyott vagy utólag módosított terv alapján nem kerül be kód |
| 2.14 | **Tiltások (PreToolUse/deny):** az élesítés (`pnpm adf release:start` és a projekt saját élesítő parancsa), a projekt által megadott további veszélyes parancsok (pl. migráció egy közös adatbázison), `.env`/titkos fájlok olvasása vagy írása, `git commit --no-verify`, **minden `adf *:approve` parancs** (`pnpm adf plan:approve`, `pnpm adf code:approve`) és a `jovahagyasok.md` szerkesztése. A jóváhagyási tiltás így egyetlen mintával leírható: ami `:approve`-ra végződik, az az emberé. **A mintáknak minden szokásos hívási formát le kell fedniük:** `Bash(adf …)`, `Bash(pnpm adf …)` és `Bash(pnpm exec adf …)`; a pontos illeszkedést az 1. építési szakasz C) próbája ellenőrzi. A tiltások és a hookok nem interaktív (`-p`) módban is érvényesek (3.6). Mivel a minta a parancs szövegére illeszkedik, más hívási formával kikerülhető; ezért van mögötte a második vonal, az interaktív, csak terminálról futó jóváhagyás (1.17) | ehhez az ügynök nem nyúlhat; az ügynök nem hagyhatja jóvá saját magát |
| 2.15 | **Tesztőr:** elbukik, ha csökkent a tesztszám, ha új `.skip`/`.only` került be, vagy ha egy teszt eltűnt és nincs a sírkőtáblában. **A meglévő tesztek módosítását nem tiltja, hanem listázza**, és az aranyfájl-változásokat is | rejtve semmi ne maradjon, de a jogos módosítás ne akadjon el |
| 2.16 | **Mutációs teszt:** később, alkalmanként, a fontos részeken | a gyengített tesztek ellen |
| 2.17 | **K-jelölés a tesztnévben:** `<feature-név>/K<n>: <leírás>`, és merge után is megmarad. A pontos formát a profil adja meg | gépi párosítás; a merge után ne ütközzenek a K-k |
| 2.18 | **A bizonyítékot szkript állítja elő** (`pnpm adf code:evidence <név>`), nem az ügynök írja. Elsőként a friss masterre rebase-el (2.21), utána fut minden más. A feature-mappa `bizonyitek.md` fájljába írja. Tartalma: K-lefedettségi tábla (teszt, piros volt-e, most), a teljes teszteredmény, a tesztőr listája, képernyőképek (mobil és asztali), a `release:check` eredménye (3.13), az átnéző jelentése | „elhiszem, hogy kész” ellen |
| 2.19 | **A bizonyíték helye:** szövegesen a `bizonyitek.md`-ben, majd a merge commit üzenetében. A képernyőképek a nem verziózott `.evidence/<név>/` mappába kerülnek | a terv törlése után is visszakereshető |
| 2.20 | **Független kódátnézés a végén** (`pnpm adf code:review <név>`), egyszer: friss, csak olvasó al-ügynök kapja a tervet, a diffet és a bizonyítékot. Kérdései: teljesül-e pontosan minden K · erősek-e a tesztek · jogosan módosultak-e a meglévő tesztek · van-e terven kívüli változás · teljesülnek-e a „mi ne történjen” feltételek · **helyes és teljes-e a tartós doksik frissítése** (2.22). Súlyos hiba esetén vissza a 2. szakaszba, legfeljebb két körig | szem elől tévesztett hiba, terven kívüli változás ellen |
| 2.21 | **Rebase a 2. szakasz végén, a bizonyíték előtt, még a feature branchen.** Sorrend: tartós doksik frissítése (2.22) → rebase a friss masterre → teljes teszt → bizonyíték (`pnpm adf code:evidence`) → kódátnézés (`pnpm adf code:review`); így ezek már arra a kódra vonatkoznak, ami ténylegesen bekerül a masterbe. *(javaslat:)* a rebase-t maga a `pnpm adf code:evidence` végzi elsőként, nem külön lépés; ütközésnél megáll, az ügynök feloldja az ütközést, és újrafuttatja. A rebase nem viszi a kódot a masterbe, csak a feature branchet frissíti a master mostani állapotára | azt kell tesztelni, átnézni és jóváhagyni, ami a masterbe kerül; ha a jóváhagyás után jönne a rebase, egy régi masterre épülő kódot hagynánk jóvá, a masterbe pedig egy olyan változat kerülne, amelyet sem a teszt, sem az ember nem látott, és a rebase új SHA-t adna, amitől a kódjóváhagyás érvénytelenné válna; a gép nem felejti el |
| 2.22 | **Az élő tudás átvitele a jóváhagyás elé kerül.** Az ügynök a 2. szakasz végén, a rebase és a bizonyíték előtt beírja a tartós doksikba (pl. az architektúra-leírásba), ami a kész rendszerről igaz marad (pl. „a keresés a címben és a szövegben keres, 2 karaktertől”). Ez rendes commit a branchen, így átesik a teljes teszten, a kódátnézésen (külön kérdés: helyes és teljes-e) és az emberi jóváhagyáson. A merge-nél ezért már csak a feature-mappa törlése marad hátra (3.2). A korábbi „lezáró commit” (élő tudás + mappatörlés a jóváhagyás után) megszűnt | a jóváhagyás utáni új tartalom érvénytelenítené a kódjóváhagyást; így a tartós doksi is ellenőrzött szöveg lesz, nem utólagos, átnézetlen írás |

### 3.3 Harmadik szakasz: jóváhagyás és élesítés

| # | Döntés | Röviden miért |
|---|---|---|
| 3.1 | **2. kapu: kódjóváhagyás.** Sorrend: lefedettségi tábla (van-e ⚠️) → tesztváltozások → átnéző jelentése → kipróbálás a worktree-ben (saját portok, valós adatok) → a `release:check` eredménye: mi fog történni élesben, van-e veszélyes lépés. A jóváhagyást az ember a `pnpm adf code:approve <név> [megjegyzés]` paranccsal rögzíti: `code` sor a `jovahagyasok.md`-ben, a **rebase-elt** branch utolsó commitjának (HEAD) SHA-jával (a rebase a 2.21 szerint már a bizonyíték előtt megtörtént; a kód ekkor még mindig a feature branchen van). **Érvényességi szabály:** a kódjóváhagyás érvénytelen, ha a jóváhagyott SHA óta a branchen a `docs/features/<név>/` mappán (javításnál `docs/fixes/<név>/`) kívül bármi változott, vagy ha a mappán belül bármi más történt, mint hozzáírás a `jovahagyasok.md`-hez, illetve a mappa törlése. Gépi ellenőrzés: `git diff --name-status <jóváhagyott SHA>..HEAD`; minden sornak a saját mappába kell esnie, és vagy törlés (`D`) legyen, vagy a `jovahagyasok.md` módosítása. Mappát törölve nem lehet kódot becsempészni. A felismerés: maga a jóváhagyás is commit (sort ír a naplóba), tehát a szabály sosem az volt, hogy „nem jöhet új commit”, hanem az, hogy „nem jöhet új tartalom”; ez most csak kiterjed a mappa törlésére. Röviden: **jóváhagyás után már csak a saját papírjaidat dobhatod ki.** Visszadobáskor (a gond a `haladas.md`-be kerül) a 2. szakaszba, tervszintű gondnál az 1. szakaszba megy vissza (a terv módosul → újra 1. kapu) | az ember a bizonyítékot és a teszteket nézi; a jóváhagyás arra a kódra vonatkozik, amit látott, és ez az, ami a masterbe kerül; a mappa törlése nem tartalom, ezért nem kell hozzá új jóváhagyás |
| 3.2 | **`pnpm adf feature:merge <név>`:** a kód csak itt kerül a masterbe. Ellenőrzi, hogy van érvényes kódjóváhagyás (a 3.1 szabálya szerint: a napló utolsó `code` sora óta csak a saját mappa változott, és ott is csak a napló bővült) → ellenőrzi, hogy **a master nem mozdult el** a rebase óta (a branch merge-base-e megegyezik a master HEAD-jével). **Ha nem mozdult:** közvetlenül a beolvasztás előtt egy külön, beszédes commitban törli a feature-mappát (pl. „jegyzet-kereses: feature-mappa lezárása”) → `--no-ff` merge **rebase nélkül**, a bizonyíték összefoglalójával a merge commit üzenetében; a jóváhagyott kód változatlanul kerül a master történetébe. A mappa törlése **csak a merge parancson belül** történhet, hogy egy visszadobott munkánál ne kelljen visszahozni a mappát. Az élő tudás ekkor már a tartós doksikban van (2.22). **Ha elmozdult:** megáll ezzel: „a master elmozdult, rebase, teszt, aztán újra jóváhagyás kell” → újra `pnpm adf code:evidence` (rebase, teljes teszt, bizonyíték) → újra `! pnpm adf code:approve <név>`; ennél csak azt kell megnézni, mi jött be a masterről, a saját feature-t nem kell újra átnézni. **Elvetett alternatívák:** (B) a törlés magában a merge commitban („evil merge”): a git szokásos nézeteiben a törlés szinte láthatatlan, később nehéz rájönni, hol tűnt el a mappa; (C) a tervek soha nem kerülnek a masterre (külön branch vagy `.git/adf/`): két helyre kell írni, elvész, hogy „a branchből megtalálom a tervet”, és a `.git`-es változat nem kerül a távoli repóba (hosszú távú irányként: 8. fejezet) | a masterbe a jóváhagyott kód kerüljön, változatlanul; elmozdult master ellen; a mappatörlés külön commitban a történetben is jól látszik |
| 3.3 | *Átköltözött a projektbe (3.12).* Ajánlott recept adatbázisos projekthez: **egy feature-ben csak hozzáadó migráció lehet**, a romboló mindig külön, későbbi lépés, saját branchen és saját jóváhagyással (expand/contract). A projekt `release:check` parancsa tartatja be | mindig legyen visszaút |
| 3.4 | *Átköltözött a projektbe (3.12).* Ajánlott recept: **migráció-osztályozó** a `release:check` részeként: listázza a függő migrációkat, és kulcsszavak alapján megjelöli a rombolókat (`DROP`, `DELETE`, `RENAME`, `ALTER … TYPE`, …) | a kézi lista átcsúszik |
| 3.5 | *Átköltözött a projektbe (3.12).* Ajánlott recept: **romboló migráció előtt kötelező az automatikus mentés**, a `release:run` részeként. Ha a mentés nem sikerül, a migráció nem indul el. Ez a közös dev adatbázisra is vonatkozik | adatvesztés ellen |
| 3.6 | **Élesítést mindig ember indít, a `pnpm adf release:start` paranccsal.** Ez futtatja sorban: az `adf` saját ellenőrzése (3.7) → `release:check` → összevetés a jóváhagyottal és rákérdezés (3.13) → `release:run` → `release:smoke`. Az ügynöknek tiltva van, és mint a jóváhagyás, csak valódi terminálról fut, és mindig rákérdez (1.17) | a legnagyobb tét |
| 3.7 | **Deploy előtti ellenőrzés két részben.** Az `adf` része: tiszta és zöld-e a master, mi kerül ki. A projekt része a `release:check` (3.12): pl. migrációk, friss mentés, tartalomkiadás | a kézi checklist átcsúszik |
| 3.8 | **Teljes staging nincs.** Adatbázisos projektnél ajánlott recept: a smoke az éles napi dump másolatán fut, nem üres adatbázison | a migrációk az adatokon buknak el |
| 3.9 | **Éles smoke az élesítés után:** rövid, csak olvasó ellenőrzés; a projekt `release:smoke` parancsa (webes appnál pl. Playwright-út a fő oldalakon és a bejelentkezésen) | észrevétlen éles hiba ellen |
| 3.10 | **Legyen visszaút:** a projekt `release:rollback` parancsa. Adatbázisos projektnél ez attól biztonságos, hogy csak hozzáadó migráció megy ki egy feature-rel (3.3) | az expand/contract valódi célja |
| 3.11 | **Lezárás:** `pnpm adf feature:finish` (benne a projekt `env:teardown` parancsa, 5.9) · a `haladas.md` „Amit érdemes tudni” bejegyzéseiből az általános tanulságok a CLAUDE.md „buktatók” részébe kerülnek · a költségnapló átnézése | a folyamat tanul |
| 3.12 | **Az `adf` nem tud migrációról és tartalomkiadásról, csak arról, hogy van kiadás, és annak vannak lépései** (2026-12-17; független átnézés és kutatás után véglegesítve, a részletes szabályok: 3.13–3.17). Négy projektparancsot hív (5.9): **`release:check`** (mi fog történni, van-e benne veszélyes lépés) · **`release:run`** (a kiadás; a lépések sorrendje a projekt szkriptjében van, amely emberi ránézésre közben megállhat) · **`release:smoke`** · **`release:rollback`**. Az `adf` általános szabályai: a kiadást mindig ember indítja (3.6); ha a `release:check` hibát jelez, nincs kiadás, ha veszélyes lépést, az `adf` kiírja, és külön rákérdez; a `release:check` a 2. szakasz végén is lefut, és az eredménye a bizonyítékba kerül, hogy a kódjóváhagyó lássa. A feature vagy fix nélküli tartalomkiadás nem az `adf` dolga, a projekt szkriptjét kézzel kell hívni | nem minden alkalmazásnak van adatbázisa; a migráció is projektfüggő lépés, nem a folyamat része |
| 3.13 | **A `release:check` kétszer fut:** a kódjóváhagyás előtt (az eredménye a bizonyítékba kerül), és közvetlenül a kiadás előtt. Mindig azt nézi, miben tér el a kiadandó commit attól, **ami most élesben fut**, így az is látszik, ha több feature megy ki egyszerre. Ha a második eredmény eltér a jóváhagyottól (más lépések, más migrációk, más éles verzió), az `adf` megmutatja a különbséget, és újra rákérdez. A `release:run` pontosan azt a commitot kapja, amelyet a check megnézett, nem a „mostani mastert”. A check csak olvas | a jóváhagyás és a kiadás között változhat a helyzet; a Terraform is megáll, ha a mentett terv elavult |
| 3.14 | **A `release:run` újraindítható.** Minden lépés előbb megnézi, kész van-e már, és ha igen, átugorja. Hibánál kiírja, melyik lépésnél állt meg és mi a teendő. Az `adf` közvetlenül a terminálhoz kötve futtatja, hogy a szkript kérdezni tudjon. Az alkalmazás élesítése is a `run` része, ezért nem kell külön „előtte” és „utána” parancs: a sorrendet a projekt szkriptje tartja | megszakadt kapcsolat vagy bezárt terminál után ne maradjon félkész, ismeretlen állapot |
| 3.15 | **A `release:rollback` nem nyúl az adatbázishoz:** csak az alkalmazást és a tartalmat állítja vissza. Ember indítja, az `adf` hibás smoke után legfeljebb felajánlja. A mentés visszatöltése külön, kézi vészmegoldás. Ez akkor működik, ha a régi kód elvan az új adatszerkezettel, ezért kell hozzá a 3.3 receptje; a check jelezze veszélyesnek, ha ez nem teljesül (pl. új kötelező mező alapérték nélkül) | a mentés visszatöltésével elveszne minden, amit a felhasználók a kiadás óta csináltak |
| 3.16 | **Ami hiányzik, az látsszon.** A `release:check` és a `release:run` kötelező, nélkülük az `adf` nem ad ki. A `release:smoke` és a `release:rollback` elhagyható, de az `adf` a kiadás előtt kiírja: „nincs megadva, kihagyva”. A check felsorolja, mit vizsgált; amit nem tud eldönteni, azt veszélyesnek jelzi | egy új projektnél feltűnik, ha a migrációkat senki nem ellenőrzi |
| 3.17 | **Az ügynök ne gyengíthesse észrevétlenül az ellenőrzést.** Ha egy feature a kiadási szkriptekhez vagy a `.agentic/config.json`-hoz nyúl, a kódjóváhagyás ezt külön kiemeli | különben a saját ellenőrzését írhatná át |

### 3.4 Költség és modell

| # | Döntés |
|---|---|
| 4.1 | A **költségkeret** (lépésenként és összesen) és az **alapmodell** projektbeállítás. |
| 4.2 | A keret kezdetben üres. Az első számok a kézi léptetések költségnaplójából jönnek, a keretet ezek alapján állítjuk be. Addig automata csak indításkor kifejezetten megadott kerettel fut. |
| 4.3 | Az eLearning alapmodellje az **Opus**, az al-ügynököknél is, ha egy lépés mást nem kér. |

### 3.5 Eszköz és terjesztés

| # | Döntés | Röviden miért |
|---|---|---|
| 5.1 | **Központi eszköz:** a csomag neve `agentic-development-framework`, a parancs **`adf`**. Az `agentic-development` repóban él, ez a framework repója is. Nem projektenként megírt szkript | egy helyen javítjuk, minden projekt ugyanazt a kapuőrt kapja |
| 5.2 | **TypeScriptben készül, saját tesztekkel.** A hookok belseje lehet néhány soros shell, de az `adf`-et hívja, a logika nem a hookban van | az eszköz őrzi a kapukat: ha hibás, az egész biztonság csak látszat |
| 5.3 | **Parancsnevek `cél:művelet` formában:** `pnpm adf init` · `pnpm adf status` · `pnpm adf feature:start` · `pnpm adf plan:review` · `pnpm adf plan:approve` · `pnpm adf step:run [--auto]` · `pnpm adf code:evidence` · `pnpm adf code:review` · `pnpm adf code:approve` · `pnpm adf feature:merge` · `pnpm adf release:start` · `pnpm adf feature:finish` (részletesen: 4. fejezet). **A hívási forma mindig `pnpm adf …`:** projektfüggőségként a csupasz `adf` nem érhető el; így nem kell gépszintű telepítés, és mindig a projekt saját verziója fut | a név megmondja, mire vonatkozik; a jóváhagyási tiltás egy mintával leírható (`adf *:approve`, hívási formánként, 2.14) |
| 5.4 | **Terjesztés:** GitHub Release-be feltöltött `.tgz` fájlként, verziókkal (ahogy egy másik belső SDK is), nem npm registryből. A projekt `package.json`-ja a rögzített verziójú fájl teljes URL-jére hivatkozik. Az első release a 4. építési szakasz dolga, addig az 5.5 érvényes. A projekt fejlesztői függőségként (devDependency) használja, rögzített verzióval; az elvárt verzió a `.agentic/config.json`-ban is szerepel. Futásidőben (prod) semmi nem függ tőle | verziózott, visszakövethető; a prod buildet nem terheli |
| 5.5 | **Fejlesztés közben** (amíg az `adf` is épül): a projekt a gyökér `package.json`-ban `link:` függőséggel, **abszolút útvonallal** hivatkozik a helyi framework-mappára, így minden módosítás azonnal él, publish és install nélkül (kipróbálva). **Mellé kell a `pnpm-workspace.yaml`-ba az `excludeLinksFromLockfile: true`:** enélkül a pnpm a lockfile-ba relatív útvonalat ír, és a worktree-ben az `adf` nem található, pedig a telepítés sikert jelez. Csak fejlesztői megoldás: más gépen a GitHub Release-ből jövő csomag megy. A konkrét útvonal a projektprofilban | abszolút, mert a worktree-k mélyebb mappában vannak, és ott egy relatív útvonal rossz helyre mutatna; a lockfile-ba kerülő útvonalra ugyanez igaz |
| 5.6 | **Buktató:** a Docker-buildek, ha appenként szűrve telepítenek, a gyökér devDependency-hez nem nyúlnak; a `--frozen-lockfile` miatt a `link:` függőséggel egyszer ki kell próbálni (projektprofil). Az eLearningnél kipróbálva (2026-12-17): mindkét image megépül | a lockfile-ba kerülő helyi link ne törje el a buildet |
| 5.7 | **`pnpm adf init`** felépíti a projektben az adf-struktúrát: `.agentic/config.json` (kitöltendő értékekkel) · `docs/features/` és `docs/fixes/` a sablonokkal · `.claude/settings.json` a tiltásokkal (az approve parancsok, `--no-verify`, a deploy-parancs, titkos fájlok) · a hookok (Stop, pre-commit, PreToolUse) · a CLAUDE.md adf-része (rövid szabályok, mutató a projektprofilra) · a skillek, nem másolva, hanem linkelve (3.6) · a `.worktrees/` sor a `.gitignore`-ban, ha még nincs benne (2.2) · helyi `link:` esetén az `excludeLinksFromLockfile: true` beállítás (5.5). **Egy új projekt első bekötése egyetlen kézi lépés:** az `adf` felvétele fejlesztői függőségként; utána a `pnpm adf init` intéz minden mást. A parancs az 1. építési szakaszban készül el, addig a kézi bekötés parancsai az `index.html` „Másolható parancsok” részében vannak. **Meglévő projektnél** (ahol már van `.claude/` vagy hook) **hozzáfűz, nem ír felül**: amit talál, megmutatja, és rákérdez | egy új projekt egy paranccsal indul; a meglévő beállítás nem vész el |
| 5.8 | **Skillek:** csomagba rakott utasításkészletek, amelyeket a Claude akkor tölt be, amikor kellenek. *(javaslat:)* `adf-plan` (tisztázás, tervírás, HA–AKKOR feltételek), `adf-step` (egy tervlépés végrehajtása, piros–zöld, haladás), `adf-review` (terv- és kódátnézés kérdéslistája). Az `adf` csomaggal érkeznek | nem hízlalják a CLAUDE.md-t, és mindig az aktuális változatuk töltődik be |
| 5.9 | **Minta: a projektfüggő lépéseket a projekt adja meg parancsként.** Az `adf` csak a folyamatot ismeri: tudja, **mikor** kell valamit csinálni, de azt nem, **hogyan**. A projektfüggő lépéseket a projekt a `.agentic/config.json`-ban parancsként adja meg, az `adf` a megfelelő pillanatban meghívja őket. *(A nevek javaslatok:)* `env:setup` (a környezet előkészítése a 2. szakasz elején, ha még nem futott: Docker, adatbázis a dumpból, `.env`, minden, ami a függőségek telepítésén felül kell, mert azt a `feature:start` már elvégezte, 5.13; egy idő után kész a környezet, az `adf`-nek nem kell tudnia, mi van benne; a lefoglalt hely adatait, pl. a portokat, az `adf` adja át neki) · `env:teardown` (takarítás, a `feature:finish` hívja) · a tesztparancsok szintenként · a kiadás négy parancsa: `release:check`, `release:run`, `release:smoke`, `release:rollback` (3.12). **A dump:** az `adf` nem tud róla; a letöltése az `env:setup` része (az eLearningnél egy szkript, lásd a profilt) | az `adf` projektfüggetlen marad; a projekt a saját eszközeivel oldja meg a saját részleteit |
| 5.10 | **Az interaktív munkameneteket mindig az `adf` indítja** (`claude` gyerekfolyamatként, örökölt terminállal), így köré tud tenni egy „előtte” lépést (ellenőrzés, skill és kontextus betöltése, előre megadott munkamenet-azonosító) és egy „utána” lépést (az eredmény ellenőrzése, mentés, commit). A `claude` indításakor az `adf` a saját mappáját is átadja `--add-dir`-rel, különben a skill engedélykérés nélkül nem olvashatja a mellette lévő fájlokat. A kapcsolók: 3.6 | a mentés és a commit nem az ügynök emlékezetén múlik; az `adf` tudja, melyik beszélgetés melyik feature-höz tartozik |
| 5.11 | **Az `adf` a parancssori `claude`-ot hívja, nem az Agent SDK-t.** Az SDK ugyanazt tudja programozhatóan, de a dokumentáció szerint az előfizetéses bejelentkezést harmadik fél eszközei nem ajánlhatják fel, ott az API-kulcs a javasolt út; a parancssori `claude -p` viszont a saját előfizetés keretéből fut (3.6) | a költség az előfizetés kerete, nem külön API-számla |
| 5.12 | **Nyelvválasztó a configban** (pl. `"language": "hu"`, ISO-kód). Erre a nyelvre vonatkozik: (1) az `adf` saját üzenetei és kérdései, a jóváhagyó kérdés válaszbetűivel együtt (pl. i/n vagy y/n); (2) az `adf` által indított Claude-munkamenetek, mert az `adf` a kontextusban átadja a nyelvet, így az ügynök ezen a nyelven beszél és ezen a nyelven írja a tervet, a haladást és a bizonyítékot; (3) a sablonok (terv, javítási leírás) címsorai. A gépi olvasás viszont **nem függhet a nyelvtől**: a parancsnevek, a config kulcsai, a K-jelölés (`K1`), a fájlnevek és a fejléc kulcsai (`title`, `size`) rögzítettek, és ha a parser címsorokat keres, nyelvfüggetlen jelölőt kell kapnia (6/15) | a felhasználó a saját nyelvén dolgozik, és a nyelvváltás nem törheti el a szkripteket |
| 5.13 | **Az `adf` a worktree-ben a worktree saját függőségeként fut** (2026-12-17). A worktree a fő ág commitolt állapotából indul, ezért a `package.json`-nal az `adf`-függőség és a `.claude/skills` linkje is benne van. A `node_modules` nincs gitben, ezért a worktree-ben egyszer `pnpm install` kell; utána ott is megy a `pnpm adf …` és a skill. Feltétel: a bekötés a fő ágon commitolva legyen. A telepítést a `pnpm adf feature:start` futtatja a worktree létrehozása után (2.4); amíg nincs kész, kézzel kell (`index.html`, „Másolható parancsok”). A pre-commit hook a worktree saját `adf`-jét hívja, ha van; ha nincs telepítve, a fő mappáét, és ha az sincs, érthető hibával megáll | minden worktree a saját commitjában rögzített `adf`-et használja; a hook sosem enged át csendben semmit |

### 3.6 A Claude Code lehetőségei (kutatás, 2026-12-16)

A hivatalos dokumentáció alapján (code.claude.com, 2026-12-16). Ez lezárja a 6/4 nyitott kérdést. A belőle következő döntések: 2.8, 2.10, 2.12, 5.10, 5.11.

**Interaktív indítás** (5.10, 2.4):
- `claude "kezdő üzenet"` interaktív munkamenetet indít; a terminál az emberé (az `adf` gyerekfolyamatként indítja, örökölt stdio-val).
- Egy `/skill-név` kezdetű üzenet rögtön futtatja a skillt. Kipróbálandó, hogy a legelső, parancssorban átadott üzenetnél is működik-e (`claude "/adf-plan jegyzet-kereses"`), lásd 6/13.
- `--session-id <uuid>`: az `adf` előre megadja az azonosítót, így tudja, melyik beszélgetés melyik feature-höz tartozik, és folytatni is tudja (`--resume <uuid>`).
- `--append-system-prompt-file`: plusz kontextus a feature-ről.
- `--add-dir <az adf mappája>`: a linkelt skill fájljai valójában a projekten kívül vannak, ezért a skill a mellette lévő fájlokat csak ezzel olvashatja engedélykérés nélkül. Kipróbálva (2026-12-17), nem interaktív `claude -p` módban.
- `--resume` mellett az `--add-dir`, `--settings`, `--allowedTools`, `--disallowedTools` kapcsolókat újra meg kell adni.

**Automata (headless)** (2.8, 2.10):
- `claude -p … --output-format json`: a kimenetben `total_cost_usd` (becslés), `num_turns`, `session_id` és `subtype` (`success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`) van. Ebből lesz a költségnapló és a megállási ok.
- `--max-turns`, `--max-budget-usd`: ez utóbbi kliensoldali becslés, kissé túlléphető, és az al-ügynökök költségét is számolja.
- `--allowedTools` / `--disallowedTools`, `--permission-mode`, valamint `--permission-prompts none`.
- **A hookok és a `.claude/settings.json` tiltásai `-p` módban is lefutnak.** A `--bare` kapcsoló **tilos**, mert kikapcsolja a hookokat, a skilleket és a CLAUDE.md-t.
- Folytatásra `--resume <uuid>`, nem `--continue`.

**Előfizetés:** a `claude -p` a Max előfizetéssel működik, API-kulcs nélkül, **ha nincs beállítva `ANTHROPIC_API_KEY`**. Ha be van állítva, azt használja, és az pénzbe kerül. Ezért a `pnpm adf step:run` ellenőrzi, és figyelmeztet (2.8).

**Agent SDK:** ugyanazt tudja programozhatóan, de a doksi szerint az előfizetéses bejelentkezést harmadik fél eszközei nem ajánlhatják fel, ott az API-kulcs a javasolt út. **Ezért az `adf` a parancssori `claude`-ot hívja** (5.11).

**Skillek:** egy skill egy mappa (`.claude/skills/<név>/SKILL.md`); a `pnpm adf init` nem bemásolja, hanem linkeli: a `.claude/skills/<név>` egy relatív symlink a `node_modules/agentic-development-framework/skills/<név>` mappára. Így a skill nem avul el, a link bekerülhet a gitbe, és worktree-ben is jó helyre mutat. A frontmatterben `disable-model-invocation: true`, ha csak `/név`-vel indulhat. Plugin (skillek, hookok, parancsok egy csomagban) később, ha lesz terjesztési csatorna (8. fejezet).

**Hookok** (2.12, 2.14):
- A Stop hook exit 2-vel (vagy `{"decision":"block","reason":…}`) visszaküldi az ügynököt, indoklással.
- A `stop_hook_active` csak igen/nem érték, **a visszaküldés-számlálót az `adf`-nek kell vezetnie**. Beépített felső határ: 8 egymás utáni visszaküldés.
- PreToolUse: a `matcher` és az `if` (pl. `"if": "Bash(adf *:approve)"`) együtt szűr; a `permissions.deny` `Bash(adf *:approve)` szabály `-p` módban is érvényes. Ugyanez kell a `pnpm adf` és a `pnpm exec adf` formára is (2.14).

**A doksiban nem talált, kipróbálandó pontok** (6/12, 6/13): az interaktív kezdő `/skill`; a stdio-öröklés gyerekfolyamatként; a `!` és a TTY (kap-e a `!`-lel futtatott parancs valódi terminált).

---

## 4. Megépítendő elemek

Projektfüggetlen eszközök, amelyeket a projektprofil paraméterez.

| Elem | Feladata | Kapcsolódó döntések |
|---|---|---|
| `adf` váza és tesztkerete | TypeScript CLI (`cél:művelet` parancsok), saját tesztekkel; a `.agentic/config.json` beolvasása és a verzió ellenőrzése | 3.5 |
| `pnpm adf init` | a projekt adf-struktúrája: `.agentic/config.json`, a magyarázó doksi váza, `docs/features/` és `docs/fixes/` sablonokkal, `.claude/settings.json` tiltásokkal, hookok, CLAUDE.md adf-része, skillek, a `.worktrees/` sor a `.gitignore`-ban; meglévő projektnél hozzáfűz, nem ír felül (amit talál, megmutatja, és rákérdez) | 2.2, 5.7 |
| Skillek | `adf-plan`, `adf-step`, `adf-review` *(javaslat)*: az 1. szakasz tervírása, egy tervlépés végrehajtása, a terv- és kódátnézés kérdéslistája; a csomaggal érkeznek, a `pnpm adf init` linkeli be őket | 5.8, 1.8–1.12, 2.5–2.11, 2.20 |
| `pnpm adf feature:start` | előtte ellenőrzés (hely, névütközés), utána interaktív `claude` a tervező skillel (előre megadott munkamenet-azonosító, `--add-dir` az `adf` mappájával), a fő mappában, csak olvasva; a végén mentés: `git worktree add -b`, `pnpm install` a worktree-ben, a piszkozat átvitele a feature-mappába, első commit, a piszkozat eltávolítása a fő mappából | 1.4, 1.6, 2.4, 5.10, 5.13 |
| Környezet a 2. szakasz elején | hely foglalása (portok), a projekt `env:setup` parancsának hívása, ha még nem futott | 2.2–2.4, 5.9 |
| `pnpm adf feature:finish` | a projekt `env:teardown` parancsa, a worktree törlése, a hely felszabadítása | 2.4, 3.11, 5.9 |
| `pnpm adf status` (induló ellenőrzés) | branch → `terv.md` → a jóváhagyás érvényessége (a `terv.md` ujjlenyomata egyezik-e; ⚠️ esetben a különbség) → `haladas.md` → master-elmozdulás a merge-base óta; rövid jelentés | 2.1, 1.18 |
| `pnpm adf plan:approve <név> [megjegyzés]` | **csak ember futtatja** (az ügynöknek tiltva), **csak terminálról, mindig rákérdez** (1.17): kiírja a címet, a méretet, a K-listát és az előző jóváhagyás óta a különbséget, és csak „i” válaszra ír. Ellenőrzi, hogy a `terv.md` commitolva van és tiszta; hozzáír egy `plan` sort a `jovahagyasok.md`-hez (dátum, a `terv.md` blob-ujjlenyomata, megjegyzés), és commitolja. Újbóli jóváhagyás előtt megmutatja a különbséget az előző jóváhagyás óta (`git diff <előző ujjlenyomat> <mostani ujjlenyomat>`) | 1.13, 1.14, 1.16, 1.17 |
| `pnpm adf code:approve <név> [megjegyzés]` | **csak ember futtatja** (az ügynöknek tiltva), **csak terminálról, mindig rákérdez** (1.17): kiírja a bizonyíték összefoglalóját (K-lefedettség, tesztek, tesztőr-lista, az átnéző súlyos tételei) és a commitot, és csak „i” válaszra ír. Ellenőrzi, hogy a branch tiszta; hozzáír egy `code` sort (dátum, a HEAD commit-SHA-ja, megjegyzés), és commitolja | 3.1, 1.17 |
| `pnpm adf step:run [--auto]` | érvényes tervjóváhagyás ellenőrzése → `ANTHROPIC_API_KEY` ellenőrzése (figyelmeztetés) → lépésprompt → `claude -p --output-format json` (`--max-turns`, `--max-budget-usd`, `--session-id`; `--bare` soha) → utóellenőrzés → költségnapló a JSON-ból → megállási feltételek (a `subtype` is) | 2.5–2.10, 3.6, 4.x |
| `pnpm adf code:evidence` | *(javaslat)* elsőként rebase a friss masterre (ütközésnél megáll), utána tesztek futtatása, K-párosítás, tesztőr-lista, képernyőképek → `bizonyitek.md` | 2.17–2.19, 2.21 |
| `pnpm adf plan:review` / `pnpm adf code:review` | csak olvasó átnéző al-ügynök indítása (tervátnézés, illetve kódátnézés); újbóli tervátnézésnél csak a különbségre. A tervátnézés jelentése a beszélgetésbe és a `haladas.md`-be, a kódátnézésé a `bizonyitek.md`-be kerül; a kódátnézés kérdései között a tartós doksik frissítése is | 1.12, 1.16, 2.20, 2.22 |
| `pnpm adf feature:merge` | érvényes kódjóváhagyás ellenőrzése a 3.1 szabálya szerint (`git diff --name-status <SHA>..HEAD`: csak a saját mappa, csak `D` vagy a `jovahagyasok.md`), annak ellenőrzése, hogy a master nem mozdult el (merge-base = master HEAD; ha elmozdult, megáll), a feature-mappa törlése külön, beszédes commitban, `--no-ff` merge rebase nélkül, a bizonyítékkal | 3.1, 3.2 |
| Tesztőr szkript | tesztszám, skip/only, sírkőtábla, módosult tesztek és aranyfájlok listája | 2.15 |
| `pnpm adf release:start` | **csak ember futtatja**, csak terminálról, mindig rákérdez; a projekt parancsainak hívása sorban: `release:check`, `release:run`, `release:smoke`, hibás smoke után felajánlja a `release:rollback`-et; a hozzájuk tartozó általános szabályok; a parancsok tartalmát a projekt írja meg | 3.6, 3.12–3.17, 5.9 |
| Deploy előtti ellenőrző | az `adf` része: tiszta és zöld master, mi kerül ki; utána a projekt `release:check` parancsa | 3.7, 3.12 |
| Valós adatos smoke *(projekt)* | adatbázisos projektnél a meglévő smoke futtatása a dump másolatán | 3.8 |
| Éles smoke *(projekt: `release:smoke`)* | rövid, csak olvasó ellenőrzés | 3.9 |
| Hookok | Stop (a visszaküldés-számlálót az `adf` vezeti, 2.12), pre-commit (benne: kód csak érvényes tervjóváhagyással; melyik `adf`-et hívja: 5.13), PreToolUse (benne: `adf *:approve` és `jovahagyasok.md` tiltása); a belsejük néhány soros shell, amely az `adf`-et hívja | 2.12–2.14, 5.2 |
| `.claude/settings.json` | tiltások: `pnpm adf release:start` és a projekt élesítő parancsa, a projekt további veszélyes parancsai, `--no-verify`, titkos fájlok, `adf *:approve` (az `adf` parancsai minden hívási formában, 2.14), a `jovahagyasok.md` írása | 2.13–2.14 |
| Sablonok | feature-mappa (`terv.md` S/M/L, `haladas.md`, `jovahagyasok.md` fejléce), javítási leírás | 1.4, 1.8, 1.15 |
| Promptok | lépés-végrehajtó, tervátnéző, kódátnéző (a skillekben vagy mellettük) | 1.12, 2.5, 2.20 |
| Beállítófájl | `.agentic/config.json` a projekt repójában: a profil gépileg olvasható értékei (az egyetlen forrás), az elvárt `adf`-verzió és a projektparancsok (`env:setup`, `env:teardown`, tesztek, smoke stb.); mellette a magyarázó doksi (pl. `docs/fejlesztes/adf.md`) | 2. fejezet, 5.4, 5.9 |
| CLAUDE.md | rövid: fő szabályok, parancsok, mutató a profilra, buktatók (az adf-részt a `pnpm adf init` írja) | 2. fejezet, 3.11, 5.7 |

## 5. Formátumok *(javaslat, az implementáció előtt véglegesítendő)*

A szkriptek ezeket olvassák, ezért pontos formátum kell. A beszélgetésben korábban „📝 → ✅ a fejlécben” szerepelt; ezt a tartalomhoz kötött jóváhagyás (1.13) váltotta fel. **Az állapot nincs a fájlban leírva:** a jóváhagyási napló és a git adja, a szkript számolja ki.

**A feature-mappa:**
```
docs/features/<név>/          (javításnál docs/fixes/<név>/)
  terv.md          a „szerződés”: ezt hagyja jóvá az ember (cél, döntések, lépések, K-k, telepítés)
  haladas.md       munkanapló, az ügynök szabadon írja
  bizonyitek.md    az adf állítja elő (pnpm adf code:evidence)
  jovahagyasok.md  a jóváhagyások története, csak hozzáírni lehet (csak a pnpm adf plan:approve és a pnpm adf code:approve írja)
  kutatas.md       (L méretnél, opcionális)
```

**A `terv.md` fejléce (eldöntve, 1.18):** minimális. Ami máshonnan kiderül, nem kerül bele: a típus és a név a mappából és a branchből, az állapot és a jóváhagyás a `jovahagyasok.md`-ből és a gitből, a kiinduló master-állapot a gitből (`git merge-base master HEAD`; rebase után magától frissül).
```yaml
---
title: Keresés a jegyzetek között
size: M                   # S | M | L
---
```
A terv törzsének gépi részei (a K-feltételek és a lépések formája, lent) javaslatok maradnak; az implementáció elején, az első olvasó parancs megírásakor kell véglegesíteni őket (6/2).

**A `jovahagyasok.md` sorformátuma:** soronként egy jóváhagyás, szóközzel tagolt mezők: dátum, fajta (`plan` | `code`), előtaggal jelölt azonosító (`blob:` vagy `commit:`), szabad szöveges megjegyzés. Csak hozzáírni lehet, sort törölni vagy átírni nem.
```
2026-12-16  plan  blob:3f9a2c1  első jóváhagyás
2026-12-17  plan  blob:7d4e8b2  K4: 5 helyett 10 előzmény (a 2. lépésben derült ki)
2026-12-18  code  commit:9c8d7e6  minden K zöld, átnéző: nincs súlyos
2026-12-19  code  commit:1f2e3d4  a master elmozdult; csak a masterről bejött változás átnézve
```
- `plan` sor: a `blob:` a jóváhagyott `terv.md` tartalom-ujjlenyomata (`git hash-object terv.md`). Érvényes, ha ez az utolsó `plan` sor, és a `terv.md` mostani ujjlenyomata ugyanez. A különbség: `git diff <rögzített> <mostani>` (blobok között). Rebase nem érinti, mert az ujjlenyomat csak a tartalomtól függ.
- *(javaslat)* a `plan` sorba a megjegyzés elé tájékoztatásul egy `commit:<SHA>` mező is kerülhet (a jóváhagyáskori commit); az előtag miatt egyértelműen olvasható. Az érvényességet nem befolyásolja: ha rebase miatt elérhetetlen, a jóváhagyás érvényes marad.
- `code` sor: a `commit:` a **rebase-elt** branch akkori HEAD-je. Érvényes, ha ez az utolsó `code` sor, és a SHA óta a `git diff --name-status <SHA>..HEAD` minden sora a saját feature-mappába esik, és vagy törlés (`D`), vagy a `jovahagyasok.md` módosítása (3.1). A `pnpm adf feature:merge` ezen felül ellenőrzi, hogy a master nem mozdult el (merge-base = master HEAD); ha elmozdult, új rebase, teszt és új `code` sor kell (a példa 4. sora).
- Az állapot, amit a szkript kiír: 📝 terv (nincs `plan` sor) · ✅ jóváhagyva · ⚠️ módosítva a jóváhagyás után (a különbséggel együtt) · ✅ kód jóváhagyva · ⚠️ kód változott a jóváhagyás után.

**A gépi jelek elve (2026-12-17):** amit a szkript keres, az angol jelölő (HTML-komment), kulcs vagy nyelvfüggetlen jel (K-szám, lépésszám, emoji). A mellette látható szöveg a projekt nyelvén szól, és a szkript nem olvassa. Az értéket nem írjuk be a kommentbe is, mert két helyen lenne, és az ember csak a látható szöveget hagyja jóvá.

**A `haladas.md` bejegyzése:**
```markdown
### 2. Előzmények-végpont · ⏳
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés: <parancs> → <eredmény>
Amit érdemes tudni: …
<!-- adf:question --> 🛑 KÉRDÉS: …          ← ha van; az automata az `adf:question` jelölőre megáll
```

**K-jelölés a tesztnévben:** `<feature-név>/K<n>: <leírás>`, és merge után is megmarad; a párosító minta: `^<feature-név>/K\d+: `.

**Lépés a tervben:**
```markdown
### 1. Kereső végpont
<!-- adf:step -->
<!-- adf:covers --> Lefedi: K1–K3
<!-- adf:check --> Ellenőrzés: `<parancs>` → <várt eredmény>
<!-- adf:danger --> Veszélyes: nincs          ← veszélyes lépésnél ⚠️ és az ok; a sor kötelező, a szkript a ⚠️ jelet keresi
```
A részletes javaslat és a jelölők listája: `epites/1-szakasz-tervezes.md`.

## 6. Nyitott kérdések

1. **A beállítófájl formája.** A hely eldöntve: `.agentic/config.json` a projekt repójában, benne az elvárt `adf`-verzió is (5.4). Nyitott: a mezők pontos szerkezete, és hogy a profil md-je hogyan hivatkozik rá.
2. **A fenti formátumok véglegesítése** (5. fejezet), köztük a `jovahagyasok.md` sorformátuma (a mezők iránya eldöntve: `blob:` a tervhez, `commit:` a kódhoz; a pontos forma még véglegesítendő) és a terv törzsének gépi részei (K-feltételek, lépések). Mikor: az implementáció elején, az első olvasó parancs (pl. `pnpm adf status`) megírásakor. A fejléc eldöntve (1.18).
3. ~~**Miben készül a `feature` szkript, és hol él**~~ **(eldöntve, 2026-12-16):** központi eszköz, `adf` néven (`agentic-development-framework`), TypeScriptben, saját tesztekkel, az `agentic-development` repóban; GitHub Release-be feltöltött `.tgz`-ként terjesztve (pontosítva 2026-12-17), devDependency-ként, fejlesztés közben abszolút `link:` útvonallal (3.5).
4. ~~**Hogyan hívja az automata a Claude-ot**~~ **(eldöntve, 2026-12-16):** a parancssori `claude`-dal, nem az Agent SDK-val; automatánál `claude -p --output-format json`, `--max-turns`/`--max-budget-usd`, `--bare` nélkül, az előfizetés keretéből (`ANTHROPIC_API_KEY` nélkül); az interaktív munkameneteket is az `adf` indítja (3.6, 5.10, 5.11). A doksiban nem talált pontok: 6/12, 6/13.
5. ~~**A dump elérése**~~ **(eldöntve, 2026-12-16):** az `adf` nem tud a dumpról. A letöltése a projekt `env:setup` parancsának része (5.9), és csak a tervjóváhagyás után fut (2.4). Az eLearningnél egy szkript tölti le; a kiszolgálást (honnan, kulcspáras hozzáféréssel) és a helyi megőrzést a tulajdonos egy külön feladat keretében oldja meg (projektprofil).
6. **Értesítés az automata megállásakor:** melyik csatornán.
7. **Saját átnéző prompt vagy a beépített `/code-review`:** a javaslat a saját kérdéslista, a beépített legfeljebb kiegészítés.
8. **A `.evidence/` megőrzése:** meddig maradnak meg a képernyőképek.
9. ~~**A profil végleges helye**~~ **(eldöntve, 2026-12-16):** az értékek a `.agentic/config.json`-ba, a magyarázat egy rövid doksiba kerül, mindkettő a projekt repójában (az eLearningnél `docs/fejlesztes/adf.md`). A `projektek/<projekt>.md` csak gyűjtőhely a tervezés idejére: a `pnpm adf init` futásakor a tartalma átkerül, és innen törölhető (2. fejezet).
10. ~~**Mikor fut a `pnpm adf feature:start`?**~~ **(eldöntve, 2026-12-16):** legelöl, az 1. szakasz elején: interaktív tervezést indít a tervező skillel; a branch és a worktree csak a mentéskor, az első commit előtt jön létre; a környezet (hely, `env:setup`) csak a tervjóváhagyás után, a 2. szakasz elején (2.4).
11. ~~**Rebase a branch élete közben**~~ **(eldöntve, 2026-12-16):** a tervjóváhagyás a `terv.md` blob-ujjlenyomatához kötődik (1.13), a rebase a bizonyíték elé került (2.21), a kódjóváhagyás a rebase-elt HEAD-hez kötődik (3.1), a merge pedig rebase nélkül olvaszt be, és megáll, ha a master elmozdult (3.2). A takarítás azóta pontosítva: az élő tudás a jóváhagyás előtt kerül a tartós doksikba (2.22), a mappatörlés pedig a merge-en belül, külön commitban történik, és a 3.1 szabálya ezt megengedi.
12. **A `!` és a terminál (kipróbálandó).** Ha az ember a Claude Code-beszélgetésből `!`-lel futtatja a jóváhagyó parancsot (`! pnpm adf plan:approve …`), kap-e valódi terminált (TTY), és tud-e válaszolni a rákérdezésre (1.17)? Ha nem, a jóváhagyást egy külön terminálban kell futtatni; ez a használatot érinti (a HTML is említi).
13. **Az interaktív indítás részletei (kipróbálandó).** Működik-e a legelső, parancssorban átadott `/skill` üzenet (`claude "/adf-plan jegyzet-kereses"`), és rendben van-e a terminál öröklése, ha az `adf` gyerekfolyamatként indítja a `claude`-ot (3.6)?
14. **A tervezési piszkozat helye a fő mappában.** Javaslat: `.agentic/piszkozat/<név>/terv.md`, gitignore-ban, hogy a masteren véletlenül se kerülhessen commitba (2.4). Az implementációkor véglegesítendő.
15. ~~**Nyelvfüggetlen gépi olvasás (5.12)**~~ **(eldöntve, 2026-12-16):** a sablonokban minden gépnek és ügynöknek szóló rész **angol nyelvű HTML-komment**, amely egyszerre jelölő és utasítás, pl. `<!-- adf:acceptance — List acceptance criteria as K1, K2… in IF–THEN form; at least one "must NOT happen" per part. -->`. A látható címsor a config nyelvén szól (pl. „Kész, ha…”), a parser viszont a kommentet keresi, így a nyelvváltás semmit nem tör el. A kommentben lévő utasítás az ügynöknek is megmondja, mi kerüljön az adott részbe; minden nyelven ugyanaz, egy helyen karbantartható. A fejléc- és config-kulcsok angolok (`title`, `size`, `language`). A K-számokra és a lépésszámokra támaszkodó olvasás továbbra is előnyben van, ahol elég. A pontos jelölőlista a 2. kérdéssel együtt véglegesítendő.
16. **Javítás indítása, a fájlnevek nyelve.** Javaslatokkal együtt: `epites/1-szakasz-tervezes.md`, „Nyitott kérdések”. Az 1. építési szakasz előtt döntendő el. ~~A munkamappák helye~~ **(eldöntve, 2026-12-17):** `<projekt>/.worktrees/<név>` (2.2).

## 7. Azonnali teendők (eLearning, a munkafolyamattól függetlenül)

Az eLearning saját teendői a projekt helyi profiljában vannak (`projektek/elearning.md`), ez a fájl nincs a gitben.

## 8. Ötletek a jövőre

- **Távoli felület az automatához:** állapot, indítás és megállítás, válasz a `🛑 KÉRDÉS`-ekre, költségnapló és bizonyíték. Feltétele, hogy minden állapot fájlban legyen.
- **A dump tisztítása (sanitize),** mielőtt a fejlesztő gépére kerül.
- **Rendszeres mutációs teszt** (pl. Stryker).
- **Plugin:** a skillek, a hookok és a parancsok egy Claude Code-pluginként, egy csomagban, ha lesz hozzá terjesztési csatorna. Addig a `pnpm adf init` linkeli be a skilleket (3.6).
- **A tervek soha nem kerülnek a masterre** (a 3.2 (C) alternatívája): a feature-mappa külön branchen vagy a `.git/adf/` alatt él. Hosszú távon tisztább irány, ha a két plusz commit a feature branchen (a jóváhagyás és a mappatörlés) egyszer zavaróvá válik. Ára ma: két helyre kell írni, elvész, hogy „a branchből megtalálom a tervet”, és a `.git`-es változat nem kerül a távoli repóba.

## 9. Építési sorrend *(elfogadva, 2026-12-17; a 0. szakasz elkészült, egyelőre commit nélkül)*

Egy bekötő (0.) és négy építő szakaszban haladunk. Mindegyik végén van valami, ami már használható. Egy szakasz részletes terve külön fájlba kerül az `epites/` mappában, és kód csak a jóváhagyása után készül.

0. **A tool bekötése az eLearningbe.** Részletes terv és eredmények: `epites/0-szakasz-struktura.md`.
   - Elemek: csomagváz ebben a repóban, `link:` függőség, a linkelt `adf-plan` skill váza, a Docker-buildek próbája.
   - A végén: az eLearningből és a worktree-iből fut a `pnpm adf hello` és az `/adf-plan`, és az itteni módosítás újratelepítés nélkül érvényes.
1. **Tervezés az adf-fel.** Részletes terv: `epites/1-szakasz-tervezes.md`.
   - Elemek: `.agentic/config.json`, sablonok, az `adf-plan` skill, `pnpm adf init`, `pnpm adf feature:start`, `pnpm adf plan:approve`, `pnpm adf status`, a pre-commit hook jóváhagyás-ellenőrzése. Előtte két próba (6/12, 6/13).
   - A végén: egy ötletből jóváhagyott terv lesz, és jóváhagyott terv nélkül feature-kódot nem lehet commitolni.
2. **Építés kézi léptetéssel.**
   - Elemek: a hely foglalása, `env:setup` / `env:teardown`, `pnpm adf step:run` kézi módban a költségnaplóval, Stop hook, tesztőr, teljes pre-commit, `pnpm adf code:evidence`, `pnpm adf plan:review`, `pnpm adf code:review`, az `adf-step` és az `adf-review` skill.
   - A végén: az ügynök lépésenként megépíti a feature-t, az ember minden lépés után ránéz.
3. **Jóváhagyás és kiadás.**
   - Elemek: `pnpm adf code:approve`, `pnpm adf feature:merge`, `pnpm adf feature:finish`, `pnpm adf release:start` a `release:*` projektparancsokkal. Az eLearning oldalán: migráció-osztályozó, mentés, valós adatos smoke, a rollback javítása, egyetlen tartalomkiadó szkript.
   - A végén: a teljes út bejárható az ötlettől az élesig.
4. **Automata mód és terjesztés.**
   - Elemek: `pnpm adf step:run --auto` a kézi futások számaiból beállított kerettel, JS-re fordítás, az első GitHub Release a `.tgz` csomaggal, a projekt átállása a `link:`-ről a rögzített verziójú `.tgz` URL-re.

**Próba valódi feladaton:** az 1. szakasz végén választunk egy kicsi, de valódi eLearning-feladatot (M méret), és azt visszük végig a 2. és a 3. szakaszon.

A 7. fejezet azonnali teendői ettől függetlenek, bármikor elvégezhetők.
