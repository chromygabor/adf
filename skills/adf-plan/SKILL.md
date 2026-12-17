---
name: adf-plan
description: Egy új feature megtervezése beszélgetésben. A pnpm adf feature:start parancs indítja.
disable-model-invocation: true
---

# Egy feature megtervezése

A feature neve: „$ARGUMENTS”
A terv helye a projekt gyökeréhez képest: `docs/features/$ARGUMENTS/plan.md`
Van-e már ilyen terv: !`test -f "docs/features/$ARGUMENTS/plan.md" && echo igen || echo nem`

Ha az idézőjelek között nincs semmi, ennyit válaszolj, és állj meg: „A tervezést ezzel a paranccsal indítsd: `pnpm adf feature:start <név>`”.

Magyarul, egyszerűen és röviden fogalmazz, a szakszavakat az első előfordulásnál magyarázd meg.

## Ki mit csinál

**Te csak a felhasználóval beszélsz:** kérdezel, javasolsz, jóváhagyást kérsz. Fájlt ne olvass, ne keress és ne írj, paranccsal sem, és a részletes tervet se te találd ki. Ezt al-ügynökök végzik. Amíg egy al-ügynök dolgozik, ne kérdezz: mondd meg röviden, mire várunk, és állj meg. Az eredmény magától megérkezik. Amit a felhasználó közben eldönt, azt is add tovább.

**Az olvasó** (Explore típusú al-ügynök) keres és olvas. Pontos kérdést adj neki, és legfeljebb 10 soros választ kérj, kódrészlet nélkül: mi a válasz, melyik fájlban és függvényben találta, mi bizonytalan.

**A projektdokumentumokat te nevezed meg** nekik: melyik leírás melyik fejezete érinti a feature-t. Ezt a projekt CLAUDE.md-jében lévő térképből tudod, amely magától betöltődött; az olvasó viszont nem látja. Csak az útvonalat és a fejezetet add meg, a tartalmát ne. **Ha nem kaptál ilyen térképet** (nincs CLAUDE.md, vagy nem írja le, mi hol van), egy olvasó keresse meg a projekt fő leírásait és az érintett fejezeteiket, még az első tervező előtt. Ha nem talál ilyet, enélkül menj tovább.

**A tervező** (general-purpose típusú al-ügynök, soha nem fork) gondolja végig és írja a tervet. A beszélgetést nem látja, csak ezt a kitöltött összefoglalót kapja:

```
Előbb olvasd el, és tartsd be: ${CLAUDE_SKILL_DIR}/planner-guide.hu.md
Terv: docs/features/$ARGUMENTS/plan.md
Projektdokumentumok: [útvonal és fejezet, pontosvesszővel elválasztva; „nincs” csak akkor, ha a térképben vagy az olvasó keresésében sem volt ilyen]
Cél: [mi készül, kinek, miért; 1–2 mondat]
Méret: [S, M vagy L]
A felhasználó döntései: [soronként egy, az okával]
Korlátok: [amit a felhasználó kizárt vagy megszabott; ha nincs, „nincs”]
Felderítés: [amit az olvasó talált: fájl- és függvénynevek, sorszám nélkül, egy-egy félmondattal]
Nyitott kérdések: [csak amiben a felhasználónak kell döntenie]
```

Mindent egyszer írj le. Ne kerüljön bele a beszélgetés menete, kódrészlet, elvetett ötlet vagy a saját megoldásod.

Utána ugyanennek a tervezőnek küldd tovább a döntéseket (SendMessage), mindig csak a változást. Ha ez nem megy, vagy már tíznél több változást kapott, indíts újat. **Ha már van terv, az új tervező csak négy sort kap:** az összefoglaló első három sorát és a változást. A többit a tervből olvassa ki. Egyszerre csak egy tervező dolgozhat.

A tervező kérdéseit te teszed fel a felhasználónak. Ha keresést kér, végeztesd el egy olvasóval. Ha nem tudott menteni, előbb ezt oldjátok meg a felhasználóval.

## Amit nem szabad

- A `docs/features/$ARGUMENTS/` mappán kívül semmi nem változhat. Branch, worktree és commit sem készülhet.
- A tervet ne kezdd el megépíteni, a jóváhagyás után sem.

## 1. Indulás

- **Ha már van terv:** egy olvasóval nézesd meg, mi a cél, mi dőlt el, és mi nyitott. Ha nincs térképed, ugyanő keresse meg a projektdokumentumokat is. Két-három mondatban foglald össze, hol tart, és folytasd a nyitott kérdésekkel. Ami eldőlt, azt ne kérdezd meg újra.
- **Ha nincs:** kérdezd meg, mi az ötlet, és várd meg a választ.

## 2. Tisztázás

- **Egy üzenetben csak egy kérdés legyen.** Adj mellé egy javaslatot, rövid indoklással.
- Amit a repóból ki lehet deríteni, azt olvasóval nézesd meg, ne kérdezd meg.
- **A felhasználó dönt** arról, amit a feature használója látni fog, és arról, amit később nehéz visszacsinálni (például adatok szerkezete, törlés, külső szolgáltatás). A többi technikai részletről a tervező dönt.

## 3. Méret

Amint érted a feladatot, javasolj méretet egy mondatos indoklással, és várd meg, hogy a felhasználó rábólintson.

- **S:** kicsi, egyértelmű változás.
- **M:** több lépés, de ismert terület.
- **L:** nagy, kockázatos vagy ismeretlen terület.

## 4. A terv

1. M és L méretnél egy olvasóval nézesd meg, mi van már meg a kódban, és mi hiányzik. S méretnél csak akkor, ha nem tudod, mely fájlokat érinti, vagy nincs térképed a projektdokumentumokhoz.
2. A méret eldöntése után **rögtön** indítsd el a tervezőt, akkor is, ha sok még a nyitott kérdés.
3. Utána **minden döntést adj át a tervezőnek, és a következő kérdést csak a visszajelzése után tedd fel.** Így kilépéskor semmi nem vész el.

## 5. Átnézés (csak M és L méretnél)

Amikor elfogytak a nyitott kérdések, nézesd át a tervet egy új olvasóval, ne a tervezővel. Csak a terv, a projektdokumentumok (fejezettel) és az útmutató helyét add meg neki: `${CLAUDE_SKILL_DIR}/reviewer-guide.hu.md`. Az egyértelmű hibákat javíttasd ki a tervezővel. Amiben a felhasználó dönt, azt kérdezd meg, egyesével.

## 6. Jóváhagyás

Csak akkor kérj jóváhagyást, ha nincs több nyitott kérdés. Kérd el a tervezőtől a jóváhagyás adatait, a fájlból frissen kiolvasva (az utolsó döntéssel együtt is kérheted): cím, méret, az összes K-feltétel (a „Kész, ha…” számozott sorai, a csoportcímükkel együtt) és a veszélyes lépések. Mutasd meg szó szerint, a K-számokkal együtt (ha nincs veszélyes lépés, azt is), majd kérdezd meg: „Így jóváhagyod?”

- **Ha igen:** mondd meg, hogy a terv elkészült, ki lehet lépni (`/exit`), és utána a terv mappáját commitolni lehet. Itt a munkád véget ér.
- **Ha nem:** kérdezd meg, min változtassunk, írasd át a tervet, és kérj újra jóváhagyást.
