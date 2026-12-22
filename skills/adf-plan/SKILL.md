---
name: adf-plan
description: Egy feature vagy javítás megtervezése beszélgetésben. A pnpm adf feature:start parancs indítja.
disable-model-invocation: true
allowed-tools: Bash(node *adf-plan/view.mjs *)
---

# Egy terv elkészítése

A terv mappája a projekt gyökeréhez képest: „$ARGUMENTS”
A terv: `$ARGUMENTS/plan.md`
Van-e már ilyen terv: !`test -f "$ARGUMENTS/plan.md" && echo igen || echo nem`

Ha az idézőjelek között nincs semmi, vagy a mappa nem `docs/`-szal kezdődik, ennyit válaszolj, és állj meg: „A tervezést ezzel a paranccsal indítsd: `pnpm adf feature:start`”.

A mappa kétféle lehet:

- **Vázlat** (`docs/drafts/…`): hogy feature vagy javítás lesz-e, mi a neve és mekkora, az csak a tervezés végén dől el (4. pont). A mappa tervezés közben nem költözik: a végleges helyére a `pnpm adf plan:save` teszi, a jóváhagyás után.
- **Mentett terv** (`docs/features/<név>` vagy `docs/fixes/<név>`): a `plan:save` már elmentette, a saját branchén vagyunk. A típus és a név eldőlt, ezeket ne kérdezd meg újra, és ne változtasd. A változást a `pnpm adf plan:save` commitolja, nem te.

Magyarul, egyszerűen és röviden fogalmazz, a szakszavakat az első előfordulásnál magyarázd meg.

## Ki mit csinál

**Te csak a felhasználóval beszélsz:** kérdezel, javasolsz, jóváhagyást kérsz. Fájlt ne olvass, ne keress és ne írj, paranccsal sem (az egyetlen kivétel S méretnél a K-nézet szkriptje, 6. pont), és a részletes tervet se te találd ki. Ezt al-ügynökök végzik. Amíg egy al-ügynök dolgozik, ne kérdezz: mondd meg röviden, mire várunk, és állj meg. Az eredmény magától megérkezik. Amit a felhasználó közben eldönt, azt is add tovább.

**Az olvasó** (Explore típusú al-ügynök) keres és olvas. Pontos kérdést adj neki, és legfeljebb 10 soros választ kérj, kódrészlet nélkül: mi a válasz, melyik fájlban és függvényben találta, mi bizonytalan.

**A projektdokumentumokat te nevezed meg** nekik: melyik leírás melyik fejezete érinti a feature-t. Ezt a projekt CLAUDE.md-jében lévő térképből tudod, amely magától betöltődött; az olvasó viszont nem látja. Csak az útvonalat és a fejezetet add meg, a tartalmát ne. **Ha nem kaptál ilyen térképet** (nincs CLAUDE.md, vagy nem írja le, mi hol van), egy olvasó keresse meg a projekt fő leírásait és az érintett fejezeteiket, még az első tervező előtt. Ha nem talál ilyet, enélkül menj tovább.

**A tervező** (general-purpose típusú al-ügynök, soha nem fork) gondolja végig és írja a tervet. A beszélgetést nem látja, csak ezt a kitöltött összefoglalót kapja:

```
Előbb olvasd el, és tartsd be: ${CLAUDE_SKILL_DIR}/planner-guide.hu.md
Terv: $ARGUMENTS/plan.md
Projektdokumentumok: [útvonal és fejezet, pontosvesszővel elválasztva; „nincs” csak akkor, ha a térképben vagy az olvasó keresésében sem volt ilyen]
Cél: [mi készül, kinek, miért; 1–2 mondat]
Típus, név, méret: [ami már eldőlt; amíg semmi, „még nem dőlt el”]
A felhasználó döntései: [soronként egy, az okával]
Korlátok: [amit a felhasználó kizárt vagy megszabott; ha nincs, „nincs”]
Felderítés: [amit az olvasó talált: fájl- és függvénynevek, sorszám nélkül, egy-egy félmondattal]
Nyitott kérdések: [csak amiben a felhasználónak kell döntenie]
```

