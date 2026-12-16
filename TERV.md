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
3. **Végrehajtás:** a CLAUDE.md (rövid, mutat a profilra), a `.claude/settings.json` (tiltások, hookok), a skillek és az **`adf`** eszköz (agentic-development-framework; központi, TypeScriptben készül, lásd 3.5). A projektben az `adf init` építi fel ezeket.

**Egyetlen forrás minden értékhez.** Egy érték, például a tesztparancs, ne szerepeljen két helyen kézzel írva. Ez egy gépileg olvasható beállítófájl, a projekt repójában: `.agentic/config.json`. Ebből olvas az `adf`, és erre hivatkozik a profil (a formátum részletei: lásd nyitott kérdések).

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
| 1.6 | **A feature-mappa a `terv.md`-vel a branch első commitja.** Minden branchnek van mappája és terve, kivétel nélkül | a branch története maga a folyamat |
| 1.7 | **A kutatást al-ügynök végzi.** A hivatkozás név szerinti (függvény, fájl), nem sorszámos | tiszta kontextus; a sorszám elavul |
| 1.8 | **Tervsablon (M):** Cél és rögzített döntések · Mi van meg, mi hiányzik · Lépések · Kész, ha… · Nyitott kérdések · Telepítés (L). A Haladás és a Bizonyíték külön fájlban van (`haladas.md`, `bizonyitek.md`, lásd 1.4) | egységes, gépileg is olvasható |
| 1.9 | **Minden lépéshez futtatható ellenőrzés tartozik** (parancs + várt eredmény) | a „kész” bizonyítható legyen |
| 1.10 | **A „Kész, ha…” HA–AKKOR (EARS) mondatokból áll**, K-számozva, részekre bontva (végpontonként, plusz egy „teljes út” rész). A lépések K-számmal hivatkoznak rájuk („Lefedi: K1–K3”). A feltételek nincsenek bemásolva a lépésekbe | egy helyen jóváhagyható, minden K-ból teszt lesz |
| 1.11 | **Minden részhez legalább egy „mi NE történjen” feltétel** (pl. más felhasználó adata nem látszik) | ezeket felejtik ki, és gyakran biztonsági kérdések |
| 1.12 | **A tervet friss, csak olvasó al-ügynök nézi át**, rögzített kérdéslistával: léteznek-e a hivatkozott dolgok · minden döntés meg van-e hozva · minden lépéshez van-e ellenőrzés · mérhetők-e a K-k · minden K-t lefed-e egy lépés · van-e „mi ne történjen” feltétel · van-e veszélyes elem (migráció, adattörlés, élesítés). Súlyosság szerint rangsorol, stílussal nem foglalkozik, a „nincs érdemi probléma” is elfogadható | a szerző nem látja a saját hibáját; az átnéző mindig talál valamit |
| 1.13 | **1. kapu: az ember jóváhagyja a tervet, és a jóváhagyás a tartalomhoz kötődik, nem a dátumhoz.** Az `adf plan:approve <név> [megjegyzés]` egy sort ír a `jovahagyasok.md`-be: dátum, `terv`, a jóváhagyott `terv.md` **tartalom-ujjlenyomata** (git blob hash, `git hash-object terv.md`), és a megjegyzés; utána ezt commitolja. Az ujjlenyomat csak a fájl tartalmától függ, attól nem, hogy melyik commitban van, ezért **rebase után is ugyanaz marad** (a commit-SHA nem: lásd 11. nyitott kérdés, eldöntve). A napló tájékoztatásul a jóváhagyáskori commitot is rögzítheti, de ez nem része az érvényességnek: ha rebase miatt elérhetetlenné válik, a jóváhagyás attól érvényes marad. A parancs előbb ellenőrzi, hogy a `terv.md` commitolva van és tiszta. A napló csak hozzáírható, több jóváhagyás is lehet. **Érvényességi szabály:** mindig az utolsó tervjóváhagyás számít, de csak akkor, ha a `terv.md` mostani ujjlenyomata megegyezik az abban rögzítettel. Nincs tervjóváhagyás → 📝 terv; van, és a terv azóta nem változott → ✅ jóváhagyva; van, de a terv azóta változott → ⚠️ módosítva a jóváhagyás után: nem lehet továbbmenni (az automata megáll, a pre-commit nem enged kódot commitolni). Az újbóli jóváhagyásnál a szkript a különbséget mutatja meg (`git diff <rögzített ujjlenyomat> <mostani ujjlenyomat>`, ez két blob között is működik), csak azt kell elolvasni. **Az approve-ot mindig ember futtatja:** az ügynöknek minden `adf *:approve` parancs és a `jovahagyasok.md` szerkesztése tiltva van (tiltó szabály vagy hook); a beszélgetésből `! adf plan:approve <név> "megjegyzés"` formában (a `!` előtaggal az ember futtatja, nem az ügynök) | egy dátum nem mondja meg, hogy a terv azóta változott-e; hasonlat: az aláírás a szövegre vonatkozik, nem a napra (és nem a borítékra: az ujjlenyomat a szövegről készül, nem a commitról, amelyben van). A gép ezt ellenőrzi, mielőtt kódot enged írni. Ha az ügynök hagyhatná jóvá, egy célratörő ügynök a saját módosítását hagyná jóvá |
| 1.14 | **S méretnél** a rövid leírás is elég, átnézési kör nélkül, de a jóváhagyás itt is az approve paranccsal történik, amelyet az ember futtat (egy sor: `! adf plan:approve <név>`). A korábbi „szóban rábólintott” megszűnt | arányos folyamat, de minden feladat egyformán működik, és a gép S-nél is ellenőrizni tudja |
| 1.15 | **A javítási leírás négy része:** tünet · ok · helyes viselkedés (HA–AKKOR, ebből lesz a piros, majd zöld teszt) · ellenőrzés. Nagy javításnál teljes tervvé bővül | a javításnak is van nyoma és bizonyítéka |
| 1.16 | **A terv csendben nem változik.** Ha egy pont nem tartható, az ügynök megáll, a `haladas.md`-be beírja: `🛑 KÉRDÉS: …`. Menete: (1) megállás és kérdés → (2) megbeszélés után a `terv.md` módosul, ettől a jóváhagyás automatikusan érvénytelen (⚠️) → (3) az ember megnézi a különbséget, és megjegyzéssel újra jóváhagyja (`! adf plan:approve <név> "K4: 5 → 10"`) → (4) az automata megy tovább. Nagy változásnál (pl. új lépések) a független tervátnéző újra lefuttatható, csak a különbségre | ne kerüljön be jóvá nem hagyott döntés; a módosítás ténye gépileg látszik |

