# 0. építési szakasz: a tool bekötése az eLearningbe

**Állapot:** kész (2026-12-17), mindkét repóban commitolva: itt a masteren (`6b96832`), az eLearningben az `adf-development` branchen (`08dd4ef`). Az eLearning masterére még nem került át. Az eredmények: „A 3. lépés eredményei”.

Ez a fájl azt írja le, hogyan kapcsoljuk össze ezt a repót az eLearninggel, még mielőtt az `adf` bármi érdemit tudna. A döntések a `TERV.md`-ben vannak, a zárójeles számok oda mutatnak. Ahol ez a terv eltér tőle (lásd „Amit a dokumentumokban javítani kell”), ott ez a fájl az újabb.

## Cél

Az `adf` ebben a repóban készül, de kezdettől az eLearningből használjuk. A szakasz végén ezt lehet majd csinálni:

1. Az eLearning mappájában beírod: `pnpm adf hello`, és egy „Hello World!” üzenet jelzi, hogy az itteni kód fut.
2. Az eLearningben indított Claude-ban beírod: `/adf-plan`, és az itteni skill indul el.
3. Átírsz itt valamit, és az az eLearningben másolás és újratelepítés nélkül érvényes.
4. Mindez egy worktree-ben is ugyanígy működik.

**Ami nem része ennek a szakasznak:** a `.agentic/config.json`, az `adf init`, a hookok, a tiltások és a tervező skill valódi tartalma. Ezek az 1. szakaszban jönnek.

## Hogyan kapcsolódik össze a két repó

```
agentic-development/            a repó gyökere egyben a csomag gyökere
  package.json                  név: agentic-development-framework, bin: adf → ./bin/adf.ts
  tsconfig.json
  .gitignore
  bin/adf.ts                    belépési pont
  src/                          a parancsok kódja (az 1. szakaszban telik meg)
  tests/
  skills/adf-plan/SKILL.md      a skillek egyetlen példánya, mellette a tervsablon (1. szakasz, 0. kör)
  .claude/skills/adf-plan  →  ../../skills/adf-plan      a saját fejlesztéséhez (1. szakasz, 0. kör)
  TERV.md  index.html  epites/  projektek/

eLearning/
  package.json                  + devDependency: link:~/Development/agentic-development
  pnpm-workspace.yaml           + excludeLinksFromLockfile: true
  .claude/skills/adf-plan  →  ../../node_modules/agentic-development-framework/skills/adf-plan
```

Két kapcsolat van, és a második az elsőre épül:

- **A parancs:** a `link:` miatt a `pnpm install` a `node_modules`-ban egy mutatót hoz létre erre a repóra. Ezen át fut a `pnpm adf`. Ez az egyetlen hely, ahol gépfüggő útvonal szerepel.
- **A skill:** a `.claude/skills/adf-plan` egy symlink, amely a `node_modules`-on keresztül mutat ide. Relatív, ezért bekerül a gitbe, és minden worktree-ben jó helyre mutat. Amikor később a GitHubról jövő csomagra váltunk, a terv szerint ezen nem kell változtatni.

Más pnpm-es projektbe ugyanez a három elem kell: a függőség, az `excludeLinksFromLockfile` beállítás és a skill linkje. Ha worktree-t is használsz, kell még egy `.worktrees/` sor a `.gitignore`-ba. Később ebből csak az első marad kézi lépés, a többit a `pnpm adf init` végzi el (az 1. szakaszban készül el). Addig a kézi bekötés parancsai az `index.html` „Másolható parancsok” részében vannak.

## Döntések

| Döntés | Miért |
|---|---|
| A hívási forma `pnpm adf …` | Projektfüggőségként a csupasz `adf` nem érhető el. Így nem kell gépszintű telepítés, és mindig a projekt saját verziója fut. |
| A skilleket linkeljük, nem másoljuk | A másolat elavulna. A symlinkelt skillmappát a Claude Code dokumentációja támogatja. |
| Csak skillt linkelünk, ügynök- és parancsfájlt nem | Ezek symlinkeléséről nincs dokumentáció. |
| Nem plugin | Szerkesztés után újra kellene tölteni, és a `link:` a parancshoz akkor is kellene. A `TERV.md` is későbbre teszi. |
| Nincs build fejlesztés közben | A Node 22 közvetlenül futtatja a TypeScriptet. A kiadott csomaghoz (4. szakasz) JS-re kell fordítani. |

**Ismert hátrány:** egy itteni, félkész módosítás azonnal hat az eLearningre is. Az eLearningben mindig az fut, ami itt, a fő mappában éppen kint van. Az `adf` feature-jei alapból is itt készülnek, saját branchen, ezért ez munka közben is így van (eldöntve, 2026-12-17). Ha ez zavar, a feature külön munkamappában is készülhet: `--worktree` (`TERV.md` 1.19). Ilyenkor a fő mappa az `adf-development` branchen maradhat.

