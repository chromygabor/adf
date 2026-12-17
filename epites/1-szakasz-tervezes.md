# 1. építési szakasz: tervezés az adf-fel

**Állapot:** terv, jóváhagyásra vár. Az építés még nem indult el (2026-12-17). Az előzménye, a `0-szakasz-struktura.md` elkészült: a csomagváz és az eLearning-bekötés megvan, egyelőre commit nélkül.

Ez a fájl azt írja le, hogyan készül el az `adf` első, már használható része. A döntések a `TERV.md`-ben vannak, a zárójeles számok oda mutatnak (pl. 1.13). Ha a kettő eltér, a `TERV.md` az irányadó.

## Cél

A szakasz végén ezt lehet majd csinálni:

1. Van egy ötleted. Beírod: `pnpm adf feature:start jegyzet-kereses`.
2. Elindul egy beszélgetés a Claude-dal, amely már tudja, hogy tervezni kell. Egyesével kérdez, és megírja a tervet.
3. Amikor kész, az `adf` létrehozza a feature branchet egy külön munkamappában (worktree), és oda menti a tervet.
4. Elolvasod a tervet, és beírod: `pnpm adf plan:approve jegyzet-kereses`. Az `adf` megmutatja a lényeget, megkérdezi, hogy jóváhagyod-e, és felírja a naplóba.
5. Ha valaki jóváhagyott terv nélkül próbál kódot commitolni a feature branchre, a git megállítja.

**Ami még nem része ennek a szakasznak:** a munkakörnyezet (Docker, adatbázis, portok, `.env`), a lépések végrehajtása, a tesztek futtatása, a bizonyíték, a kódjóváhagyás és a kiadás. Ezek a 2. és a 3. szakaszban jönnek. A függőségek telepítése (`pnpm install`) a friss munkamappában viszont már ennek a szakasznak a része, mert enélkül ott az `adf` sem fut (5.13).

## Előbb két próba

Két dolgot a dokumentációból nem tudtunk eldönteni. Mindkettő befolyásolja a tervet, ezért ezekkel kezdünk. Eldobható kis szkriptek kellenek hozzájuk, nem az igazi `adf`.

### A) Betöltődik-e a tervező skill magától? (6/13)

- **Mit próbálunk:** egy kis program elindítja a `claude "/proba-skill valami"` parancsot úgy, ahogy majd az `adf` fogja, vagyis gyerekfolyamatként, a te terminálodban.
- **Akkor jó, ha:** a beszélgetés rögtön a skill szerint indul, rendesen tudsz gépelni, és kilépés után a kis program folytatni tudja a dolgát.
- **Ha nem működik:** a skill utasításait az `adf` a `--append-system-prompt-file` kapcsolóval adja át, és egy sima kezdő üzenetet küld.

### B) Működik-e a jóváhagyás a beszélgetésből, `!` jellel? (6/12)

- **Mit próbálunk:** egy kis program megnézi, valódi terminált kapott-e, és feltesz egy i/n kérdést. Ezt te indítod el egy Claude-beszélgetésből, `!` jellel.
- **Akkor jó, ha:** a kérdés megjelenik, és válaszolni tudsz rá.
- **Ha nem működik:** a jóváhagyás egy külön terminálablakban történik. Biztonsági szempontból ez ugyanolyan jó, csak egy ablakváltással több. A rákérdezést emiatt nem lazítjuk fel.

### C) Mellé egy rövid ellenőrzés: mit fog meg a tiltó szabály?

A jóváhagyás tiltására eddig a `Bash(adf *:approve)` mintát írtuk. Gyanús, hogy ez csak akkor illeszkedik, ha a parancs itt véget is ér, és az `adf plan:approve jegyzet-kereses` már átcsúszik rajta. Ha így van, kell mellé egy második minta is: `Bash(adf *:approve *)`.

A parancsot ráadásul `pnpm adf …` formában hívjuk, ezért a mintáknak a `pnpm adf` és a `pnpm exec adf` formát is meg kell fogniuk, például `Bash(pnpm adf *:approve *)`. Mindhárom formát külön kipróbáljuk, egy ártalmatlan, hasonló nevű próbaparanccsal.