### 3.2 Második szakasz: implementáció, tesztek, bizonyíték

| # | Döntés | Röviden miért |
|---|---|---|
| 2.1 | **Induló ellenőrzés minden munkamenet elején, szkripttel (`adf status`):** branch → feature-mappa és `terv.md` → a jóváhagyás érvényessége (a napló utolsó tervjóváhagyása és a `terv.md` azóta változott-e; ⚠️ esetben kiírja, mi változott, pl. „A terv a 12-16-i jóváhagyás óta módosult. Változás: K4 (5 → 10).”) → `haladas.md` (melyik lépés jön) → mozdult-e a master a terv óta a hivatkozott fájlokon | rossz, jóváhagyatlan, utólag módosított vagy elavult terv ellen |
| 2.2 | **Worktree-k fix számú hellyel** (az eLearningnél 3). Helyenként saját portok és saját helyi Docker-adatbázis (Postgres), saját tesztadatbázis; a bejelentkezési szolgáltatás visszahívási címei helyenként egyszer bejegyezve | párhuzamos munka zavarás nélkül |
| 2.3 | **A worktree-adatbázis az éles napi dumpból töltődik**, és a feature végén eldobjuk. Ez egyben a mentés visszatöltési próbája is, ezért havi próba nem kell. Éles adat a fejlesztő gépére vihető (az eLearningnél engedélyezve); a tisztítás (sanitize) jövőbeli pont | gyors, elkülönült, a mentést folyamatosan teszteli |
| 2.4 | **`adf feature:start <név>` / `adf feature:finish <név>`:** branch és feature-mappa (a `terv.md` vázával), worktree, hely (portok), adatbázis a dumpból, `.env`, függőségek; a finish mindent eltakarít | egy parancs, nincs elfelejtett lépés |
| 2.5 | **Egy tervlépés egy beszélgetés.** Ha egy lépés nem fér bele, a tervben kellett volna kettébontani | munkamemória |
| 2.6 | **A Haladás a kézbesítő jegyzet, külön fájlban: `haladas.md`.** Lépésenként állapot, a futtatott ellenőrzés és az eredménye, és „Amit érdemes tudni”. Commit előtt kötelező kitölteni. Az ügynök szabadon írja; nem része a jóváhagyott tervnek | a következő beszélgetés nem emlékszik; a haladás-bejegyzés ne érvénytelenítse a jóváhagyást |
| 2.7 | **Két sikertelen javítás után megállás:** feljegyzés a `haladas.md`-be, utána új beszélgetés | körbe-körbe járás ellen |
| 2.8 | **Kapcsolható léptetés:** `adf step:run <név>` egy lépést csinál; `adf step:run <név> --auto` (Ralph-ciklus) addig megy, amíg valami meg nem állítja. Interaktívan is lehet folytatni („folytasd a tervet”) | kézi és automatikus mód ugyanazzal az eszközzel |
| 2.9 | **Az automata megáll, ha:** minden lépés kész · `🛑 KÉRDÉS:` került a `haladas.md`-be · a terv jóváhagyása érvénytelenné vált (a `terv.md` a jóváhagyás óta változott) · ugyanaz a lépés kétszer nem sikerült · a tesztek pirosak · elfogyott a keret (körök, költség) · a következő lépés veszélyes elem (migráció, adattörlés). Minden kör után a szkript maga ellenőriz: van-e új commit, frissült-e a Haladás, zöldek-e a tesztek | az automata nem hisz az ügynöknek |
| 2.10 | **Költségnapló:** körönként token és idő | valós számok a kerethez |
| 2.11 | **Előbb a teszt: piros, aztán zöld.** Mindkét kimenet feljegyezve. Vizuális változásnál képernyőkép a bizonyíték | a semmit nem ellenőrző és a kódot tükröző teszt ellen |
| 2.12 | **Stop hook:** ügynöki „kész” előtt típusellenőrzés és a gyors, érintett tesztek. Pirosnál visszaküldi az ügynököt, legfeljebb 3-szor; utána megállhat, de a Haladásba be kell írnia, mi maradt piros | túl korai „kész” ellen |
| 2.13 | **Pre-commit hook:** teljes teszt, típusellenőrzés, lint és tesztőr. Az emberre is vonatkozik. A `git commit --no-verify` tiltva van az ügynöknek. **Feature-branchen kódot csak érvényes tervjóváhagyással enged commitolni;** a feature-mappa fájljait (terv, haladás, bizonyíték, napló) jóváhagyás nélkül is | a master mindig zöld; jóvá nem hagyott vagy utólag módosított terv alapján nem kerül be kód |
| 2.14 | **Tiltások (PreToolUse/deny):** éles deploy, migráció a közös dev adatbázison, `.env`/titkos fájlok olvasása vagy írása, `git commit --no-verify`, **minden `adf *:approve` parancs** (`adf plan:approve`, `adf code:approve`) és a `jovahagyasok.md` szerkesztése. A jóváhagyási tiltás így egyetlen mintával leírható: ami `:approve`-ra végződik, az az emberé | ehhez az ügynök nem nyúlhat; az ügynök nem hagyhatja jóvá saját magát |
| 2.15 | **Tesztőr:** elbukik, ha csökkent a tesztszám, ha új `.skip`/`.only` került be, vagy ha egy teszt eltűnt és nincs a sírkőtáblában. **A meglévő tesztek módosítását nem tiltja, hanem listázza**, és az aranyfájl-változásokat is | rejtve semmi ne maradjon, de a jogos módosítás ne akadjon el |
| 2.16 | **Mutációs teszt:** később, alkalmanként, a fontos részeken | a gyengített tesztek ellen |
| 2.17 | **K-jelölés a tesztnévben:** `<feature-név>/K<n>: <leírás>`, és merge után is megmarad. A pontos formát a profil adja meg | gépi párosítás; a merge után ne ütközzenek a K-k |
| 2.18 | **A bizonyítékot szkript állítja elő** (`adf code:evidence <név>`), nem az ügynök írja. Elsőként a friss masterre rebase-el (2.21), utána fut minden más. A feature-mappa `bizonyitek.md` fájljába írja. Tartalma: K-lefedettségi tábla (teszt, piros volt-e, most), a teljes teszteredmény, a tesztőr listája, képernyőképek (mobil és asztali), az átnéző jelentése | „elhiszem, hogy kész” ellen |
| 2.19 | **A bizonyíték helye:** szövegesen a `bizonyitek.md`-ben, majd a merge commit üzenetében. A képernyőképek a nem verziózott `.evidence/<név>/` mappába kerülnek | a terv törlése után is visszakereshető |
| 2.20 | **Független kódátnézés a végén** (`adf code:review <név>`), egyszer: friss, csak olvasó al-ügynök kapja a tervet, a diffet és a bizonyítékot. Kérdései: teljesül-e pontosan minden K · erősek-e a tesztek · jogosan módosultak-e a meglévő tesztek · van-e terven kívüli változás · teljesülnek-e a „mi ne történjen” feltételek · **helyes és teljes-e a tartós doksik frissítése** (2.22). Súlyos hiba esetén vissza a 2. szakaszba, legfeljebb két körig | szem elől tévesztett hiba, terven kívüli változás ellen |
| 2.21 | **Rebase a 2. szakasz végén, a bizonyíték előtt, még a feature branchen.** Sorrend: tartós doksik frissítése (2.22) → rebase a friss masterre → teljes teszt → bizonyíték (`adf code:evidence`) → kódátnézés (`adf code:review`); így ezek már arra a kódra vonatkoznak, ami ténylegesen bekerül a masterbe. *(javaslat:)* a rebase-t maga az `adf code:evidence` végzi elsőként, nem külön lépés; ütközésnél megáll, az ügynök feloldja az ütközést, és újrafuttatja. A rebase nem viszi a kódot a masterbe, csak a feature branchet frissíti a master mostani állapotára | azt kell tesztelni, átnézni és jóváhagyni, ami a masterbe kerül; ha a jóváhagyás után jönne a rebase, egy régi masterre épülő kódot hagynánk jóvá, a masterbe pedig egy olyan változat kerülne, amelyet sem a teszt, sem az ember nem látott, és a rebase új SHA-t adna, amitől a kódjóváhagyás érvénytelenné válna; a gép nem felejti el |
| 2.22 | **Az élő tudás átvitele a jóváhagyás elé kerül.** Az ügynök a 2. szakasz végén, a rebase és a bizonyíték előtt beírja a tartós doksikba (pl. az architektúra-leírásba), ami a kész rendszerről igaz marad (pl. „a keresés a címben és a szövegben keres, 2 karaktertől”). Ez rendes commit a branchen, így átesik a teljes teszten, a kódátnézésen (külön kérdés: helyes és teljes-e) és az emberi jóváhagyáson. A merge-nél ezért már csak a feature-mappa törlése marad hátra (3.2). A korábbi „lezáró commit” (élő tudás + mappatörlés a jóváhagyás után) megszűnt | a jóváhagyás utáni új tartalom érvénytelenítené a kódjóváhagyást; így a tartós doksi is ellenőrzött szöveg lesz, nem utólagos, átnézetlen írás |