## Később: csomag a GitHubról

A `link:` csak addig marad, amíg az `adf` épül. Utána az eLearning egy kiadott, rögzített verziójú csomagot húz be. **GitHub Release még nincs, és ebben a szakaszban nem is készül**, ez a 4. szakasz dolga. Itt csak arra figyelünk, hogy a mostani szerkezet ne zárja el az utat.

A minta az eLearningben már megvan: a `@chromygabor/media-sdk` egy GitHub Release-be feltöltött `.tgz` fájl, és a `package.json` a teljes URL-jére hivatkozik. Az `adf`-nél ugyanez a terv.

- **Átálláskor változik:** az eLearning `package.json`-jában a `link:` sor helyére a release URL-je kerül, és frissül a lockfile.
- **Nem változik:** a `pnpm adf` hívás és a `.claude/skills/adf-plan` link, mert mindkettő a `node_modules`-on át éri el a toolt. Mintaprojektben, helyi webszerverről adott `.tgz` fájllal a link valóban jó maradt. A `pnpm adf` ott még nem futott, mert a csomagban TypeScript volt (lásd a következő pontot). A GitHubról letöltést nem próbáltuk ki, mert nincs még kiadás.
- **Fordítás kell hozzá:** a Node a `node_modules`-ban lévő TypeScriptet nem futtatja, ezért a kiadott csomagba JavaScript kerül.
- **A Docker-build letöltené:** a Dockerfile-ok `pnpm fetch` parancsa a lockfile alapján dolgozik. A csomagnak ezért token nélkül is elérhetőnek kell lennie, vagy a Dockerfile-okban ki kell hagyni a dev függőségeket.

**Eldöntve (2026-12-25):** a repó nyilvános. A `projektek/elearning.md` a szerver adatait is leírja, ezért kikerült a gitből, a történetből is, és csak helyi, gitignore-olt fájlként él tovább.

## Amit már kipróbáltunk

Eldobható mintaprojektben, pnpm 12.14.0-val, Node 22.23.4-gyel és Claude Code 2.1.351-gyel:

- **A sima abszolút `link:` a worktree-ben nem működik.** A pnpm a lockfile-ba relatív útvonalat ír, ami a worktree-ből rossz helyre mutat. A telepítés sikert jelez, de az `adf` nem található.
- **Az `excludeLinksFromLockfile: true` ezt megoldja.** A repón belüli és a mellette lévő worktree-ben is működött.
- **A commitból induló worktree működik** (2026-12-17, mintaprojektben, belső csomagokkal). A bekötést a fő ágra commitoltuk, és onnan indítottuk a worktree-t. `pnpm install` után a `pnpm adf hello` a worktree-ből futott, a skill linkje az itteni `SKILL.md`-re mutatott, és a worktree tiszta maradt. Az eLearningben a commitja után ugyanezt igazoltuk.
- **A bekötés előtt indult worktree-ben a `pnpm install` nem elég.** Előbb frissíteni kell a branchet a fő ágról, utána ott is működik.
- **A workspace gyökerében a `pnpm add -D` csak `-w` kapcsolóval fut le.** Nélküle hibával megáll.
- **A skill a kettős linken át is betöltődik**, a fő mappában és a worktree-ben is, és a módosított változat fut.
- **A Dockerfile-ok telepítőparancsai hiányzó linkcéllal is lefutnak.** A valódi image-építés a 3. lépésben szintén sikerült.

## Lépések

A megvalósítást tiszta kontextussal induló ügynök végzi, ennek a fájlnak az alapján. A fő beszélgetés a tervezésé és az eredmény ellenőrzéséé.

### 1. Csomagváz ebben a repóban

`package.json`, `tsconfig.json`, `.gitignore`, a `bin/adf.ts`, és egy váz `adf-plan` skill, amely csak annyit mond, hogy a bekötés működik. Két parancs kell:

- `adf hello`: kiírja, hogy „Hello World! Az adf működik.”, a verziót, az `adf` helyét, és azt, hogy melyik mappából hívták. Így látszik, hogy tényleg az itteni kód indult el.
- `adf --version`: a verzió és az `adf` helye egy sorban.

**Ellenőrzés:** mindkettő lefut ebben a repóban, van rájuk teszt, és a típusellenőrzés hibátlan.

### 2. Bekötés az eLearningbe

A fenti három módosítás és a `pnpm install`. A commit a 3. lépés ellenőrzése után jön. A repóban folyamatban lévő egyéb változásokhoz (`docs/README.md`, `docs/fejlesztes/tantetel-ful-terv.md`) nem nyúlunk, és a commitba sem kerülnek bele.

- **Veszélyes:** nem, de az eLearning repót módosítja, ezért külön szólok előtte.