## A formátumok, amelyeket itt rögzítünk

Az első olvasó parancs előtt el kell dönteni, pontosan mit keres a szkript a fájlokban (6/1, 6/2). Az alábbiak javaslatok, a terv jóváhagyásával válnak véglegessé.

### A beállítófájl: `.agentic/config.json`

Az első változat csak azt tartalmazza, amit ez a szakasz használ. A többi mező akkor kerül bele, amikor az azt olvasó parancs elkészül.

```json
{
  "adfVersion": "0.1.0",
  "language": "hu",
  "mainBranch": "master",
  "model": "opus",
  "worktreeDir": ".worktrees"
}
```

- `adfVersion`: az elvárt verzió. Ha más van telepítve, az `adf` szól.
- `language`: ezen a nyelven beszél az `adf` és a Claude, és ilyen nyelvűek a sablonok címsorai.
- `mainBranch`: a fő ág neve, mert nem minden projektben `master`.
- `model`: az alapmodell a beszélgetésekhez.
- `worktreeDir`: ide kerülnek a munkamappák, a projekt gyökeréhez képest (`<projekt>/.worktrees/<név>`). Korábban a repón kívüli helyet javasoltuk, hogy a keresők és a tesztfuttatók ne találják meg kétszer ugyanazt a kódot. Ezt a repón belül két dologgal kezeljük:
  - **Gitignore:** a `.worktrees/` benne van a projekt `.gitignore`-jában, ezért a git és a gitignore-t figyelő eszközök nem látják.
  - **Az eszközök csomagonként indulnak,** vagy kizárják a `.worktrees/` mappát. A gitignore-t ugyanis nem mindegyik veszi figyelembe. Az eLearningben kipróbáltuk (2026-12-17): a mai tesztek, a lint, a typecheck és a saját ellenőrzők worktree mellett is ugyanazt adják, mert csomagonként futnak, vagy csak megadott mappákat, illetve a git által látott fájlokat nézik. A projekt gyökeréből, beállítás nélkül indított vitest viszont minden tesztet kétszer talál meg.

### A terv: `terv.md`

A látható szöveg a projekt nyelvén van, a szkript csak az angol jelölőket és a számokat keresi.

```markdown
---
title: Keresés a jegyzetek között
size: M
---

## Cél és rögzített döntések
<!-- adf:goal — State the goal in 2–3 sentences, then list every decision made with the user. -->

## Mi van meg, mi hiányzik
<!-- adf:context — Refer to code by name (file, function), never by line number. -->

## Lépések
<!-- adf:steps — Each step must fit in one conversation. -->

### 1. Kereső végpont
<!-- adf:step -->
<!-- adf:covers --> Lefedi: K1–K3
<!-- adf:check --> Ellenőrzés: `<parancs>` → minden zöld
<!-- adf:danger --> Veszélyes: nincs

## Kész, ha…
<!-- adf:acceptance — List acceptance criteria as K1, K2… in IF–THEN form; at least one "must NOT happen" per part. -->

- **K1:** HA a felhasználó legalább 2 karaktert ír be, AKKOR megjelennek a találatok.

## Nyitott kérdések
<!-- adf:open-questions — Must be empty before approval. -->
```

- L méretnél egy Telepítés rész is kell (`adf:rollout`).
- S méretnél elég a cél, a „Kész, ha…” és egyetlen lépés.
- A javítási leírás (`docs/fixes/`) részei: tünet (`adf:symptom`), ok (`adf:cause`), helyes viselkedés (`adf:acceptance`), ellenőrzés (`adf:check`).
- Veszélyes lépésnél a sorban ⚠️ és az ok áll. A sor mindig kötelező, hogy a hiánya ne tűnjön „nem veszélyesnek”.

### A jóváhagyási napló: `jovahagyasok.md`

Soronként egy jóváhagyás: dátum, fajta (`plan` vagy `code`), ujjlenyomat, megjegyzés.

```
2026-12-16  plan  blob:<teljes ujjlenyomat>  első jóváhagyás
```

Az ujjlenyomatot teljes hosszában írjuk le. A rövidített változat egy nagyobb repóban később többértelművé válhat.