### 3.3 Harmadik szakasz: jóváhagyás és élesítés

| # | Döntés | Röviden miért |
|---|---|---|
| 3.1 | **2. kapu: kódjóváhagyás.** Sorrend: lefedettségi tábla (van-e ⚠️) → tesztváltozások → átnéző jelentése → kipróbálás a worktree-ben (saját portok, valós adatok) → migrációk. A jóváhagyást az ember az `adf code:approve <név> [megjegyzés]` paranccsal rögzíti: `kod` sor a `jovahagyasok.md`-ben, a **rebase-elt** branch utolsó commitjának (HEAD) SHA-jával (a rebase a 2.21 szerint már a bizonyíték előtt megtörtént; a kód ekkor még mindig a feature branchen van). **Érvényességi szabály:** a kódjóváhagyás érvénytelen, ha a jóváhagyott SHA óta a branchen a `docs/features/<név>/` mappán (javításnál `docs/fixes/<név>/`) kívül bármi változott, vagy ha a mappán belül bármi más történt, mint hozzáírás a `jovahagyasok.md`-hez, illetve a mappa törlése. Gépi ellenőrzés: `git diff --name-status <jóváhagyott SHA>..HEAD`; minden sornak a saját mappába kell esnie, és vagy törlés (`D`) legyen, vagy a `jovahagyasok.md` módosítása. Mappát törölve nem lehet kódot becsempészni. A felismerés: maga a jóváhagyás is commit (sort ír a naplóba), tehát a szabály sosem az volt, hogy „nem jöhet új commit”, hanem az, hogy „nem jöhet új tartalom”; ez most csak kiterjed a mappa törlésére. Röviden: **jóváhagyás után már csak a saját papírjaidat dobhatod ki.** Visszadobáskor (a gond a `haladas.md`-be kerül) a 2. szakaszba, tervszintű gondnál az 1. szakaszba megy vissza (a terv módosul → újra 1. kapu) | az ember a bizonyítékot és a teszteket nézi; a jóváhagyás arra a kódra vonatkozik, amit látott, és ez az, ami a masterbe kerül; a mappa törlése nem tartalom, ezért nem kell hozzá új jóváhagyás |
| 3.2 | **`adf feature:merge <név>`:** a kód csak itt kerül a masterbe. Ellenőrzi, hogy van érvényes kódjóváhagyás (a 3.1 szabálya szerint: a napló utolsó `kod` sora óta csak a saját mappa változott, és ott is csak a napló bővült) → ellenőrzi, hogy **a master nem mozdult el** a rebase óta (a branch merge-base-e megegyezik a master HEAD-jével). **Ha nem mozdult:** közvetlenül a beolvasztás előtt egy külön, beszédes commitban törli a feature-mappát (pl. „jegyzet-kereses: feature-mappa lezárása”) → `--no-ff` merge **rebase nélkül**, a bizonyíték összefoglalójával a merge commit üzenetében; a jóváhagyott kód változatlanul kerül a master történetébe. A mappa törlése **csak a merge parancson belül** történhet, hogy egy visszadobott munkánál ne kelljen visszahozni a mappát. Az élő tudás ekkor már a tartós doksikban van (2.22). **Ha elmozdult:** megáll ezzel: „a master elmozdult, rebase, teszt, aztán újra jóváhagyás kell” → újra `adf code:evidence` (rebase, teljes teszt, bizonyíték) → újra `! adf code:approve <név>`; ennél csak azt kell megnézni, mi jött be a masterről, a saját feature-t nem kell újra átnézni. **Elvetett alternatívák:** (B) a törlés magában a merge commitban („evil merge”): a git szokásos nézeteiben a törlés szinte láthatatlan, később nehéz rájönni, hol tűnt el a mappa; (C) a tervek soha nem kerülnek a masterre (külön branch vagy `.git/adf/`): két helyre kell írni, elvész, hogy „a branchből megtalálom a tervet”, és a `.git`-es változat nem kerül a távoli repóba (hosszú távú irányként: 8. fejezet) | a masterbe a jóváhagyott kód kerüljön, változatlanul; elmozdult master ellen; a mappatörlés külön commitban a történetben is jól látszik |
| 3.3 | **Egy feature-ben csak hozzáadó migráció lehet.** A romboló migráció mindig külön, későbbi lépés, saját branchen és saját jóváhagyással (expand/contract) | mindig legyen visszaút |
| 3.4 | **Migráció-osztályozó szkript:** listázza a függő migrációkat, és kulcsszavak alapján megjelöli a rombolókat (`DROP`, `DELETE`, `RENAME`, `ALTER … TYPE`, …) | a kézi lista átcsúszik |
| 3.5 | **Romboló migráció előtt kötelező az automatikus mentés.** Ha a mentés nem sikerül, a migráció nem indul el. Ez a közös dev adatbázisra is vonatkozik: ott csak a szkript migrálhat, mentéssel és az ember jóváhagyásával | adatvesztés ellen |
| 3.6 | **Élesítést mindig ember indít.** Az ügynöknek ez tiltva van | a legnagyobb tét |
| 3.7 | **Deploy előtti ellenőrző szkript** a dry-run előtt: tiszta és zöld-e a master · mi kerül ki · milyen migrációk jönnek (hozzáadó vagy romboló) · van-e friss mentés romboló migrációhoz · rendben van-e a tartalomkiadás sorrendje | a kézi checklist átcsúszik |
| 3.8 | **Teljes staging nincs.** Helyette a smoke az éles napi dump másolatán fut, nem üres adatbázison | a migrációk az adatokon buknak el |
| 3.9 | **Éles smoke az élesítés után:** rövid, csak olvasó Playwright-út (fő oldalak, bejelentkezés) | észrevétlen éles hiba ellen |
| 3.10 | **A rollback biztonságos**, mert csak hozzáadó migráció megy ki egy feature-rel | az expand/contract valódi célja |
| 3.11 | **Lezárás:** `adf feature:finish` · a `haladas.md` „Amit érdemes tudni” bejegyzéseiből az általános tanulságok a CLAUDE.md „buktatók” részébe kerülnek · a költségnapló átnézése | a folyamat tanul |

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
| 5.3 | **Parancsnevek `cél:művelet` formában:** `adf init` · `adf status` · `adf feature:start` · `adf plan:review` · `adf plan:approve` · `adf step:run [--auto]` · `adf code:evidence` · `adf code:review` · `adf code:approve` · `adf feature:merge` · `adf feature:finish` (részletesen: 4. fejezet) | a név megmondja, mire vonatkozik; a jóváhagyási tiltás egy mintával leírható (`adf *:approve`) |
| 5.4 | **Terjesztés:** a git-es npm registryn keresztül, verziókkal (ahogy egy másik belső SDK is). A projekt fejlesztői függőségként (devDependency) használja, rögzített verzióval; az elvárt verzió a `.agentic/config.json`-ban is szerepel. Futásidőben (prod) semmi nem függ tőle | verziózott, visszakövethető; a prod buildet nem terheli |
| 5.5 | **Fejlesztés közben** (amíg az `adf` is épül): a projekt a gyökér `package.json`-ban `link:` függőséggel, **abszolút útvonallal** hivatkozik a helyi framework-mappára, így minden módosítás azonnal él, publish és install nélkül. Csak fejlesztői megoldás: más gépen a registry-ből jövő csomag megy. A konkrét útvonal a projektprofilban | abszolút, mert a worktree-k mélyebb mappában vannak, és ott egy relatív útvonal rossz helyre mutatna |
| 5.6 | **Buktató:** a Docker-buildek, ha appenként szűrve telepítenek, a gyökér devDependency-hez nem nyúlnak; a `--frozen-lockfile` miatt a `link:` függőséggel egyszer ki kell próbálni (projektprofil) | a lockfile-ba kerülő helyi link ne törje el a buildet |
| 5.7 | **`adf init`** felépíti a projektben az adf-struktúrát: `.agentic/config.json` (kitöltendő értékekkel) · `docs/features/` és `docs/fixes/` a sablonokkal · `.claude/settings.json` a tiltásokkal (az approve parancsok, `--no-verify`, a deploy-parancs, titkos fájlok) · a hookok (Stop, pre-commit, PreToolUse) · a CLAUDE.md adf-része (rövid szabályok, mutató a projektprofilra) · a skillek. **Meglévő projektnél** (ahol már van `.claude/` vagy hook) **hozzáfűz, nem ír felül**: amit talál, megmutatja, és rákérdez | egy új projekt egy paranccsal indul; a meglévő beállítás nem vész el |
| 5.8 | **Skillek:** csomagba rakott utasításkészletek, amelyeket a Claude akkor tölt be, amikor kellenek. *(javaslat:)* `adf-plan` (tisztázás, tervírás, HA–AKKOR feltételek), `adf-step` (egy tervlépés végrehajtása, piros–zöld, haladás), `adf-review` (terv- és kódátnézés kérdéslistája). Az `adf` csomaggal érkeznek | nem hízlalják a CLAUDE.md-t, és mindig az aktuális változatuk töltődik be |

