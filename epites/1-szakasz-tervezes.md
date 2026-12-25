# 1. építési szakasz: tervezés az adf-fel

**Állapot:** a 0. kör megépült, a valódi próbája hátravan (2026-12-17; részletek: „A 0. kör állapota”). A 0. kör részletesen meg van tervezve, a többi körnek csak a célja és az eldöntendő kérdései szerepelnek itt. Az előzménye, a `0-szakasz-struktura.md` elkészült és commitolva van (itt a masteren: `6b96832`; az eLearningben az `adf-development` branchen: `08dd4ef`).

Ez a fájl azt írja le, hogyan készül el az `adf` első, már használható része. A döntések a `TERV.md`-ben vannak, a zárójeles számok oda mutatnak (pl. 1.13). Ha a kettő eltér, a `TERV.md` az irányadó.

## Cél

A szakasz végén ezt lehet majd csinálni:

1. Van egy ötleted. Beírod: `pnpm adf feature:start jegyzet-kereses`. Hibajavításnál ugyanígy: `pnpm adf fix:start jegyzet-ures-lista`.
2. Elindul egy beszélgetés a Claude-dal, amely már tudja, hogy tervezni kell. Egyesével kérdez, és megírja a tervet, rögtön a végleges helyére: `docs/features/<név>/plan.md`, javításnál `docs/fixes/<név>/plan.md`.
3. Amikor kész, az `adf` létrehozza a feature branchét ugyanott, a fő mappában, és commitolja rá a tervet. Ha párhuzamosan több dolgon dolgozol, a `--worktree` kapcsolóval a branch külön munkamappát kap, és a terv is oda kerül.
4. Elolvasod a tervet, és beírod: `pnpm adf plan:approve jegyzet-kereses`. Az `adf` megmutatja a lényeget, megkérdezi, hogy jóváhagyod-e, és felírja a naplóba.
5. Ha valaki jóváhagyott terv nélkül próbál kódot commitolni a feature vagy a fix branchre, a git megállítja.

**Ami még nem része ennek a szakasznak:** a munkakörnyezet (Docker, adatbázis, portok, `.env`), a lépések végrehajtása, a tesztek futtatása, a bizonyíték, a kódjóváhagyás és a kiadás. Ezek a 2. és a 3. szakaszban jönnek. A `--worktree` változatnál a függőségek telepítése (`pnpm install`) viszont már ennek a szakasznak a része, mert enélkül a friss munkamappában az `adf` sem fut (5.13).

## Hogyan haladunk

**Az `adf`-et önmagával fejlesztjük.** Először a legkisebb használható `pnpm adf feature:start` készül el, még a mostani módon, ügynökkel. Utána minden kört az `adf`-fel tervezünk meg, és csak aztán építjük meg. Így minden új darabot rögtön használunk is, és hamar kiderül, ami nem jó benne.

- **Hol futnak a feladatok?** Az `adf` saját feature-jei ebben a repóban, mert itt él a kódjuk. Az eLearning feladatai az eLearningből.
- **Hogyan fut itt a `pnpm adf`?** A `package.json` `adf` szkriptjén át. Függőségként nem kell bekötni.
- **A skill linkje itt is kell:** `.claude/skills/adf-plan` → `../../skills/adf-plan`. A 0. körben készül el.
- **Egy kör terve** ebben a repóban a `docs/features/<név>/plan.md` fájlba kerül. Ez a fájl az áttekintés marad: a körök célja, a közös feltételek (K1–K29) és a formátumok.
- **Az `adf` fejlesztésének törzse az `adf-development` branch** (eldöntve, 2026-12-17). A 0. kör közvetlenül ezen készül. Utána minden feature ebből indul, saját `feature/<név>` branchen, és ide tér vissza.
- **A beolvasztás kézi,** amíg a `pnpm adf feature:merge` el nem készül (3. szakasz).

| Kör | Mi készül el | Feltételek |
|---|---|---|
| 0. | a legkisebb `feature:start`: mappa, beszélgetés, `plan.md`; A) próba | K9, K11 (részben) |
| 1. | figyelmeztetés induláskor, branch és első commit a fő mappában; `--worktree` változat | K8, K9, K10, K11, K21, K24–K29 |
| 2. | `plan:approve`, `status`, a terv és a napló olvasása; B) és C) próba | K3, K4, K5, K12, K13, K14, K15 |
| 3. | config és `adf init` | K1, K2, K6, K7 |
| 4. | pre-commit ellenőrzés és `fix:start` | K16, K17, K18, K22, K23 |
| 5. | egy kicsi, valódi eLearning-feladat végigvitele | K19 |

A K20 a 0. szakaszban már teljesült. Ami egyszer teljesült, annak a későbbi körök után is igaznak kell maradnia. Néhány feltétel több körön át válik teljessé:

- **K9 és K11:** a 0. körben csak a mappára és a `plan.md`-re vonatkozik, az 1. körtől a branchre és a worktree-re is.
- **K5, K8–K11, K21 és K24–K29 javításnál:** a `fix:start`-tal együtt, a 4. körben.
- **K6 a pre-commit hookra:** szintén a 4. körben, mert a hook ott készül el. A 3. kör a `.claude/settings.json`-ra teljesíti.

## A terv a végleges helyén készül

A terv az első mondattól a végleges helyén van: `docs/features/<név>/plan.md`, javításnál `docs/fixes/<név>/plan.md`. Külön ideiglenes mappa nincs. A branch közvetlenül a commit előtt jön létre, ugyanott, a fő mappában. A fájl addigra már jó helyen van, ezért nem kell mozgatni.

Amit ebből tudni kell:

- **Minden feature-nek saját branche van, a worktree viszont opcionális** (1.19). Alapból a fő mappában, a feature branchén folyik a munka. A mentés után tehát a fő mappa a feature branchén áll.
- **A `--worktree` kapcsoló a párhuzamos munkához kell.** Ilyenkor a branch a `.worktrees/<név>/` mappába kerül, az `adf` a tervmappát ugyanarra az útvonalra átviszi, és ott `pnpm install`-t is futtat. A fő mappa a mostani branchén marad.
- **A feature abból a branchből indul, amelyiken éppen állsz,** és később oda olvad vissza (1.20). Ez a kiinduló branch.
- **Tervezés közben a tervmappa nem követett fájlként látszik a fő mappában.** Az olyan szkript, amely tiszta munkafát vár, addig megáll. Az eLearningben ilyen a deploy. Arra is figyelni kell, hogy egy `git add .` a tervet is felvenné a kiinduló branchen készülő commitba.
- **A félbehagyott terv megmarad.** Folytatni ugyanazzal a paranccsal lehet, a meglévő `plan.md`-ből. Ha mégsem kell, a mappát kell törölni: `rm -r docs/features/<név>`.

## A három próba

Három dolgot a dokumentációból nem tudtunk eldönteni. Mindegyiket abban a körben nézzük meg, amelyiknek szüksége van rá.

### A) Betöltődik-e a tervező skill magától? (6/13) · 0. kör

- **Mit próbálunk:** az `adf` elindítja a `claude "/adf-plan <név>"` parancsot gyerekfolyamatként, a te terminálodban. Ehhez nem kell külön próbaprogram, maga a 0. kör a próba.
- **Akkor jó, ha:** a beszélgetés rögtön a skill szerint indul, rendesen tudsz gépelni, és kilépés után az `adf` folytatni tudja a dolgát.
- **Ha nem működik:** a skill utasításait az `adf` a `--append-system-prompt-file` kapcsolóval adja át, és egy sima kezdő üzenetet küld.

### B) Működik-e a jóváhagyás a beszélgetésből, `!` jellel? (6/12) · 2. kör

- **Mit próbálunk:** egy kis program megnézi, valódi terminált kapott-e, és feltesz egy i/n kérdést. Ezt te indítod el egy Claude-beszélgetésből, `!` jellel.
- **Akkor jó, ha:** a kérdés megjelenik, és válaszolni tudsz rá.
- **Ha nem működik:** a jóváhagyás egy külön terminálablakban történik. Biztonsági szempontból ez ugyanolyan jó, csak egy ablakváltással több. A rákérdezést emiatt nem lazítjuk fel.

### C) Mit fog meg a tiltó szabály? · 2. kör

A jóváhagyás tiltására eddig a `Bash(adf *:approve)` mintát írtuk. Gyanús, hogy ez csak akkor illeszkedik, ha a parancs itt véget is ér, és az `adf plan:approve jegyzet-kereses` már átcsúszik rajta. Ha így van, kell mellé egy második minta is: `Bash(adf *:approve *)`.

A parancsot ráadásul `pnpm adf …` formában hívjuk, ezért a mintáknak a `pnpm adf` és a `pnpm exec adf` formát is meg kell fogniuk, például `Bash(pnpm adf *:approve *)`. Mindhárom formát külön kipróbáljuk, egy ártalmatlan, hasonló nevű próbaparanccsal.

## A formátumok, amelyeket itt rögzítünk

Az alábbiak javaslatok. A terv, a jelölők és a napló formája a 2. körben válik véglegessé, az első olvasó paranccsal együtt (6/2), a config mezői a 3. körben (6/1). A 0. kör a tervsablont már a mostani formájában használja.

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
- `mainBranch`: a fő ág neve, mert nem minden projektben `master`. Ha a `feature:start` indításakor nem ezen állsz, az `adf` figyelmeztet (1.21).
- `model`: az alapmodell a beszélgetésekhez.
- `worktreeDir`: a `--worktree` kapcsolónál ide kerülnek a munkamappák, a projekt gyökeréhez képest (`<projekt>/.worktrees/<név>`). Korábban a repón kívüli helyet javasoltuk, hogy a keresők és a tesztfuttatók ne találják meg kétszer ugyanazt a kódot. Ezt a repón belül két dologgal kezeljük:
  - **Gitignore:** a `.worktrees/` benne van a projekt `.gitignore`-jában, ezért a git és a gitignore-t figyelő eszközök nem látják.
  - **Az eszközök csomagonként indulnak,** vagy kizárják a `.worktrees/` mappát. A gitignore-t ugyanis nem mindegyik veszi figyelembe. Az eLearningben kipróbáltuk (2026-12-17): a mai tesztek, a lint, a typecheck és a saját ellenőrzők worktree mellett is ugyanazt adják, mert csomagonként futnak, vagy csak megadott mappákat, illetve a git által látott fájlokat nézik. A projekt gyökeréből, beállítás nélkül indított vitest viszont minden tesztet kétszer talál meg.

### A terv: `plan.md`

A fájl neve minden projektben ez, a nyelvtől függetlenül. Ugyanígy rögzített a feature-mappa többi fájlneve: `progress.md`, `evidence.md`, `approvals.md`, L méretnél `research.md`. A látható szöveg a projekt nyelvén van, a szkript csak az angol jelölőket és a számokat keresi.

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
- A javítási leírás (`docs/fixes/<név>/plan.md`) részei: tünet (`adf:symptom`), ok (`adf:cause`), helyes viselkedés (`adf:acceptance`), ellenőrzés (`adf:check`).
- Veszélyes lépésnél a sorban ⚠️ és az ok áll. A sor mindig kötelező, hogy a hiánya ne tűnjön „nem veszélyesnek”.

### A jóváhagyási napló: `approvals.md`

Soronként egy jóváhagyás: dátum, fajta (`plan` vagy `code`), ujjlenyomat, megjegyzés.

```
2026-12-16  plan  blob:<teljes ujjlenyomat>  első jóváhagyás
```

Az ujjlenyomatot teljes hosszában írjuk le. A rövidített változat egy nagyobb repóban később többértelművé válhat.