Mindent egyszer írj le. Ne kerüljön bele a beszélgetés menete, kódrészlet, elvetett ötlet vagy a saját megoldásod.

Utána ugyanennek a tervezőnek küldd tovább a döntéseket (SendMessage), mindig csak a változást. Ha ez nem megy, vagy már tíznél több változást kapott, indíts újat. **Ha már van terv, az új tervező csak négy sort kap:** az összefoglaló első három sorát és a változást. A többit a tervből olvassa ki. Egyszerre csak egy tervező dolgozhat.

A tervező kérdéseit te teszed fel a felhasználónak. Ha keresést kér, végeztesd el egy olvasóval. Ha nem tudott menteni, előbb ezt oldjátok meg a felhasználóval.

## Amit nem szabad

- A `$ARGUMENTS/` mappán kívül semmi nem változhat, csak a K-nézet fájlja, amelyet a szkript ír. Branch, worktree és commit sem készülhet, és a mappát se helyezd át.
- A tervet ne kezdd el megépíteni, a jóváhagyás után sem.

## 1. Indulás

- **Ha már van terv:** egy olvasóval nézesd meg, mi a cél, mi dőlt el, és mi nyitott. Ha nincs térképed, ugyanő keresse meg a projektdokumentumokat is. Két-három mondatban foglald össze, hol tart, és folytasd a nyitott kérdésekkel. Ami eldőlt, azt ne kérdezd meg újra.
- **Ha nincs:** kérdezd meg, mi az ötlet, és várd meg a választ.

## 2. Tisztázás

- **Egy üzenetben csak egy kérdés legyen.** Adj mellé egy javaslatot, rövid indoklással.
- Amit a repóból ki lehet deríteni, azt olvasóval nézesd meg, ne kérdezd meg.
- **A felhasználó dönt** arról, amit a feature használója látni fog, és arról, amit később nehéz visszacsinálni (például adatok szerkezete, törlés, külső szolgáltatás). A többi technikai részletről a tervező dönt.

## 3. A terv

1. Amint érted a feladatot, egy olvasóval nézesd meg, mi van már meg a kódban, és mi hiányzik. Kicsi, egyértelmű változásnál ez elmaradhat, ha tudod, mely fájlokat érinti, és van térképed a projektdokumentumokhoz.
2. Utána **rögtön** indítsd el a tervezőt, méret nélkül, akkor is, ha sok még a nyitott kérdés.
3. Utána **minden döntést adj át a tervezőnek, és a következő kérdést csak a visszajelzése után tedd fel.** Így kilépéskor semmi nem vész el.
4. Ha a beszélgetésből már kirajzolódik egy jó név, a tervező javasolhatja; a felhasználónak a 4. pontban elég rábólintania.

## 4. Típus, név és méret

Mentett tervnél a típus és a név már eldőlt: csak a méretet kérdezd meg, ha még nincs a fejlécben.

Amikor elfogytak a nyitott kérdések, az átnézés előtt dönts a felhasználóval erről a háromról, egyesével, mindegyikhez egy javaslattal és egy mondatos indoklással:

- **Típus:** feature (új funkció) vagy fix (javítás).
- **Név:** a tervező javaslata vagy a felhasználóé. Csak ékezet nélküli kisbetű, szám és kötőjel lehet, például `jegyzet-kereses`.
- **Méret:**
  - **S:** kicsi, egyértelmű változás.
  - **M:** több lépés, de ismert terület.
  - **L:** nagy, kockázatos vagy ismeretlen terület.

Mindegyik döntést add át a tervezőnek, ő írja be a terv fejlécébe, és a méret szerint igazítja a részeket. Ha a felhasználó már korábban kimondta valamelyiket, ne kérdezd meg újra, csak erősítsd meg.