---

## 4. Megépítendő elemek

Projektfüggetlen eszközök, amelyeket a projektprofil paraméterez.

| Elem | Feladata | Kapcsolódó döntések |
|---|---|---|
| `adf` váza és tesztkerete | TypeScript CLI (`cél:művelet` parancsok), saját tesztekkel; a `.agentic/config.json` beolvasása és a verzió ellenőrzése | 3.5 |
| `adf init` | a projekt adf-struktúrája: `.agentic/config.json`, `docs/features/` és `docs/fixes/` sablonokkal, `.claude/settings.json` tiltásokkal, hookok, CLAUDE.md adf-része, skillek; meglévő projektnél hozzáfűz, nem ír felül (amit talál, megmutatja, és rákérdez) | 5.7 |
| Skillek | `adf-plan`, `adf-step`, `adf-review` *(javaslat)*: az 1. szakasz tervírása, egy tervlépés végrehajtása, a terv- és kódátnézés kérdéslistája; a csomaggal érkeznek, az `adf init` telepíti | 5.8, 1.8–1.12, 2.5–2.11, 2.20 |
| `adf feature:start` / `adf feature:finish` | branch, worktree, hely, Docker-adatbázis a dumpból, `.env`, függőségek; takarítás | 2.2–2.4, 3.11 |
| `adf feature:start` (a tervírás elején is, lásd nyitott kérdések) | a feature-mappa a `terv.md` vázával, a branch első commitja | 1.4, 1.6 |
| `adf status` (induló ellenőrzés) | branch → `terv.md` → a jóváhagyás érvényessége (a `terv.md` ujjlenyomata egyezik-e; ⚠️ esetben a különbség) → `haladas.md` → master-elmozdulás; rövid jelentés | 2.1 |
| `adf plan:approve <név> [megjegyzés]` | **csak ember futtatja** (az ügynöknek tiltva). Ellenőrzi, hogy a `terv.md` commitolva van és tiszta; hozzáír egy `terv` sort a `jovahagyasok.md`-hez (dátum, a `terv.md` blob-ujjlenyomata, megjegyzés), és commitolja. Újbóli jóváhagyás előtt megmutatja a különbséget az előző jóváhagyás óta (`git diff <előző ujjlenyomat> <mostani ujjlenyomat>`) | 1.13, 1.14, 1.16 |
| `adf code:approve <név> [megjegyzés]` | **csak ember futtatja** (az ügynöknek tiltva). Ellenőrzi, hogy a branch tiszta; hozzáír egy `kod` sort (dátum, a HEAD commit-SHA-ja, megjegyzés), és commitolja | 3.1 |
| `adf step:run [--auto]` | érvényes tervjóváhagyás ellenőrzése → lépésprompt → nem interaktív Claude (keret, körlimit) → utóellenőrzés → napló → megállási feltételek | 2.5–2.10, 4.x |
| `adf code:evidence` | *(javaslat)* elsőként rebase a friss masterre (ütközésnél megáll), utána tesztek futtatása, K-párosítás, tesztőr-lista, képernyőképek → `bizonyitek.md` | 2.17–2.19, 2.21 |
| `adf plan:review` / `adf code:review` | csak olvasó átnéző al-ügynök indítása (tervátnézés, illetve kódátnézés); újbóli tervátnézésnél csak a különbségre. A tervátnézés jelentése a beszélgetésbe és a `haladas.md`-be, a kódátnézésé a `bizonyitek.md`-be kerül; a kódátnézés kérdései között a tartós doksik frissítése is | 1.12, 1.16, 2.20, 2.22 |
| `adf feature:merge` | érvényes kódjóváhagyás ellenőrzése a 3.1 szabálya szerint (`git diff --name-status <SHA>..HEAD`: csak a saját mappa, csak `D` vagy a `jovahagyasok.md`), annak ellenőrzése, hogy a master nem mozdult el (merge-base = master HEAD; ha elmozdult, megáll), a feature-mappa törlése külön, beszédes commitban, `--no-ff` merge rebase nélkül, a bizonyítékkal | 3.1, 3.2 |
| Tesztőr szkript | tesztszám, skip/only, sírkőtábla, módosult tesztek és aranyfájlok listája | 2.15 |
| Migráció-osztályozó + automatikus mentés | függő migrációk, romboló jelölés, mentés romboló migráció előtt | 3.3–3.5 |
| Deploy előtti ellenőrző | a 3.7 pontjai, utána a projekt saját dry-runja | 3.7 |
| Valós adatos smoke | a meglévő smoke futtatása a dump másolatán | 3.8 |
| Éles smoke | csak olvasó Playwright-út | 3.9 |
| Hookok | Stop (visszaküldés-számlálóval), pre-commit (benne: kód csak érvényes tervjóváhagyással), PreToolUse (benne: `adf *:approve` és `jovahagyasok.md` tiltása); a belsejük néhány soros shell, amely az `adf`-et hívja | 2.12–2.14, 5.2 |
| `.claude/settings.json` | tiltások: éles deploy, közös dev migráció, `--no-verify`, titkos fájlok, `adf *:approve`, a `jovahagyasok.md` írása | 2.13–2.14 |
| Sablonok | feature-mappa (`terv.md` S/M/L, `haladas.md`, `jovahagyasok.md` fejléce), javítási leírás | 1.4, 1.8, 1.15 |
| Promptok | lépés-végrehajtó, tervátnéző, kódátnéző (a skillekben vagy mellettük) | 1.12, 2.5, 2.20 |
| Beállítófájl | `.agentic/config.json` a projekt repójában: a profil gépileg olvasható értékei (az egyetlen forrás) és az elvárt `adf`-verzió | 2. fejezet, 5.4 |
| CLAUDE.md | rövid: fő szabályok, parancsok, mutató a profilra, buktatók (az adf-részt az `adf init` írja) | 2. fejezet, 3.11, 5.7 |