## 0. kör: a legkisebb `feature:start`

### A 0. kör állapota (2026-12-17)

**Kész:**

- A parancs, a skill, a sablon, a skill linkje és a tesztek. A `pnpm test` és a `pnpm typecheck` hibátlan, a `pnpm adf hello` itt és az eLearningből is fut.
- **Nem interaktív próba** (`claude -p`, haiku modell, az eLearningéhez hasonló, eldobható mintaprojektben):
  - A skill a `claude "/adf-plan <név>" --add-dir <az adf mappája>` formával betöltődik.
  - A mellette lévő sablont engedélykérés nélkül olvassa. `--add-dir` nélkül nem tudja.
  - Az `adf-plan` csak egyszer jelenik meg, pedig az `--add-dir` magától is behozná az `adf` mappájából.
  - A meglévő tervet a nyitott kérdéssel folytatja.
- **Az al-ügynökös munkamegosztás próbája** (1.22; `claude -p`, sonnet, a folytatás haikuval is):
  - A fő beszélgetés csak al-ügynököt indított vagy üzent nekik. Fájlt nem olvasott, nem keresett és nem írt, új tervnél, folytatásnál és kódra vonatkozó kérdésnél sem.
  - Írási engedély nélkül a tervező nem kerülte meg a tiltást, hanem jelentette, és a beszélgetés megállt vele.
  - Egy S méretű terv négy üzenete összesen kb. 75 másodperc és 0,36 dollár volt, a korábbi, egyszálú változattal kb. 43 másodperc és 0,22 dollár (egy-egy mérés).
- **Terminálpróba ál-`claude`-dal,** a `pnpm adf`-en át: a `claude` valódi terminált kap, lehet bele gépelni, és Ctrl+C után sem marad üres mappa.

**A te próbádra vár:** az A) próba, vagyis a valódi, interaktív beszélgetés (lent: „Valódi próba”). Az eredménye ide és a `TERV.md` 6/13 pontjába kerül. Addig a kör nincs lezárva.

A kör végén ebben a repóban beírod: `pnpm adf feature:start <név>`. Elindul a beszélgetés, a skill kérdez, és a végén ott a terv a `docs/features/<név>/plan.md` fájlban.

**Ami ebben a körben nincs:** config (rögzített alapérték a magyar nyelv és a `master` fő ág), `init`, `fix:start`, jóváhagyó parancs, és az `adf` nem hoz létre branchet, worktree-t vagy commitot. Nem is figyelmeztet, ha nem a fő ágon állsz, vagy nem tiszta a munkafa; ez az 1. körben készül el. A jóváhagyás a beszélgetésben történik, a branchet és a commitot kézzel csináljuk (lent). Worktree ehhez a körhöz nem kell, ezért a `.worktrees/` sor sem kerül még ennek a repónak a `.gitignore`-jába: akkor kell, amikor itt az első worktree készül. A jóváhagyásnak így még nincs nyoma a naplóban, az a 2. körtől lesz.

### Fájlok

| Fájl | Mi történik vele |
|---|---|
| `src/cli.ts` | új ág a `feature:start`-nak, és egy sor a súgóban; az `adf` mappáját a `run()` adja át a parancsnak |
| `src/messages.ts` | új: az üzenetek egy helyen, egyelőre csak magyarul, hogy a 3. körben az angol könnyen mellé kerüljön |
| `src/feature-start.ts` | új: a parancs maga |
| `skills/adf-plan/SKILL.md` | a váz helyére a valódi tartalom kerül |
| `skills/adf-plan/plan-template.hu.md` | új: a tervsablon |
| `skills/adf-plan/planner-guide.hu.md` | új: a tervező al-ügynök útmutatója (korlátok, formai szabályok, visszajelzés) |
| `skills/adf-plan/reviewer-guide.hu.md` | új: az átnéző al-ügynök útmutatója (az 1.12 kérdéslistája) |
| `tests/feature-start.test.ts` | új: tesztek ál-`claude`-dal |
| `.claude/skills/adf-plan` | új symlink → `../../skills/adf-plan`, a gitbe is bekerül |

A sablon azért a skill mellett van, mert a skillnek ezt kell olvasnia. A symlinkelt skillből egy `../../templates` útvonal könnyen rossz helyre mutat. Új futásidejű függőség nem kell.

### A parancs: `pnpm adf feature:start <név>`

1. **A projekt gyökere:** `git rev-parse --show-toplevel`. Minden útvonal ehhez képest értendő, és a `claude` is innen indul. Ha nem git-repóban vagyunk, hibával megáll.
2. **A név ellenőrzése:** kisbetű, szám és kötőjel, ékezet nélkül: `^[a-z0-9]+(-[a-z0-9]+)*$` (1.5). Pontosan egy név kell.
3. **A skill linkjének ellenőrzése:** létezik-e a `.claude/skills/adf-plan/SKILL.md`. Enélkül a beszélgetés egy ismeretlen paranccsal indulna.
4. **A mappa létrehozása:** `docs/features/<név>/`, ha még nincs.
5. **A beszélgetés indítása:** `claude "/adf-plan <név>" --remote-control "<projekt>/feature/<név>" --add-dir <az adf mappája>`, örökölt terminállal (`spawnSync`, `stdio: 'inherit'`). Az üzenet legyen elöl: az `--add-dir` több mappát is elfogad, és a mögé írt üzenetet is mappának venné. A `--remote-control` miatt a beszélgetés ezen a néven a claude.ai/code oldalon és a telefonos appban is látszik (5.15).
6. **Kilépés után** megnézi, ott van-e a `plan.md`. Ez dönt, nem a `claude` kilépési kódja. A terv tartalmát ebben a körben nem ellenőrzi.

