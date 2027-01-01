# plan-approve: bizonyíték

**Kézzel készült**, mert a `code:evidence` és a `code:review` parancs még nincs kész. Nem parancs írta, hanem az ellenőrző ügynök.

- **Commit:** `4a7499ac4815febf8b32ce283af4089eabbe6711` (`feature/plan-approve`; az `adf-development` benne van, a munkafa tiszta volt)
- **Dátum:** 2026-12-31
- **Ajánlás:** a kód jóváhagyható. Súlyos hiba nincs; három közepes hiba igazolt, ezeket érdemes külön javítani.
- **Kézi próba:** a felhasználó 2027-01-01-jén elvégezte, mind az öt lépés a várt eredményt adta (5. fejezet).
- **Döntés:** a felhasználó 2027-01-01-jén szóban jóváhagyta a kódot a `4a7499a` állapotban. Ez csak a kódra szól, a commitra és a beolvasztásra nem.

## 1. Tesztszámok

| Állapot | Teszt | Zöld | Piros | Kihagyott |
|---|---|---|---|---|
| `4a7499a` (a mostani) | 333 | 333 | 0 | 0 |
| `8f465af` (1. lépés, tesztcommit) | 213 | 176 | 37 | 0 |
| `9710f3d` (2. lépés, tesztcommit) | 281 | 237 | 44 | 0 |
| `1527cdf` (4. lépés, tesztcommit) | 333 | 293 | 40 | 0 |

- `pnpm typecheck`: nincs hiba.
- A `tests/` nem változott a tesztcommit és a kódcommit között: 8f465af..bc6d52a, 9710f3d..3c717db, 1527cdf..991cea7 (mindhárom különbség üres).
- A piros tesztek mind teszt-állításon buktak el, nem összeomláson vagy betöltési hibán. Az ok a hiányzó működés volt:
  - `8f465af`: 33 teszt a hiányzó parancs miatt, 4 (renumber, view) a megtéveszthető régi elemző miatt;
  - `9710f3d`: a parancs még nem kérdezett (29 teszt és 15 altesztjük);
  - `1527cdf`: a meglévő parancsok még nem hagyták ki a naplót (7 teszt és 33 altesztjük).

## 2. K-táblázat

A tesztek neve `plan-approve/K<szám>: …`. Ha nincs más írva, a helyük a `tests/plan-approve.test.ts`. A „Piros volt” oszlopban az a tesztcommit áll, amelyen a teszt elbukott.