## 5. Formátumok *(javaslat, az implementáció előtt véglegesítendő)*

A szkriptek ezeket olvassák, ezért pontos formátum kell. A beszélgetésben korábban „📝 → ✅ a fejlécben” szerepelt; ezt a tartalomhoz kötött jóváhagyás (1.13) váltotta fel. **Az állapot nincs a fájlban leírva:** a jóváhagyási napló és a git adja, a szkript számolja ki.

**A feature-mappa:**
```
docs/features/<név>/          (javításnál docs/fixes/<név>/)
  terv.md          a „szerződés”: ezt hagyja jóvá az ember (cél, döntések, lépések, K-k, telepítés)
  haladas.md       munkanapló, az ügynök szabadon írja
  bizonyitek.md    az adf állítja elő (adf code:evidence)
  jovahagyasok.md  a jóváhagyások története, csak hozzáírni lehet (csak az adf plan:approve és az adf code:approve írja)
  kutatas.md       (L méretnél, opcionális)
```

**A `terv.md` fejléce:** nincs benne állapot és jóváhagyási dátum.
```yaml
---
tipus: feature            # feature | fix
nev: jegyzet-kereses      # = a branch neve az előtag nélkül = a mappa neve
meret: M                  # S | M | L
master: 1a2b3c4           # a master SHA-ja a terv írásakor (az induló ellenőrzés ehhez méri a master elmozdulását)
---
```