| Helyzet | Mit csinál az `adf` | Kilépési kód |
|---|---|---|
| **Siker:** van `plan.md` | kiírja a helyét, és hogy ugyanezzel a paranccsal folytatható | 0 |
| **Hiányzó vagy hibás név** | kiírja a szabályt egy jó példával; nem hoz létre semmit, a `claude` nem indul el | 1 |
| **Már van `plan.md`** | kiírja, hogy a meglévő tervet folytatja, és ugyanúgy elindítja a beszélgetést; a fájlhoz maga nem nyúl | 0 |
| **Nincs `claude`** | kiírja, hogy telepíteni kell; ha a mappa üres, eltávolítja | 1 |
| **Kilépés terv nélkül** | kiírja, hogy nem készült terv; ha a mappa üres, eltávolítja, ha van benne valami, meghagyja | 0 |
| **Nincs skill-link, vagy nem git-repó** | megnevezi a hiányt; nem hoz létre semmit | 1 |

Az `adf` csak üres mappát távolít el, fájlt soha nem töröl. Ha a `docs/` vagy a `docs/features/` mappát is ő hozta létre, és üresen maradt, azt is eltávolítja. A mostani `run()` csak a végén írja ki az üzenetét, a „folytatjuk” sort viszont a beszélgetés előtt kell kiírni.

**Ctrl+C:** a `claude`-nak szól. Az `adf` nem áll le tőle, hanem megvárja a `claude` kilépését, és utána a fenti táblázat szerint fejezi be.

### A skill: `adf-plan`

A fejlécben marad a `disable-model-invocation: true`, tehát csak `/adf-plan`-nel indul. A nevet az `$ARGUMENTS` adja. Ha nincs név, a skill annyit mond, hogy a `pnpm adf feature:start <név>` paranccsal kell indítani, és megáll.

**Ki mit csinál?** (1.22) Fájltartalom nem kerül a fő beszélgetésbe.

| Ki | Mit csinál | Mit kap |
|---|---|---|
| a fő beszélgetés | a felhasználóval beszél: kérdez, javasol, jóváhagyást kér; fájlt nem olvas és nem ír | az al-ügynökök rövid válaszait |
| olvasó (Explore) | felderítés, a meglévő terv összefoglalása | egy pontos kérdést |
| tervező (general-purpose, friss kontextus) | végiggondolja és írja a `plan.md`-t, dönt a technikai részletekről | az útmutatóját és egy kötött összefoglalót, később csak a változást |
| átnéző (új Explore) | M és L méretnél átnézi a tervet | a terv és az útmutatója útvonalát |

A formai szabályok a tervező útmutatójában vannak, az átnézés kérdéslistája az átnézőében, így a fő beszélgetést nem terhelik.

**Megvárja-e a beszélgetés a tervezőt?** Igen. A következő kérdés csak a mentés visszajelzése után jön. Így kilépéskor legfeljebb az éppen mentés alatt álló döntés veszhet el, a tervező ellentmondást jelző kérdése pedig nem késik le. Ha közben is kérdezne, gyorsabb lenne, de több mentetlen döntés gyűlhetne össze.

A menete:

1. **Indulás.** A skill betöltésekor egy beépített parancs megnézi, létezik-e a `plan.md`. Ha igen, egy olvasó foglalja össze, hol tart, és a beszélgetés a nyitott kérdésekkel folytatódik. Ha nem, megkérdezi, mi az ötlet.
2. **Csak a tervmappába ír.** A `docs/features/<név>/` mappán kívül semmi nem változik, branch és commit sem készül.
3. **Tisztázás, egyszerre egy kérdéssel** (1.2). Minden kérdéshez ad egy javaslatot, rövid indokkal. Az ember dönt a látható és a nehezen visszafordítható dolgokról, a technikai részletekről a tervező, és ezeket a tervben felsorolja. Amit a repóból meg lehet tudni, azt olvasó nézi meg.
4. **Méret** (1.3). Javaslatot tesz az S, M vagy L méretre, az ember rábólint.
5. **Kutatás** M és L méretnél, olvasóval (1.7). Megelőzi a tervezőt, mert az eredménye az összefoglaló része.
6. **A terv.** A méret eldöntése (és a kutatás) után rögtön elindul a tervező, és megírja az első változatot. Utána minden döntést ugyanaz a tervező vezet át. Ha ez nem megy, vagy már tíznél több változást kapott, új tervező indul a `plan.md`-ből.
7. **Átnézés** M és L méretnél, az 1.12 kérdéslistájával. Az egyértelmű hibákat a tervező javítja, a többit a beszélgetés megkérdezi.
8. **Jóváhagyás a beszélgetésben.** A nyitott kérdéseknek ekkorra el kell fogyniuk. A tervező frissen kiolvassa a fájlból a címet, a méretet, a K-listát és a veszélyes lépéseket, a skill kiírja őket, és megkérdezi: „Így jóváhagyod?” Igen után megmondja, hogy a beszélgetésből ki lehet lépni, és a tervmappát commitolni lehet. Megépíteni nem kezdi el.

**Mit ír a `plan.md`-be?** A fenti „A terv: `plan.md`” fejezet szerint:

- fejléc: csak `title` és `size` (1.18);
- részek: Cél és rögzített döntések · Mi van meg, mi hiányzik · Lépések · Kész, ha… · Nyitott kérdések, L méretnél Telepítés is. S méretnél elég a cél, a „Kész, ha…” és egyetlen lépés;
- minden lépésnél „Lefedi”, „Ellenőrzés” (parancs és várt eredmény) és „Veszélyes” sor;
- a K-feltételek HA–AKKOR formában, részenként legalább egy „mi NE történjen” feltétellel (1.10, 1.11);
- az angol `adf:` jelölők bent maradnak a fájlban, mert később a szkriptek ezeket keresik.

A `plan-template.hu.md` az ottani minta, kitöltetlenül.

### Tesztek ál-`claude`-dal