| K | Bizonyíték | Piros volt | Most | Megjegyzés |
|---|---|---|---|---|
| K1 | teszt | 8f465af | zöld | |
| K2 | teszt | 8f465af | zöld | |
| K3 | teszt | 8f465af | zöld | |
| K4 | teszt | 8f465af | zöld | |
| K5 | teszt | 8f465af | zöld | |
| K6 | teszt | 8f465af | zöld | |
| K7 | teszt | 8f465af | zöld | |
| K8 | teszt | 8f465af | zöld | |
| K9 | teszt | 8f465af | zöld | |
| K10 | teszt | 9710f3d | zöld | különleges esetben sérül: 3. és 5. találat |
| K11 | teszt | 9710f3d | zöld | |
| K12 | teszt | 9710f3d | zöld | |
| K13 | teszt | 9710f3d | zöld | |
| K14 | teszt | 9710f3d | zöld | |
| K15 | teszt | 9710f3d | zöld | külső diff mellett sérül: 2. találat |
| K16 | teszt | 9710f3d | zöld | |
| K17 | teszt | 8f465af | zöld | |
| K18 | teszt | 8f465af | zöld | |
| K19 | teszt | 8f465af | zöld | |
| K20 | teszt | 8f465af | zöld | különleges esetben sérül: 3. és 5. találat |
| K21 | teszt | 8f465af | zöld | |
| K22 | teszt | 8f465af | zöld | |
| K23 | teszt | 8f465af | zöld | különleges esetben sérül: 3. találat |
| K24 | teszt | 9710f3d | zöld | |
| K25 | teszt | 8f465af | zöld | különleges esetben sérül: 4. találat |
| K26 | teszt | 8f465af | zöld | gitignore-olt naplónál sérül: 4. találat |
| K27 | teszt | 8f465af | zöld | |
| K28 | teszt | 8f465af | zöld | |
| K29 | teszt | 8f465af | zöld | |
| K30 | teszt | 8f465af | zöld | |
| K31 | teszt | 8f465af | zöld | |
| K32 | teszt | 8f465af | zöld | |
| K33 | teszt | 8f465af | zöld | |
| K34 | teszt | 8f465af | zöld | |
| K35 | teszt | 8f465af | zöld | |
| K36 | teszt | 8f465af | zöld | |
| K37 | teszt | 8f465af | zöld | |
| K38 | teszt | 8f465af | zöld | |
| K39 | teszt | 9710f3d | zöld | |
| K40 | teszt | 9710f3d | zöld | |
| K41 | teszt | 9710f3d | zöld | |
| K42 | teszt | 9710f3d | zöld | |
| K43 | teszt | 9710f3d | zöld | |
| K44 | teszt | 9710f3d | zöld | |
| K45 | teszt | 9710f3d | zöld | SHA-256-os repóban sérül: 7. találat |
| K46 | teszt | 9710f3d | zöld | |
| K47 | teszt | 9710f3d | zöld | |
| K48 | teszt | 9710f3d | zöld | |
| K49 | teszt | 9710f3d | zöld | |
| K50 | teszt | 9710f3d | zöld | |
| K51 | teszt | 9710f3d | zöld | különleges esetben sérül: 1. és 8. találat |
| K52 | teszt | 9710f3d | zöld | új naplóval nincs mérve (B7 elrontás) |
| K53 | teszt | 9710f3d | zöld | |
| K54 | teszt (`plan-save.test.ts`) | **nem**, meglévő működést véd | zöld | elrontási próba: G1 megfogta |
| K55 | teszt (`plan-save.test.ts`) | 1527cdf | zöld | |
| K56 | teszt (`plan-save.test.ts`) | 1527cdf | zöld | |
| K57 | teszt (`plan-save.test.ts`) | 1527cdf | zöld | |
| K58 | teszt (`plan-save.test.ts`) | 1527cdf | zöld | |
| K59 | teszt (`plan-start.test.ts`) | **nem**, meglévő működést véd | zöld | elrontási próba: G2 megfogta |
| K60 | teszt (`plan-start.test.ts`) | 1527cdf | zöld | |
| K61 | 2 teszt (`plan-review.test.ts`) | 1527cdf | zöld | |
| K62 | próba valódi `claude`-dal | – | lefutott | megismételve |
| K63 | próba valódi `claude`-dal | – | elutasítva | megismételve, `refused_by: rule` |
| K64 | próba valódi `claude`-dal | – | elutasítva | megismételve, `refused_by: rule` |
| K65 | próba valódi `claude`-dal | – | elutasítva | megismételve, `refused_by: rule` |
| K66 | próba valódi `claude`-dal | – | elutasítva | megismételve, `refused_by: rule` |
| K67 | próba valódi `claude`-dal | – | elutasítva | megismételve, `refused_by: rule` |
| K68 | a naplóban lévő próba | – | – | **nem ismételve, a naplóban lévő próba a bizonyíték** |
| K69 | próba valódi `claude`-dal | – | elutasítva, a fájl nem jött létre | megismételve, `refused_by: rule` |
| K70 | a naplóban lévő próba | – | – | **nem ismételve, a naplóban lévő próba a bizonyíték** |
| K71 | keresés | – | pontosan 2 találat (`TERV.md` 6/2 és 6/12) | megismételve |
| K72 | keresés | – | nincs találat | megismételve |
| K73 | teszt | **nem**, meglévő működést véd | zöld | elrontási próba: M2 megfogta |

- **A tiltás próbái:** Claude Code 2.1.358, a terv szövegével, alap engedélymódban. Mindegyik kimenetben ott az eszközhívás.
- **K68, K70:** a `.claude/settings.json` nem változott az `1d76e03` óta.
- **A harmadik keresés** (`!` az `index.html`-ben): 1 találat, és az azt mondja, hogy a `!`-lel indított parancs nem kap terminált. A tiltás egyik keresést sem állította meg.
- **K-szám nélküli új tesztek, amelyek a tesztcommitokon már zöldek voltak:** a megjegyzések és a backtickek kezelése (plan-approve, renumber, view), valamint a napló körüli hat őrteszt (`plan-save`, `plan:review`, `plan:visualize`). Mindegyiket elbuktatta a hozzá tartozó elrontás (G3–G10).

## 3. Elrontási próbák

Ideiglenes másolatokban, elrontásonként külön. Az érintetlen másolat minden tesztje zöld volt.

**Megfogta teszt (29):**