**A `jovahagyasok.md` sorformátuma:** soronként egy jóváhagyás, szóközzel tagolt mezők: dátum, fajta (`terv` | `kod`), előtaggal jelölt azonosító (`blob:` vagy `commit:`), szabad szöveges megjegyzés. Csak hozzáírni lehet, sort törölni vagy átírni nem.
```
2026-12-16  terv  blob:3f9a2c1  első jóváhagyás
2026-12-17  terv  blob:7d4e8b2  K4: 5 helyett 10 előzmény (a 2. lépésben derült ki)
2026-12-18  kod   commit:9c8d7e6  minden K zöld, átnéző: nincs súlyos
2026-12-19  kod   commit:1f2e3d4  a master elmozdult; csak a masterről bejött változás átnézve
```
- `terv` sor: a `blob:` a jóváhagyott `terv.md` tartalom-ujjlenyomata (`git hash-object terv.md`). Érvényes, ha ez az utolsó `terv` sor, és a `terv.md` mostani ujjlenyomata ugyanez. A különbség: `git diff <rögzített> <mostani>` (blobok között). Rebase nem érinti, mert az ujjlenyomat csak a tartalomtól függ.
- *(javaslat)* a `terv` sorba a megjegyzés elé tájékoztatásul egy `commit:<SHA>` mező is kerülhet (a jóváhagyáskori commit); az előtag miatt egyértelműen olvasható. Az érvényességet nem befolyásolja: ha rebase miatt elérhetetlen, a jóváhagyás érvényes marad.
- `kod` sor: a `commit:` a **rebase-elt** branch akkori HEAD-je. Érvényes, ha ez az utolsó `kod` sor, és a SHA óta a `git diff --name-status <SHA>..HEAD` minden sora a saját feature-mappába esik, és vagy törlés (`D`), vagy a `jovahagyasok.md` módosítása (3.1). Az `adf feature:merge` ezen felül ellenőrzi, hogy a master nem mozdult el (merge-base = master HEAD); ha elmozdult, új rebase, teszt és új `kod` sor kell (a példa 4. sora).
- Az állapot, amit a szkript kiír: 📝 terv (nincs `terv` sor) · ✅ jóváhagyva · ⚠️ módosítva a jóváhagyás után (a különbséggel együtt) · ✅ kód jóváhagyva · ⚠️ kód változott a jóváhagyás után.