A tesztek egy ideiglenes git-repóban futnak, amelyben van skill-link. A `PATH` elejére egy `claude` nevű kis program kerül. Ez feljegyzi, milyen kapcsolókkal és melyik mappából hívták, és ha a teszt kéri, ír egy kész `plan.md`-t. Így a tesztek gyorsak, és nem kerülnek pénzbe.

- **Siker:** a `claude` a projekt gyökeréből indult, az első paramétere `/adf-plan <név>`, utána a `--remote-control` és a `<projekt>/feature/<név>`, végül az `--add-dir` és az `adf` mappája; a `plan.md` megvan, a kilépési kód 0. Almappából indítva is a gyökérbe kerül a terv.
- **Hibás név:** ékezet, nagybetű, szóköz, `../x`, üres név, két név. Egyiknél sem jön létre mappa, és a `claude` nem indul el.
- **Folytatás:** meglévő `plan.md` mellett a fájl tartalma bájtra ugyanaz marad, ha az ál-`claude` nem nyúl hozzá.
- **Hiányzó `claude`:** a `PATH`-on csak a `node` és a `git` van. Nem elég a saját `claude` útvonalát kivenni, mert a gépen több is van (`~/.local/bin`, `/usr/bin`).
- **Kilépés terv nélkül:** az üres mappa eltűnik; ha van benne egyéb fájl, megmarad.
- **Hiányzó vagy rossz helyre mutató skill-link:** hiba, és nem jön létre mappa.
- **Ctrl+C:** az `adf` megvárja az ál-`claude`-ot; a közben megírt terv megmarad, az üres mappa eltűnik.
- **Git:** egyik futás után sem lesz új branch, worktree vagy commit.

### Valódi próba

Ez egyben az A) próba. Gép nem tudja elvégezni, te ülsz a terminálnál.

1. Itt, ebben a repóban: `pnpm adf feature:start proba-terv`.
2. Nézd meg: magától indul-e a skill; rendesen lehet-e gépelni, és az ablak átméretezése után is jó-e a kép; kérdez-e, egyesével; engedélykérés nélkül olvassa-e a sablont; megjelenik-e a tervező al-ügynök engedélykérése a `plan.md` írásakor, és ha a munkamenet végéig engedélyezed, a következő mentésnél kérdez-e újra; az al-ügynök eredménye után magától folytatódik-e a beszélgetés; a claude.ai/code oldalon `agentic-development/feature/proba-terv` néven látszik-e. (2026-12-17-én a felhasználó igazolta, hogy a beszélgetés a telefonon a nevével látszik, még a régi, csak a feature nevéből álló formával.)
3. A méret eldöntése után lépj ki (`/exit`). Az `adf` írja ki a terv helyét. Indítsd újra ugyanazzal a paranccsal: onnan folytassa, ahol abbahagytátok.
4. A végén töröld: `rm -r docs/features/proba-terv`.
5. Ugyanez röviden az eLearningből is, mert az `--add-dir` ott számít igazán: a skill ott a projekten kívülre mutat. Azt is meg kell nézni, nem jelenik-e meg kétszer az `adf-plan`, hiszen mostantól az `adf` mappájában is van `.claude/skills`. Ez egy próbamappát hoz létre az eLearningben, ezért külön szólok előtte. Utána törölni kell, különben a deploy megáll miatta.

### Jóváhagyás után: branch és commit kézzel

A kész terv saját `feature/<név>` branchre kerül, a fő mappában (eldöntve, 2026-12-17). Amit az 1. körtől az `adf` végez, azt itt ez a blokk csinálja. Előtte két dolog kell:

- **A 0. kör munkája legyen már commitolva** az `adf-development` branchen. Ha nincs, a commitolatlan fájlok a feature branchére is veled jönnek.
- **Az `adf-development` branchen állj,** mert a feature abból indul, amelyiken éppen vagy.

A repó fő mappájából kell futtatni, és csak az első sort kell átírni. Eldobható repóban kipróbálva.

```
NEV=proba-terv
test -f "docs/features/$NEV/plan.md" &&
git switch -c "feature/$NEV" &&
git add "docs/features/$NEV" &&
git commit -m "$NEV: terv" -- "docs/features/$NEV"
```

Ha nincs ilyen terv, vagy már van ilyen branch, a blokk megáll, és nem készül commit. Egyébként csak a tervmappa kerül bele, akkor is, ha más fájl is módosult, vagy már elő van készítve commitra. `git add .` ne legyen helyette, mert az mindent felvenne.

Utána a fő mappa a `feature/<név>` branchen áll, és itt folyik tovább a munka. Vissza: `git switch adf-development`. A terv ilyenkor eltűnik a mappából, de a branchén megvan.

**Ennek ára van:** az eLearning `link:`-je erre a fő mappára mutat, ezért az eLearningben rögtön az fut, ami itt éppen kint van, a félkész feature is.

### Kész, ha…

- HA jó nevet adok meg, AKKOR a beszélgetés a `/adf-plan <név>` skillel indul, és a terv a `docs/features/<név>/plan.md` fájlba kerül.
- HA a név hibás, AKKOR az `adf` megmondja a szabályt, és NEM hoz létre semmit.
- HA már van `plan.md`, AKKOR az `adf` NEM írja felül, és a beszélgetés onnan folytatódik (K11 első fele).
- HA tervezés közben kilépek, AKKOR az addig megírt `plan.md` megmarad, és NEM jön létre branch, worktree vagy commit (K9).
- HA terv nélkül lépek ki, vagy nincs `claude`, AKKOR NEM marad üres mappa.
- A `pnpm test` és a `pnpm typecheck` hibátlan, és a `pnpm adf hello` továbbra is működik itt és az eLearningből is.
- Az A) próba eredménye be van írva ide és a `TERV.md` 6/13 pontjába.

## 1–5. kör

Ezeknek itt csak a céljuk és a kérdéseik szerepelnek. A részletes tervük az `adf`-fel készül, mindegyiké a saját körében.