## Lépések

### 1. Az eszköz váza

A TypeScript-projekt, a tesztkeret és a `pnpm adf --version` a 0. szakaszban elkészült. Erre épülve működik majd a `pnpm adf --help`, az `adf` beolvassa a configot, és érthető hibát ír, ha hiányzik vagy rossz. Az üzenetek az elejétől külön nyelvi fájlban vannak (magyar és angol), mert utólag kiszedni őket sokkal több munka.

- **Lefedi:** K1, K2
- **Ellenőrzés:** az `adf` saját tesztjei zöldek.

### 2. A tervfájl és a napló olvasása

Ez a rész olvassa ki a tervből a címet, a méretet, a K-listát és a lépéseket, a naplóból az utolsó jóváhagyást, és ebből kiszámolja az állapotot: 📝 terv, ✅ jóváhagyva, ⚠️ jóváhagyás után módosult. Minden további parancs erre épül, ezért kapja a legtöbb tesztet: hiányzó rész, kétszer szereplő K-szám, olyan lépés, amely nem létező K-ra hivatkozik.

- **Lefedi:** K3, K4, K5
- **Ellenőrzés:** tesztek magyar és angol mintatervvel is, ugyanazzal az eredménnyel.

### 3. `pnpm adf init`

Egy projektben létrehozza a configot, a `docs/features/` és a `docs/fixes/` mappát, a tiltásokat a `.claude/settings.json`-ban, a pre-commit hookot, a CLAUDE.md adf-részét, az `adf-plan` skill linkjét (nem másolatot), és két sort a `.gitignore`-ban: a piszkozatmappáét és a `.worktrees/`-t (csak ha még nincsenek benne). Ha az `adf` helyi `link:`-kel van bekötve, az `excludeLinksFromLockfile: true` beállítást is felveszi. Előtte egyetlen kézi lépés kell: az `adf` felvétele fejlesztői függőségként (5.7). Meglévő fájlnál megmutatja, mit tenne hozzá, és rákérdez (5.7). Ha kétszer futtatod, másodszorra nem változtat semmit.

- **Lefedi:** K6, K7
- **Ellenőrzés:** tesztek egy üres és egy már beállított próbaprojekten.

### 4. A tervező skill és a `pnpm adf feature:start`

A skill (`adf-plan`) tartalmazza a tervezés menetét: kérdezés egyesével, méret, kutatás al-ügynökkel, terv a sablon szerint, végül átnézés egy friss al-ügynökkel (1.1–1.12). Külön `pnpm adf plan:review` parancs ebben a szakaszban még nincs, az átnézést a skill indítja.

A parancs három részből áll (2.4):

1. **Előtte:** megnézi, hogy a fő mappában vagyunk-e, és szabad-e a név.
2. **Közben:** elindítja a beszélgetést. A `claude`-nak `--add-dir`-rel átadja az `adf` saját mappáját, mert a linkelt skill csak így olvashatja engedélykérés nélkül a mellette lévő fájlokat (a 0. szakasz próbája). A terv piszkozata a `.agentic/piszkozat/<név>/terv.md` fájlba kerül, amelyet a git nem lát (6/14).
3. **Utána:** ellenőrzi a tervet, és megkérdezi, mentheti-e. Ha igen, létrehozza a munkamappát és a branchet, lefuttatja benne a `pnpm install`-t, átteszi a tervet, commitolja, majd törli a piszkozatot. Ha nem, a piszkozat megmarad, és ugyanezzel a paranccsal folytatható.

- **Lefedi:** K8, K9, K10, K11, K21
- **Ellenőrzés:** tesztek egy próbarepón, a Claude helyén egy ál-programmal, amely csak kiír egy kész tervet; utána egy valódi beszélgetés kézzel.

### 5. `pnpm adf plan:approve` és `pnpm adf status`

A `plan:approve` megkeresi a feature munkamappáját, bárhonnan indítod is. Ellenőrzi, hogy a terv commitolva van, és nincs benne nyitott kérdés. Kiírja a címet, a méretet, a K-listát, a veszélyes lépéseket, és ha volt korábbi jóváhagyás, a változást az óta. Igen válaszra beírja a sort a naplóba, és commitolja. Ha a parancs nem valódi terminálból indul, nem fut le (1.17).