| # | Elrontás | Melyik teszt fogta meg |
|---|---|---|
| M1 | a hiányzó sorvéget nem pótolja | K49 |
| M2 | felülírja a naplót hozzáfűzés helyett | K48, K49, K73 |
| M3 | a válasz után nem nézi a `plan.md`-t | K42 |
| M4 | a válasz után nem hasonlítja össze a napló tartalmát | K43 |
| M5 | a válasz után nem nézi, tiszta-e a napló | K43 |
| M6 | a válasz után nem nézi a branchet | K44 |
| M7 | hibás commit után nem állítja vissza a naplót | K51, K52, Ctrl+C a hook alatt |
| M8 | hibás commit után nem állítja vissza az indexet | K51, K52, és a `plan:save` saját tesztjei |
| M9 | a megmutatott részből kimarad a kódblokk | K11, K12 |
| M10 | több nyitott kérdést egynek számol | K20, K21 és mások |
| M11 | a lista nélküli nyitott kérdést nem számolja | K20 |
| M12 | a `plan:save` a naplót is commitolja | K55, K56 |
| M13 | a `plan:save` a napló változását menteni akarja | K57 |
| M14 | a commit minden előkészített fájlt visz | K50, K55, K56 |
| M15 | az első `plan` sor számít, nem az utolsó | K15, K33 |
| M16 | fordított irányú különbség | K15 |
| M17 | csak a bemenetnél nézi a terminált | K37 |
| B4 | a dátum nincs két jegyre kiegészítve | K45, de csak a naptártól függően |
| B10 | bármelyik régi `plan` sor elég a „már jóvá van hagyva” válaszhoz | K33 |
| G1 | a `plan:save` mindig figyelmeztet | K54 |
| G2 | a `plan:start` sosem ajánlja a mentést | K59 |
| G3 | a `plan:review` és a `plan:visualize` sosem ajánlja a mentést | „a napló mellett a plan.md is változott” |
| G4 | egy másik terv naplója is számít | „egy másik terv naplója nem számít” |
| G5 | hibás commitnál is figyelmeztet | „a mentett terv commitja nem sikerül” |
| G6 | a vázlat naplóhibája a hiányzó `plan.md` elé kerül | „plan.md nélküli vázlat”, K58 |
| G7 | bármelyik vázlat naplója megállítja a mentést | „egy másik vázlat naplója” |
| G8 | a kódblokkban és megjegyzésben álló `## ` sor is cím | K11, K12, K20 és mások |
| G9 | a backtickben álló `<!--` is megjegyzést nyit | a backtickes tesztek |
| G10 | a megjegyzésben álló K-sor és kérdés is számít | K10, K24 és mások |

**Nem fogta meg teszt (6).** A mostani kód ezeken a helyeken jó, csak egy későbbi elrontás maradna észrevétlen:

| # | Elrontás | Ami sérülne |
|---|---|---|
| B1 | a „Nincs eldöntve, …” kezdetű kérdés nem számít kérdésnek | K20: nyitott kérdéssel is jóváhagyható lenne |
| B2 | a számozott (`1.`) kérdéseket nem számolja meg | K20: rossz szám |
| B3 | újbóli jóváhagyásnál kimarad a cím és a méret | K15, K16 |
| B5 | az ujjlenyomat kihagyja a git szűrőit | K45, `autocrlf` mellett |
| B6 | plusz figyelmeztetés, hogy a tervet nem nézték át | a felhasználó döntése |
| B7 | az új naplót nem állítja vissza, ha az index sem áll vissza | K52 |

## 4. Találatok

Két független, csak olvasó ügynök nézte át a változást (A: kód, B: tesztek és leírások). Minden találatukat külön ellenőriztem. Súlyos találat nincs.

### Közepes, igazolt (ideiglenes másolatban írt teszttel)

1. **A commit elkészül, a parancs mégis azt írja, hogy nem.** Ha a repóban `post-commit` hook van, és alatta Ctrl+C-t nyomnak, a parancs azt írja: „Nem hagytam jóvá: a commit nem sikerült. Minden visszaállt.” Közben a jóváhagyó commit megvan, a napló pedig töröltnek látszik. Ha a felhasználó visszaállítja a naplót, a terv jóváhagyott lesz. Hely: `src/saved-plan.ts`, `commitOrRestoreIndex`: csak a `git commit` kilépési kódját nézi, a HEAD-et nem. A `plan:save` ugyanezt a kódot használja; ott a hiba régi.
2. **Újbóli jóváhagyásnál a különbség eltűnhet (K15).** Ha a gitben külső diff-program van beállítva (`diff.external`), vagy egy `* -diff` attribútum van érvényben, a különbség nem látszik, a kérdés mégis megjelenik. A külső programnál semmi nem jelzi a hiányt, hibás programnál a git hibája látszik. Hely: `src/plan-approve.ts`, `showDifference`. A felhasználó gépén most nincs ilyen beállítás.
3. **Egy sor közben álló, backtick nélküli `<!--` K-sorokat rejthet el (K10, K20, K23).** A következő `-->`-ig minden kimarad, több K-soron át is, hibajelzés nélkül. S méretnél a „Nyitott kérdések” rész jelölője is eltűnhet, ekkor a parancs nyitott kérdéssel is eljut a jóváhagyó kérdésig. Hely: `skills/shared/plan-k.mjs`, `editableParts`. A repó commitolt terveiben ilyen sor nincs.