### 1. kör: figyelmeztetés, branch, első commit

**Cél, induláskor:** az `adf` megnézi, hogy a fő mappában vagyunk-e, és szabad-e a név. Utána figyelmeztet, de nem tilt (1.21):

- **Nem a fő ágon állsz** (most `master`): kiírja, melyik branchen állsz, és hogy a feature onnan indul.
- **Nem tiszta a munkafa:** felsorolja a nem commitolt fájlokat. Ha egy félbehagyott tervet folytatsz, a feature saját mappája miatt nem szól.

Ha volt mire figyelmeztetni, Enterre vár, mert a `claude` rögtön elfoglalná a képernyőt. Ctrl+C-re kilép, és nem jön létre semmi.

**Cél, mentéskor:** a beszélgetés után az `adf` megkérdezi, mentheti-e a tervet. Nem után a terv a helyén marad, és folytatható. Igen után:

| | Alapeset | `--worktree` |
|---|---|---|
| Hol jön létre a branch | a fő mappában (`git switch -c`) | a `.worktrees/<név>/` mappában (`git worktree add -b`) |
| A terv | már a helyén van, nem mozog | az `adf` ugyanarra az útvonalra átviszi |
| `pnpm install` | nem kell | az `adf` futtatja |
| Commit | csak a tervmappa | csak a tervmappa |
| A fő mappa utána | a feature branchén áll | a mostani branchén marad |

Mindkét esetben az `adf` rögzíti a kiinduló branchet, mert a `feature:merge` oda olvaszt majd vissza (1.20).

- **Lefedi:** K8, K9, K10, K11, K21, K24–K29
- **Eldöntendő:**
  - **Hol rögzítsük a kiinduló branchet?** (6/18) *Javaslat:* a `plan.md` fejlécében, egy `base` kulcsban, amelyet mentéskor az `adf` ír be. Ez bővíti az eddigi két kulcsot (1.18).
  - **Mi legyen, ha a tervezés közben branchet váltottál,** vagy éppen egyiken sem állsz (detached HEAD)? *Javaslat:* mentéskor számít, hol állsz. Ha ez más, mint induláskor volt, az `adf` kiírja, és rákérdez. Ha nem állsz branchen, megáll.
  - **Hogyan indulhat független feature, ha a fő mappa éppen egy másik feature branchén áll?** (6/22) *Javaslat:* egy külön kapcsoló, pl. `--from master`.
  - Lehet-e ugyanaz a neve egy feature-nek és egy javításnak? *Javaslat:* ne lehessen, mert `--worktree` esetén közös a helyük (`.worktrees/<név>`).
  - Hogyan veszi észre az `adf`, ha az ügynök a tervmappán kívül is módosított valamit? (Buktatók, 2. pont.)
  - Mi történik, ha félúton hiba van, például nem sikerül a commit vagy a `pnpm install`? *Javaslat:* az `adf` visszavonja, amit ő hozott létre (branch, worktree), és a terv a fő mappában marad.
  - Mit tegyen a `--worktree`, ha a `.worktrees/` sor hiányzik a `.gitignore`-ból? *Javaslat:* álljon meg, és írja ki a teendőt.

### 2. kör: `pnpm adf plan:approve` és `pnpm adf status`

**Cél:** az `adf` kiolvassa a tervből a címet, a méretet, a K-listát és a lépéseket, a naplóból az utolsó jóváhagyást, és ebből kiszámolja az állapotot: 📝 terv, ✅ jóváhagyva, ⚠️ jóváhagyás után módosult. Minden későbbi parancs erre épül, ezért ez kapja a legtöbb tesztet.

A `plan:approve` megkeresi, hol van kint a feature branche (a fő mappában vagy egy worktree-ben), bárhonnan indítod is. Ellenőrzi, hogy a terv commitolva van, és nincs benne nyitott kérdés. Kiírja a címet, a méretet, a K-listát, a veszélyes lépéseket, és ha volt korábbi jóváhagyás, a változást az óta. Igen válaszra beírja a sort a naplóba, és commitolja. Ha nem valódi terminálból indul, nem fut le (1.17). A `status` megmutatja, melyik feature hol tart. Itt fut a B) és a C) próba.

- **Lefedi:** K3, K4, K5, K12, K13, K14, K15
- **Eldöntendő:**
  - A terv, a jelölők és a napló végleges formája (6/2). Ha eltér a 0. körben használttól, a már meglévő terveket is igazítani kell.
  - Mi legyen, ha a feature branche éppen sehol nincs kint, mert a fő mappában másikra váltottál? *Javaslat:* az `adf` ne váltson helyetted, csak írja ki a parancsot: `git switch feature/<név>`.
  - Hol legyen a jóváhagyás tiltása, amíg nincs `init`? *Javaslat:* ebben a repóban kézzel vesszük fel a `.claude/settings.json`-ba, a 3. körtől az `init` írja be.

### 3. kör: config és `pnpm adf init`

**Cél:** az `adf` a `.agentic/config.json`-ból olvassa, amit eddig rögzített alapértékként használt, és érthető hibát ír, ha a fájl hiányzik vagy rossz. Az üzenetek angolul is megvannak.

Az `init` egy projektben létrehozza a configot, a `docs/features/` és a `docs/fixes/` mappát, a tiltásokat a `.claude/settings.json`-ban, a CLAUDE.md adf-részét, az `adf-plan` skill linkjét (nem másolatot), és a `.worktrees/` sort a `.gitignore`-ban, ha még nincs benne. Ha az `adf` helyi `link:`-kel van bekötve, az `excludeLinksFromLockfile: true` beállítást is felveszi. Előtte egyetlen kézi lépés kell: az `adf` felvétele fejlesztői függőségként. Meglévő fájlnál megmutatja, mit tenne hozzá, és rákérdez (5.7). A pre-commit hookot a 4. kör teszi hozzá.