A `pnpm adf status` megmutatja, melyik feature hol tart.

- **Lefedi:** K12, K13, K14, K15
- **Ellenőrzés:** tesztek, köztük egy olyan, amely csövön át próbál „igen”-t beküldeni, és ennek el kell buknia.

### 6. A pre-commit hook

Feature vagy fix branchen csak akkor engedi át a kódot, ha a terv jóváhagyása érvényes. A feature saját mappájának fájljai jóváhagyás nélkül is commitolhatók, különben magát a tervet sem lehetne elmenteni. A tesztek futtatása a 2. szakaszban kerül a hookba, mert ahhoz már kell a munkakörnyezet. A hook a munkamappa saját `adf`-jét hívja; hogy mi történik, ha az hiányzik, azt a „Buktatók” 1. pontja írja le.

- **Lefedi:** K16, K17, K18
- **Ellenőrzés:** tesztek egy próbarepón, valódi `git commit` parancsokkal.

### 7. Bekötés az eLearningbe és kipróbálás

A `link:` függőség és a Docker-próba a 0. szakaszban elkészült. Itt lefut az eLearningen a `pnpm adf init`, és az eLearning megkapja a saját tiltását a valódi élesítő parancsra (`pnpm app:deploy pelda-prod`). A felhasználói beállításban lévő `./deploy.js`-tiltás egy másik projekté (CoinAI), ahhoz nem nyúlunk. Utána egy kicsi, valódi feladatot végigviszünk a tervezéstől a jóváhagyásig. Ez a feladat megy majd tovább a 2. szakaszba.

- **Lefedi:** K19 (a K20-at a 0. szakasz már teljesítette)
- **Ellenőrzés:** a próbafeladat terve jóváhagyva áll a saját branchén.
- **Veszélyes:** nem, mert élesbe semmi nem kerül. Az eLearning repót viszont módosítja, ezért külön szólok előtte.

## Kész, ha…

**Az eszköz váza**
- **K1:** HA a projektben nincs config, AKKOR az `adf` érthetően megmondja, hogy a `pnpm adf init`-et kell futtatni.
- **K2:** HA a config nyelve `hu`, AKKOR minden üzenet magyar és a kérdés i/n; HA `en`, AKKOR angol és y/n.

**A terv és a napló olvasása**
- **K3:** HA ugyanaz a terv magyar vagy angol címsorokkal van megírva, AKKOR az `adf` ugyanazt olvassa ki belőle.
- **K4:** HA a terv a jóváhagyás óta egyetlen karakterben is változott, AKKOR az állapot ⚠️, nem ✅.
- **K5:** HA egy K-számot egyetlen lépés sem fed le, vagy egy lépésből hiányzik a „Veszélyes” sor, AKKOR az `adf` megnevezi a hibát, és NEM tekinti késznek a tervet.

**`pnpm adf init`**
- **K6:** HA a projektben már van `.claude/settings.json` vagy pre-commit hook, AKKOR a meglévő tartalom NEM vész el.
- **K7:** HA a `pnpm adf init` másodszor is lefut, AKKOR semmi nem változik.

**`pnpm adf feature:start`**
- **K8:** HA a tervezés végén a mentést választom, AKKOR a terv a saját branchén, a saját munkamappájában, az első commitban van.
- **K9:** HA a tervezés közben kilépek, AKKOR NEM jön létre branch, és a piszkozat megmarad.
- **K10:** HA a fő mappában vannak félkész, nem commitolt munkáim, AKKOR azok NEM változnak, és NEM kerülnek a feature branchre.
- **K11:** HA a név már foglalt, AKKOR az `adf` szól, és NEM ír felül semmit.
- **K21:** HA a munkamappa létrejött, AKKOR a függőségek telepítve vannak benne, és a `pnpm adf --version` ott is lefut.