### 3. Ellenőrzés, majd commit

Commitolni csak akkor szabad, ha az a–d pont rendben van. A worktree a commitból indul, ezért az e pont utána jön.

- a) A fő mappában fut a `pnpm adf hello` és az `/adf-plan`, és egy itteni szerkesztés ott azonnal látszik.
- b) A `pnpm-lock.yaml`-ban csak a beállításhoz tartozó sor változik. Külön figyelni kell a belső csomagok (`packages/*`) bejegyzéseire, mert ilyen a mintaprojektben nem volt.
- c) A `pnpm test` sikeres.
- d) Mindkét Docker-image egyszer megépül a saját gépen. Az `adf`-re a Dockerben nincs szükség, csak azt nézzük meg, hogy a `package.json` új sora nem akasztja-e meg a telepítést. Ez nem élesítés.
- e) Egy próba-worktree-ben `pnpm install` után ugyanúgy működik a parancs és a skill. Utána a worktree-t töröljük. A commitból induló worktree-t az eLearningben is igazoltuk, az `adf-development` branchről. A parancsok: `projektek/elearning.md` (helyi fájl), „Új worktree”.

**Megnézzük azt is,** hogy a skill engedélykérés nélkül olvashatja-e a mellette lévő fájlokat, mert azok valójában az eLearningen kívül vannak. Ha nem, az `adf` a `claude` indításakor az `--add-dir` kapcsolóval adja át ezt a mappát.

### A 3. lépés eredményei (2026-12-17)

- **A parancs és a skill működik** az eLearning fő mappájából és egy worktree-ből is. Először a nem commitolt módosításokat vittük át a worktree-be, a commit után pedig a commitból induló worktree-t is kipróbáltuk. A parancsot a végleges helyen, az `eLearning/.worktrees/` alatt is megnéztük. Az itteni szerkesztés újratelepítés nélkül érvényes.
- **A `pnpm test`** a módosítás előtt és után is sikeres, azonos eredménnyel.
- **Mindkét Docker-image** helyben megépült.
- **A lockfile-ban** a beállítás sora mellett megjelent egy `tools/check-test-comments: {}` bejegyzés. Ez nem az `adf` miatt van: egy meglévő, függőség nélküli csomag hiányzott a commitolt lockfile-ból. A belső csomagok bejegyzései megmaradtak.
- **A skill a mellette lévő fájlokat magától nem olvashatja** engedélykérés nélkül, mert a symlink a munkamappán kívülre mutat. `--add-dir <a tool mappája>` mellett igen. Ezt nem interaktív `claude -p` módban próbáltuk. Ezért az `adf`-nek a `claude` indításakor át kell adnia a saját mappáját `--add-dir`-rel.

### 4. A dokumentumok javítása

Kész. A lista a következő fejezetben van.

## Amit a dokumentumokban javítani kell

Mind átvezetve (2026-12-17).

- **`TERV.md` 5.5:** az abszolút `link:` mellé kell az `excludeLinksFromLockfile: true`.
- **`TERV.md` 5.7 és a „Skillek” bekezdés:** az `adf init` nem bemásolja a skilleket, hanem linkeli.
- **`TERV.md` 5.4 és 5.5:** a kiadott csomag GitHub Release-ből jön, `.tgz` URL-lel, nem npm registryből. Ugyanez a `projektek/elearning.md`-ben is.
- **Hívási forma:** a csupasz `adf …` helyett `pnpm adf …` a `TERV.md`-ben, az `index.html`-ben és az 1. szakasz tervében.
- **Tiltások:** a jóváhagyást tiltó szabályoknak a `pnpm adf` és a `pnpm exec adf` formát is le kell fedniük. Ezt az 1. szakasz C) próbájában kell ellenőrizni.
- **`epites/1-szakasz-tervezes.md`:** az 1. lépésből a csomagváz, a 7. lépésből a `link:` és a Docker-próba ide kerül át. Az `adf init` marad.
- **`./deploy.js` tiltás (1. szakasz, 7. lépés; `projektek/elearning.md`):** ez a szabály a felhasználói beállításban van, és a felderítés szerint egy másik projekthez (CoinAI) tartozik. Nem lecserélni kell, hanem az eLearning saját tiltását mellé felvenni.

## Kész, ha…

- az eLearning fő mappájában és egy worktree-ben is fut a `pnpm adf hello` és az `/adf-plan`;
- egy itteni szerkesztés másolás és újratelepítés nélkül érvényes az eLearningben;
- az eLearning tesztjei és a két Docker-build sikeresek;
- a bekötés commitolva van (kész, az `adf-development` branchen), és nem maradt utána nem követett fájl, mert az megállítaná az élesítést;
- a dokumentumok a fenti pontokban javítva vannak.