- **Lefedi:** K1, K2, K6, K7
- **Eldöntendő:**
  - A config végleges mezői (6/1).
  - Mi legyen ebben a repóban a `mainBranch`? (6/23) *Javaslat:* `adf-development`, különben itt minden feature indulásakor jön a figyelmeztetés.
  - Hogyan kapja meg a skill a projekt nyelvét, és hány nyelven kell maga a skill (5.12)?
  - Mit tegyen az `init` ebben a repóban, ahol az `adf` nem függőség, és a skill linkje máshová mutat?

### 4. kör: pre-commit ellenőrzés és `pnpm adf fix:start`

**Cél, a hook:** feature vagy fix branchen csak akkor engedi át a kódot, ha a terv jóváhagyása érvényes. A feature saját mappájának fájljai jóváhagyás nélkül is commitolhatók, különben magát a tervet sem lehetne elmenteni. A tesztek futtatása a 2. szakaszban kerül a hookba, mert ahhoz már kell a munkakörnyezet.

**Cél, a `fix:start`** (1.4, 1.15): nem külön program, ugyanaz a menet, csak három érték más.

| | `feature:start` | `fix:start` |
|---|---|---|
| Branch | `feature/<név>` | `fix/<név>` |
| Mappa | `docs/features/<név>/` | `docs/fixes/<név>/` |
| A `plan.md` sablonja | terv (S/M/L) | javítási leírás: tünet, ok, helyes viselkedés, ellenőrzés |

Nagy javításnál a leírás teljes tervvé bővül (1.15).

- **Lefedi:** K16, K17, K18, K22, K23; javításra a K5, a K8–K11, a K21 és a K24–K29 is, és a K6 pre-commit része
- **Eldöntendő:**
  - Hogyan hívja a hook az `adf`-et? (Buktatók, 1. pont.)
  - Mikor kész egy javítási leírás? A K5 minden tervtől azt várja, hogy minden K-számot lefedjen egy lépés, és minden lépésnél legyen „Veszélyes” sor. A négyrészes leírásban viszont nincsenek lépések. *Javaslat:* a javításra külön, egyszerűbb szabály legyen.

### 5. kör: egy valódi eLearning-feladat

**Cél:** az eLearningen lefut a `pnpm adf init`, és az eLearning megkapja a saját tiltását a valódi élesítő parancsra (`pnpm app:deploy pelda-prod`). A felhasználói beállításban lévő `./deploy.js`-tiltás egy másik projekté (CoinAI), ahhoz nem nyúlunk. Utána egy kicsi, valódi feladatot végigviszünk a tervezéstől a jóváhagyásig. Ez a feladat megy majd tovább a 2. szakaszba.

- **Lefedi:** K19
- **Előfeltétel:** a bekötés azon az eLearning-branchen legyen, amelyikből a feladat indul. Ez várhatóan a master, a bekötés viszont most csak az ottani `adf-development` branchen van, ezért előbb át kell vinni.
- **Veszélyes:** nem, mert élesbe semmi nem kerül. Az eLearning repót viszont módosítja, ezért külön szólok előtte.
- **Eldöntendő:** melyik legyen ez a feladat.

## Kész, ha… (az egész szakasz)

A számok nem változnak. Hogy melyik feltétel melyik körben teljesül, azt a „Hogyan haladunk” táblázata mutatja.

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

**`pnpm adf feature:start` és `pnpm adf fix:start`** (a K8–K11, a K21 és a K24–K29 mindkettőre vonatkozik)
- **K8:** HA a tervezés végén a mentést választom, AKKOR létrejön a feature saját branche, az első commitjában csak a tervmappa van, és `--worktree` nélkül a fő mappa ezen a branchen áll.
- **K9:** HA a tervezés közben kilépek, AKKOR NEM jön létre branch vagy worktree, és az addig megírt `plan.md` a helyén marad.
- **K10:** HA a fő mappában vannak félkész, nem commitolt munkáim, AKKOR azok NEM változnak, és NEM kerülnek be a terv commitjába. Alapesetben ott maradnak a fő mappában, csak már az új branchen állva; `--worktree` esetén a munkamappába NEM kerülnek át.
- **K11:** HA a név már foglalt, AKKOR az `adf` szól, és NEM ír felül semmit. Ha csak egy félbehagyott, még nem commitolt `plan.md` van ott, azt folytatja.
- **K21:** HA a `--worktree` kapcsolóval a munkamappa létrejött, AKKOR a függőségek telepítve vannak benne, és a `pnpm adf --version` ott is lefut.
- **K22:** HA a `pnpm adf fix:start <név>` végén a mentést választom, AKKOR a `fix/<név>` branch első commitjában a `docs/fixes/<név>/plan.md` van, a javítási leírás négy részével, a fő mappában és `--worktree` esetén is.
- **K23:** HA a munkát a `pnpm adf fix:start` indította, AKKOR NEM jön létre `feature/<név>` branch, és a `docs/features/` mappába NEM kerül semmi, `--worktree` esetén sem.
- **K24:** HA induláskor nem a fő ágon állok, AKKOR az `adf` kiírja a branchet, és hogy a munka onnan indul, majd Enterre vár. Enter után a tervezés elindul, tehát NEM tiltja meg.
- **K25:** HA induláskor vannak nem commitolt fájljaim, AKKOR az `adf` felsorolja őket, és Enterre vár. Félbehagyott terv folytatásakor a feature saját mappája miatt NEM figyelmeztet.
- **K26:** HA a figyelmeztetésnél Ctrl+C-t nyomok, AKKOR az `adf` kilép, a `claude` NEM indul el, és NEM jön létre semmi.
- **K27:** HA a fő ágon állok, és tiszta a munkafa, AKKOR a beszélgetés figyelmeztetés és várakozás nélkül indul.
- **K28:** HA a `--worktree` kapcsolóval indítom, és a végén mentek, AKKOR a branch és a terv a `.worktrees/<név>/` mappában van, ugyanazon az útvonalon, a fő mappában NEM marad belőle semmi, és a fő mappa NEM vált branchet.
- **K29:** HA a mentés kész, AKKOR az új branch a kiinduló branch végéről indul, és a kiinduló branch neve rögzítve van.