**A `haladas.md` bejegyzése:**
```markdown
### 2. lépés: előzmények-végpont · ⏳ folyamatban   (⏳ | ✅ | 🛑)
Ellenőrzés: <parancs> → <eredmény>
Amit érdemes tudni: …
🛑 KÉRDÉS: …          ← ha van; az automata erre megáll
```

**K-jelölés a tesztnévben:** `<feature-név>/K<n>: <leírás>`, és merge után is megmarad; a párosító minta: `^<feature-név>/K\d+: `.

**Lépés a tervben:** `N. <cím>. Lefedi: K1–K3. Ellenőrzés: <parancs> → <várt eredmény>. Veszélyes: igen/nem`.

## 6. Nyitott kérdések

1. **A beállítófájl formája.** A hely eldöntve: `.agentic/config.json` a projekt repójában, benne az elvárt `adf`-verzió is (5.4). Nyitott: a mezők pontos szerkezete, és hogy a profil md-je hogyan hivatkozik rá.
2. **A fenti formátumok véglegesítése** (5. fejezet), köztük a `jovahagyasok.md` sorformátuma (a mezők iránya eldöntve: `blob:` a tervhez, `commit:` a kódhoz; a pontos forma még véglegesítendő).
3. ~~**Miben készül a `feature` szkript, és hol él**~~ **(eldöntve, 2026-12-16):** központi eszköz, `adf` néven (`agentic-development-framework`), TypeScriptben, saját tesztekkel, az `agentic-development` repóban; git-es npm registryn terjesztve, devDependency-ként, fejlesztés közben abszolút `link:` útvonallal (3.5).
4. **Hogyan hívja az automata a Claude-ot:** nem interaktív `claude -p`, `--max-turns`/`--max-budget-usd`, a saját előfizetés keretéből. A pontos kapcsolókat ellenőrizni kell.
5. **A dump elérése:** honnan és hogyan húzza le az `adf feature:start` (ssh/scp), és mennyi ideig őrizzük helyben.
6. **Értesítés az automata megállásakor:** melyik csatornán.
7. **Saját átnéző prompt vagy a beépített `/code-review`:** a javaslat a saját kérdéslista, a beépített legfeljebb kiegészítés.
8. **A `.evidence/` megőrzése:** meddig maradnak meg a képernyőképek.
9. **A profil végleges helye az eLearningnél** (javaslat: `docs/fejlesztes/munkafolyamat.md`), és hogy mi marad az `agentic-development/projektek/` alatt (javaslat: csak hivatkozás).
10. **Mikor fut az `adf feature:start`?** Javaslat: már az 1. szakasz 4. lépésében (tervírás), mert a feature-mappa a `terv.md`-vel a branch első commitja; így a worktree és az adatbázis már a tervírásnál létrejön. Kérdés: kell-e egy könnyű változat (csak branch és mappa), és a worktree meg az adatbázis csak a 2. szakasz elején jöjjön létre (pl. `adf feature:start <név>` könnyű, `adf feature:start <név> --hely` vagy az `adf status` első futása foglal helyet)?
11. ~~**Rebase a branch élete közben**~~ **(eldöntve, 2026-12-16):** a tervjóváhagyás a `terv.md` blob-ujjlenyomatához kötődik (1.13), a rebase a bizonyíték elé került (2.21), a kódjóváhagyás a rebase-elt HEAD-hez kötődik (3.1), a merge pedig rebase nélkül olvaszt be, és megáll, ha a master elmozdult (3.2). A takarítás azóta pontosítva: az élő tudás a jóváhagyás előtt kerül a tartós doksikba (2.22), a mappatörlés pedig a merge-en belül, külön commitban történik, és a 3.1 szabálya ezt megengedi.