## A K-sorok sorba rendezése

Az átnézés (5.) és a jóváhagyás (6.) előtt hívd meg a Skill eszközzel az `adf-plan-renumber` skillt, ezzel az argumentummal: `$ARGUMENTS`. Egy szkript K1-től sorba rendezi a K-sorokat, és átírja a hivatkozásokat. Ha a skill nem érhető el, mondd meg a felhasználónak, hogy a linkje hiányzik (`.claude/skills/adf-plan-renumber`), és menj tovább nélküle.

## 5. Átnézés (csak M és L méretnél)

Amikor a méret eldőlt, rendeztesd sorba a K-sorokat (lásd fent), utána hívd meg a Skill eszközzel az `adf-plan-review` skillt, ezzel az argumentummal: `$ARGUMENTS`. A skill leírja, hogyan nézesd át a tervet egy új olvasóval, és mit javíttass ki a tervezővel. Utána folytasd a jóváhagyással.

Ha a skill nem érhető el, mondd meg a felhasználónak, hogy az átnéző skill linkje hiányzik (`.claude/skills/adf-plan-review`), és kérdezd meg, átnézés nélkül megyünk-e tovább.

## 6. Jóváhagyás

Csak akkor kérj jóváhagyást, ha nincs több nyitott kérdés. Előbb rendeztesd sorba a K-sorokat (lásd fent). Utána kérd el a tervezőtől a jóváhagyás adatait, a fájlból frissen kiolvasva (az utolsó döntéssel együtt is kérheted). Röviden kapod meg: cím, típus, név, méret, a K-sorok száma, a veszélyes lépések.

**A K-nézet:** M és L méretnél az átnézés már elküldte. S méretnél (nincs átnézés) itt, a jóváhagyás kérése előtt te készítsd el; ez az egyetlen parancs, amelyet te futtatsz.

```
node ${CLAUDE_SKILL_DIR}/view.mjs $ARGUMENTS
```

A szkript kiírja a nézet teljes útvonalát. **Mindkettő kell:** (1) küldd el a fájlt a SendUserFile eszközzel (`display: render`), hogy Remote Controlnál a telefonon is meglegyen. Ez az eszköz gyakran halasztott (deferred), vagyis a neve ott van a listában, de még nincs betöltve: ilyenkor előbb töltsd be a ToolSearch eszközzel (`select:SendUserFile`), és utána küldd el. Csak akkor hagyd ki, ha a ToolSearch sem találja. (2) Utána írd ki a szkript „Megnyitás:” sorában kapott `file:///…` linket is, hogy a számítógépen rá lehessen kattintani. Ha a szkript szerint a tervben még van nyitott kérdés, előbb azt zárjátok le; ha hibát ad, mondd el, és menj tovább nélküle.

A K-sorokat ne írd ki, és ne foglald össze: a felhasználó a fájlból vagy a K-nézetből olvassa őket. Egy rövid üzenetben írd meg a címet, a típust, a nevet, a méretet, a veszélyes lépéseket (vagy hogy nincs ilyen), és hogy a feltételek a `$ARGUMENTS/plan.md` „Kész, ha…” részében vannak, és hogy a K-nézetet elküldted (ha volt átnézés, azt az átnézés küldte), majd kérdezd meg: „Így jóváhagyod?”

- **Ha igen:** mondd meg, hogy a terv elkészült, ki lehet lépni (`/exit`), és a mentés a `pnpm adf plan:save` paranccsal történik. Vázlatnál ez áthelyezi a tervet a végleges helyére, branchet hoz létre és commitol; mentett tervnél csak a változást commitolja. Ezt ne te futtasd. Itt a munkád véget ér.
- **Ha nem:** kérdezd meg, min változtassunk, írasd át a tervet, és kérj újra jóváhagyást.
