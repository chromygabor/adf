---
name: adf-plan-review
description: Egy terv független átnézése a tervező beszélgetésben, egy friss, csak olvasó al-ügynökkel; a végén elküldi a terv K-nézetét. Csak akkor fusson, ha a felhasználó kéri (/adf-plan-review), vagy ha az adf-plan átnézési lépése hívja.
allowed-tools: Bash(node *adf-plan-review/view.mjs *)
---

# Egy terv átnézése

A terv mappája a projekt gyökeréhez képest: „$ARGUMENTS”

**Melyik tervet nézzük át:**

- Ha az idézőjelek között van valami, az a terv mappája, a terv a benne lévő `plan.md`.
- Ha nincs, ennek a beszélgetésnek a tervét: azt a mappát, amelyet a `/adf-plan` kapott.
- Ha ez sem derül ki, vagy a mappa nem `docs/`-szal kezdődik, kérdezd meg a felhasználót, melyik terv mappáját nézzük át, és várd meg a választ.

Magyarul, egyszerűen és röviden fogalmazz.

## Amit nem szabad

- **Te csak a felhasználóval beszélsz.** Fájlt ne olvass, ne keress és ne írj, paranccsal sem. Az egyetlen kivétel a K-nézet szkriptje (lent). Az átnézést és a javítást al-ügynökök végzik. Amíg egy al-ügynök dolgozik, ne kérdezz: mondd meg röviden, mire várunk, és állj meg. Az eredmény magától megérkezik.
- Az átnéző semmit nem módosít.
- A terv mappáján kívül semmi nem változhat, csak a K-nézet fájlja, amelyet a szkript ír. Branch, worktree és commit sem készülhet, és a mappát se helyezd át.

## 1. Átnézés

Indíts egy új olvasót (Explore típusú al-ügynök, csak olvas), ne a tervezőt, és ne forkot. Csak ezt a kitöltött összefoglalót kapja:

```
Előbb olvasd el, és tartsd be: ${CLAUDE_SKILL_DIR}/reviewer-guide.hu.md
Terv: [a terv mappája]/plan.md
A tervező útmutatója (a K-sor szabályokhoz): ${CLAUDE_SKILL_DIR}/../adf-plan/planner-guide.hu.md
Projektdokumentumok: [útvonal és fejezet, pontosvesszővel elválasztva]
```

**A projektdokumentumokat te nevezed meg:** melyik leírás melyik fejezete érinti a tervet. Ezt a projekt CLAUDE.md-jében lévő térképből tudod, amely magától betöltődött. Csak az útvonalat és a fejezetet add meg, a tartalmát ne. Ha nincs ilyen térkép, ezt írd a sorba: „nincs térkép: keresd meg a projekt fő leírásait, és csak a tervet érintő fejezeteket olvasd el”.

Ha ebben a beszélgetésben már volt átnézés, adj hozzá egy sort: „Azóta változott: […]”, hogy főleg azt nézze.

## 2. Az eredmény

Az átnéző jelentését válogasd két csoportba:

- **Egyértelmű hiba:** a javítása nem érint olyat, amiről a felhasználó dönt. Ezeket javíttasd ki a tervezővel.
- **A felhasználó döntése:** amit a feature használója látni fog, vagy amit később nehéz visszacsinálni (például adatok szerkezete, törlés, külső szolgáltatás). Ezeket kérdezd meg, egyesével, mindegyikhez egy javaslattal. A választ add át a tervezőnek.

Ha nincs érdemi hiba, ezt mondd ki röviden, és jöhet a K-nézet. Különben két-három mondatban mondd el a felhasználónak, mit talált az átnéző, és mit javíttatsz.

## A tervező

Ha ebben a beszélgetésben már dolgozik tervező, annak küldd a javítandókat (SendMessage), csak a változást. Ha nincs ilyen (például új beszélgetésben), vagy nem érhető el, indíts újat (general-purpose típusú al-ügynök, soha nem fork). Csak ezt kapja:

```
Előbb olvasd el, és tartsd be: ${CLAUDE_SKILL_DIR}/../adf-plan/planner-guide.hu.md
Terv: [a terv mappája]/plan.md
Projektdokumentumok: [ugyanaz, mint az átnézőnél]
Változás: [a javítandók és a felhasználó döntései, soronként egy, az okukkal]
```

A többit a tervből olvassa ki. Egyszerre csak egy tervező dolgozhat. A tervező kérdéseit te teszed fel a felhasználónak. Ha nem tudott menteni, előbb ezt oldjátok meg a felhasználóval.

## A K-nézet

Amikor az átnézés lefutott, a javítások megvannak, és nincs több nyitott kérdés, készítsd el a terv K-nézetét, és küldd el a felhasználónak. Ez egy HTML-fájl: táblázat arról, melyik lépés melyik K-sorokat építi meg, alatta a K-sorok részenként. A felhasználó a telefonján is megnézheti.

- **Ha maradt nyitott kérdés**, a nézet ne készüljön el; ezt egy mondatban mondd meg.
- **Ha dolgozik tervező**, előbb várd meg a visszajelzését.

1. Hívd meg a Skill eszközzel az `adf-plan-renumber` skillt, a terv mappájával, hogy a nézetben sorban legyenek a K-sorok.
2. Futtasd ezt, a mappát behelyettesítve:

   ```
   node ${CLAUDE_SKILL_DIR}/view.mjs [a terv mappája]
   ```

   A szkript a `docs/drafts/.views/` mappába írja a nézetet (ez nem kerül commitba), és kiírja a teljes útvonalát. Ha a tervben még van nyitott kérdés, nem készít nézetet, és ezt kiírja: ezt mondd meg egy mondatban. Ha hibát ad, mondd el a hibát.
3. **Küldés:** **Mindkettő kell:** (1) küldd el a fájlt a SendUserFile eszközzel (`display: render`), hogy Remote Controlnál a telefonon is meglegyen. Ez az eszköz gyakran halasztott (deferred), vagyis a neve ott van a listában, de még nincs betöltve: ilyenkor előbb töltsd be a ToolSearch eszközzel (`select:SendUserFile`), és utána küldd el. Csak akkor hagyd ki, ha a ToolSearch sem találja. (2) Utána írd ki a szkript „Megnyitás:” sorában kapott `file:///…` linket is, hogy a számítógépen rá lehessen kattintani. Egy mondatban mondd meg, hogy a nézet gépileg készült a tervből, és ha a szkript lefedetlen K-sort jelzett, azt is.

## Vége

- **Ha az `adf-plan` hívott:** ott folytasd, ahol abbamaradt.
- **Ha a felhasználó hívott:** mondd meg, hogy az átnézés kész, változott-e a terv, és hogy a K-nézetet elküldted (vagy miért nem). A mentés és a commit nem a te dolgod.