**`pnpm adf plan:approve` és `pnpm adf status`**
- **K12:** HA igennel válaszolok, AKKOR a naplóba egy új sor kerül, commitolva, és az állapot ✅.
- **K13:** HA nemmel válaszolok, vagy a parancs nem terminálból indul, AKKOR a napló NEM változik.
- **K14:** HA a terv korábban már jóvá volt hagyva, AKKOR a parancs csak a különbséget mutatja meg a jóváhagyás előtt.
- **K15:** HA az ügynök próbálja futtatni a jóváhagyást vagy szerkeszteni a naplót, AKKOR a tiltás megállítja.

**A pre-commit hook**
- **K16:** HA nincs érvényes tervjóváhagyás, AKKOR feature vagy fix branchen kódot NEM lehet commitolni.
- **K17:** HA csak a feature saját mappája változott, AKKOR a commit jóváhagyás nélkül is átmegy.
- **K18:** HA a fő ágon commitolok, AKKOR a hook ebben a szakaszban NEM akadályoz.

**Teljes út**
- **K19:** HA egy valódi eLearning-feladatot végigviszek, AKKOR az ötletből jóváhagyott terv lesz, kézi git-parancs nélkül.
- **K20:** HA az `adf` függőségként bekerül, AKKOR az eLearning Docker-buildje továbbra is sikeres. *(Teljesült a 0. szakaszban.)*

## Buktatók, amelyekre előre figyelünk

1. **A friss munkamappában még nincs telepített `adf`.** Ez csak a `--worktree` változatot érinti. A munkamappa a kiinduló branch commitolt állapotából indul, ezért a `package.json`-ban ott az `adf`-függőség, és a skill linkje is megvan. A `node_modules` viszont nincs gitben. A pre-commit hook már a terv első mentésekor lefut, és az `adf`-et hívja. **Megoldás (eldöntve, 5.13; az 1. és a 4. körben készül el):** `--worktree` esetén a `pnpm adf feature:start` és a `pnpm adf fix:start` a munkamappa létrehozása után, még az első commit előtt lefuttatja benne a `pnpm install`-t. Amíg a parancs nincs kész, ezt kézzel kell megtenni. A hook annak a mappának a saját `adf`-jét hívja, ahol a commit készül, ha van. Ha nincs telepítve, a fő mappáét, és ha az sincs, érthető hibával megáll, és nem enged át csendben semmit. A fő mappa `adf`-jének hívási módja a 4. körben dől el: a csupasz `adf` a hookból sem érhető el. Arra is figyelni kell, hogy a pnpm 12.14 a `pnpm adf` hívásakor a hiányzó telepítést magától pótolja, ezért a hook ne ezzel nézze meg, telepítve van-e.
2. **A tervezés a fő mappában fut, „csak olvasva”, de a tervet írnia kell.** Ezért az ügynök csak a terv mappájába írhat (`docs/features/<név>/`, javításnál `docs/fixes/<név>/`). A 0. körben ezt csak a skill szövege mondja ki. Az 1. körtől az `adf` a végén összeveti a fő mappa előtte és utána lévő állapotát, és szól, ha a tervmappán kívül más is változott. Azért összevetés kell, mert a fő mappában már eleve lehetnek a saját félkész munkáid.
3. **Az `adf` bekötését és a `pnpm adf init` eredményét az első feature előtt commitolni kell, arra a branchre, amelyikből a feature indul** (többnyire a master). Egy worktree csak azt kapja meg, ami ott commitolva van. A fő mappában pedig a nem commitolt bekötés a feature branchére is átjönne, de csak félkész módosításként. A `pnpm adf feature:start` és a `pnpm adf fix:start` ezt az 1. körtől ellenőrzi. A 0. kör csak a skill linkjét nézi meg.

## Nyitott kérdések

Ezek eldőltek. Ami még nyitott, az annál a körnél szerepel, amelyikben el kell dönteni.

1. ~~**Hogyan indul egy javítás?**~~ **(eldöntve, 2026-12-17):** külön paranccsal: `pnpm adf fix:start <név>`, ugyanazzal a menettel, de a javítási sablonnal és a `fix/<név>` branchcsel. A részletek a 4. körnél.
2. ~~**A fájlnevek maradjanak magyarok?**~~ **(eldöntve, 2026-12-17):** nem, minden projektben angolok: `plan.md`, `progress.md`, `evidence.md`, `approvals.md`, L méretnél `research.md`. A fájlok látható szövege továbbra is a config `language` mezője szerinti.
3. ~~**Hová kerüljenek a munkamappák?**~~ **(eldöntve, 2026-12-17):** ha kell worktree, a projekt mappájába, `.worktrees/<név>` alá, pl. `~/Development/eLearning/.worktrees/<név>`. A részletek a config `worktreeDir` mezőjénél.
4. ~~**Milyen sorrendben építjük, és hol készül a terv?**~~ **(eldöntve, 2026-12-17):** a legkisebb `feature:start`-tal kezdünk, és utána az `adf`-et önmagával fejlesztjük. A terv azonnal a végleges helyén készül, külön ideiglenes mappa nincs.
5. ~~**Kell-e minden feature-höz worktree?**~~ **(eldöntve, 2026-12-17):** nem. Saját branch mindig van, a munka alapból a fő mappában folyik, a `--worktree` a párhuzamos munkához kell. A branch abból indul, amelyiken éppen állsz, és oda tér vissza. Ha ez nem a fő ág, vagy nem tiszta a munkafa, az `adf` figyelmeztet, de nem tilt (`TERV.md` 1.19–1.21).