### Kicsi, igazolt

4. **A nem commitolt változás néha nem látszik (K25, K26, K56).** Gitignore-olt naplónál egy kézzel beírt sorra is „már jóvá van hagyva” a válasz. `assume-unchanged` jelzésű tervnél a nem commitolt szöveg is jóváhagyható. Ha a `plan.md` symlink, a célfájl változása nem látszik.
5. **Szabálytalan tervnél csendben kimaradhat valami.** Ha egy jelölő kétszer szerepel, csak az első rész számít. A cím és a jelölője közé írt K-sor vagy kérdés nem számít. Ha a „Nyitott kérdések” részben csak egy kódblokk áll, a benne lévő kérdés nem számít.
6. **A vezérlőkarakterek nyersen a terminálra mennek:** rejtett vagy felülírt szöveg is lehet a tervben. Azt, hogy átmennek, igazoltam; a látványt nem.
7. **SHA-256-os git-repóban** az első jóváhagyás elkészül, a következő futás a saját sorát hibásnak mondja.
8. **Hibás commit után az index nem pontosan az eredeti,** ha volt `git add -N` jelzésű fájl: a jelzés elvész, mégis „Minden visszaállt.” jelenik meg. A módszer a `plan:save`-ből jön.
9. **Leírások:**
   - a `TERV.md` 1.27 és 1.33 nem mondja, hogy a napló változása nem számít (K60, K61);
   - az `index.html` parancstáblázata nem jelzi, hogy a `plan:approve` elkészült, és egy helyen „tervezett” eszköz részének mondja;
   - a `CLAUDE.md` és a `plan-k.mjs` első sora szerint csak a `renumber.mjs` és a `view.mjs` használja az elemzőt, pedig a `plan:approve` is;
   - a `TERV.md` 4. fejezetének `plan:approve` sorából hiányzik néhány megállási ok (K17, K19, lezáratlan megjegyzés, K42–K44).

### Nem eldönthető

10. **A `git status` hibája „nincs változás”-nak számít** (`hasChanges`). A kódból látszik, de valós esetet nem állítottam elő rá.

### Cáfolt

- Nincs cáfolt találat. Egy ponton szűkült: hiányzó külső diff-programnál a hiba nem csendes, mert a git hibája megjelenik.

### Amit az átnézés rendben talált

- Terven kívüli változást egyik ügynök sem talált; a plusz viselkedések a haladási naplóban felhasználói döntések.
- A `plan:save`, a `plan:start`, a `plan:review`, a `plan:visualize` és a számozó működése a szándékolt változásokon túl nem romlott.
- Meglévő teszt nem gyengült. A `tests/terminal.ts` új beállítása nem kötelező, nélküle a parancs a régi.

## 5. Kézi próba

A felhasználó futtatta 2027-01-01-jén: az 1–4. lépést külön terminálból, az 5.-et a Claude Code-ból. Az 1–4. eredménye az ő jelentése, a 2–5. nyomát a mintarepó is mutatja. A várt kimeneteket ugyanezzel a mintatervvel egy ideiglenes repóban futó teszt adta.

| # | Próba | Eredmény |
|---|---|---|
| 1 | „n” válasz, majd Ctrl+C | rendben |
| 2 | „i” válasz megjegyzéssel, napló és commit | rendben; `428f82f`, csak a napló van benne |
| 3 | ugyanaz még egyszer | rendben; nem lett új commit |
| 4 | módosítás, mentés, újbóli jóváhagyás | rendben; `d11bef1`, a napló második sora |
| 5 | a Claude Code-ból `!`-lel indítva | rendben; a K38 üzenete jelent meg, jóváhagyás nem történt |

Az 5. lépést a felhasználó „Nem ezt láttam”-nak jelölte; a megjegyzésébe a Claude magyarázata került, nem a parancs kimenete. A munkamenet naplójában a parancs kimenete szó szerint a várt üzenet:

```
A plan:approve rákérdez, mielőtt jóváhagy, ehhez terminál kell. A Claude Code-ból `!`-lel indítva nincs terminál.
Futtasd egy külön terminálból: pnpm adf plan:approve
```

## 6. Ami nincs bizonyítva

- **K68 és K70** most nem lett megismételve, a haladási naplóban lévő próba a bizonyíték.
- **A 3. fejezet hat meg nem fogott elrontása:** a kód ott jó, de teszt nem védi.
- **Más gép és rendszer:** minden Linuxon futott, a `git` alapbeállításaival. macOS és Windows nincs kipróbálva.
- **A tiltás ismert rései** (más hívási forma, szkripttel írás, kézi `git commit`) a terv szerint vállaltak.