## 7. Azonnali teendők (eLearning, a munkafolyamattól függetlenül)

Az eLearning saját teendői a projekt helyi profiljában vannak (`projektek/elearning.md`), ez a fájl nincs a gitben.

## 8. Ötletek a jövőre

- **Távoli felület az automatához:** állapot, indítás és megállítás, válasz a `🛑 KÉRDÉS`-ekre, költségnapló és bizonyíték. Feltétele, hogy minden állapot fájlban legyen.
- **A dump tisztítása (sanitize),** mielőtt a fejlesztő gépére kerül.
- **Rendszeres mutációs teszt** (pl. Stryker).
- **A tervek soha nem kerülnek a masterre** (a 3.2 (C) alternatívája): a feature-mappa külön branchen vagy a `.git/adf/` alatt él. Hosszú távon tisztább irány, ha a két plusz commit a feature branchen (a jóváhagyás és a mappatörlés) egyszer zavaróvá válik. Ára ma: két helyre kell írni, elvész, hogy „a branchből megtalálom a tervet”, és a `.git`-es változat nem kerül a távoli repóba.

## 9. Építési sorrend *(vázlat, megbeszélendő)*

Ez még nem volt megbeszélve, csak kiindulópontnak szánt vázlat:

1. Azonnali teendők (7. fejezet).
2. Az `adf` váza TypeScriptben, a tesztkerettel, és a projektben a `link:` függőség (abszolút útvonal); egyszer kipróbálni a Docker-buildekkel (5.6).
3. Sablonok, formátumok, a `.agentic/config.json`. Erre épül minden parancs.
4. `adf init`: CLAUDE.md adf-része, `.claude/settings.json` tiltásokkal, pre-commit hook (hozzáfűzéssel a meglévőkhöz). Kicsi munka, de rögtön véd.
5. `adf feature:start` / `adf feature:finish` / `adf status` worktree-vel és Docker-adatbázissal, és mellé az `adf plan:approve` a jóváhagyási naplóval (a pre-commit jóváhagyás-ellenőrzése erre épül).
6. Tesztőr és Stop hook.
7. Skillek (`adf-plan`, `adf-step`, `adf-review`), `adf plan:review` és `adf code:review`, `adf code:evidence`.
8. `adf step:run` kézi módban, mellette a költségnapló.
9. Migráció-osztályozó, automatikus mentés, deploy előtti ellenőrző, valós adatos smoke.
10. `adf code:approve` és `adf feature:merge` (a 3.1 szabályának gépi ellenőrzésével).
11. `adf step:run --auto`, amikor már vannak valós számok a kerethez.
12. Első kiadás a registryre; a projekt átáll a `link:`-ről a rögzített verzióra.

Az első feature, amelyen az egészet kipróbáljuk, legyen egy kis, valódi M méretű feladat.