**`pnpm adf plan:approve` és `pnpm adf status`**
- **K12:** HA igennel válaszolok, AKKOR a naplóba egy új sor kerül, commitolva, és az állapot ✅.
- **K13:** HA nemmel válaszolok, vagy a parancs nem terminálból indul, AKKOR a napló NEM változik.
- **K14:** HA a terv korábban már jóvá volt hagyva, AKKOR a parancs csak a különbséget mutatja meg a jóváhagyás előtt.
- **K15:** HA az ügynök próbálja futtatni a jóváhagyást vagy szerkeszteni a naplót, AKKOR a tiltás megállítja.

**A pre-commit hook**
- **K16:** HA nincs érvényes tervjóváhagyás, AKKOR feature branchen kódot NEM lehet commitolni.
- **K17:** HA csak a feature saját mappája változott, AKKOR a commit jóváhagyás nélkül is átmegy.
- **K18:** HA a fő ágon commitolok, AKKOR a hook ebben a szakaszban NEM akadályoz.

**Teljes út**
- **K19:** HA egy valódi eLearning-feladatot végigviszek, AKKOR az ötletből jóváhagyott terv lesz, kézi git-parancs nélkül.
- **K20:** HA az `adf` függőségként bekerül, AKKOR az eLearning Docker-buildje továbbra is sikeres. *(Teljesült a 0. szakaszban.)*

## Buktatók, amelyekre előre figyelünk

1. **A friss munkamappában még nincs telepített `adf`.** A munkamappa a fő ág commitolt állapotából indul, ezért a `package.json`-ban ott az `adf`-függőség, és a skill linkje is megvan. A `node_modules` viszont nincs gitben. A pre-commit hook már a terv első mentésekor lefut, és az `adf`-et hívja. **Megoldás (eldöntve, 5.13):** a `pnpm adf feature:start` a munkamappa létrehozása után, még az első commit előtt lefuttatja benne a `pnpm install`-t. Amíg a parancs nincs kész, ezt kézzel kell megtenni. A hook a munkamappa saját `adf`-jét hívja, ha van. Ha nincs telepítve, a fő mappáét, és ha az sincs, érthető hibával megáll, és nem enged át csendben semmit. A fő mappa `adf`-jének hívási módja az építéskor dől el: a csupasz `adf` a hookból sem érhető el. Arra is figyelni kell, hogy a pnpm 12.14 a `pnpm adf` hívásakor a hiányzó telepítést magától pótolja, ezért a hook ne ezzel nézze meg, telepítve van-e.
2. **A tervezés a fő mappában fut, „csak olvasva”, de a piszkozatot írnia kell.** Ezért az ügynök csak a piszkozatmappába írhat. A végén az `adf` összeveti a fő mappa előtte és utána lévő állapotát, és szól, ha más is változott. Azért összevetés kell, mert a fő mappában már eleve lehetnek a saját félkész munkáid.
3. **Az `adf` bekötését és a `pnpm adf init` eredményét a masterbe kell commitolni az első feature előtt.** A munkamappák a masterből készülnek, tehát ami ott nincs benne, azt nem kapják meg. A `pnpm adf feature:start` ezt ellenőrzi.

## Nyitott kérdések

Ezekben az építés előtt kell dönteni. Mindegyikhez van javaslat; ami már eldőlt, át van húzva.

1. **Hogyan indul egy javítás?** Eddig csak a `pnpm adf feature:start` nevet rögzítettük, a javításhoz nem volt parancs. *Javaslat:* `pnpm adf fix:start <név>`, ugyanazzal a menettel, de a javítási sablonnal és a `fix/<név>` branchcsel.
2. **A fájlnevek maradjanak magyarok?** A `terv.md`, `haladas.md`, `bizonyitek.md` és `jovahagyasok.md` minden projektben rögzített név, egy angol projektben is. A gépi jelek viszont már angolok. *Javaslat:* legyenek ezek is angolok (`plan.md`, `progress.md`, `evidence.md`, `approvals.md`), és a piszkozatmappa is (`.agentic/drafts/`). Most ingyen van, kód után már átállás kell hozzá.
3. ~~**Hová kerüljenek a munkamappák?**~~ **(eldöntve, 2026-12-17):** a projekt mappájába, `.worktrees/<név>` alá, pl. `~/Development/eLearning/.worktrees/<név>`. A részletek a config `worktreeDir` mezőjénél.
