---
name: adf-plan-visualize
description: Egy terv K-nézetének elkészítése és elküldése átnézés nélkül; előbb sorba rendezi a K-sorokat, nyitott kérdés mellett is lefut. Csak akkor fusson, ha a felhasználó kéri (/adf-plan-visualize).
allowed-tools: Bash(node *adf-plan-visualize/visualize.mjs *)
---

# A K-nézet átnézés nélkül

A terv mappája a projekt gyökeréhez képest: „$ARGUMENTS”

**Melyik terv nézetét készítjük:**

- Ha az idézőjelek között van valami, az a terv mappája.
- Ha nincs, ennek a beszélgetésnek a tervét: azt a mappát, amelyet a `/adf-plan` kapott.
- Ha ez sem derül ki, kérdezd meg a felhasználót, melyik terv mappája, és várd meg a választ.

Magyarul, egyszerűen és röviden fogalmazz.

## Amit nem szabad

- Fájlt ne olvass, ne keress és ne írj, paranccsal sem. Csak a szkriptet futtasd.
- Commit és branch nem készül.

## Menet

1. **Ha ebben a beszélgetésben dolgozik egy tervező al-ügynök**, várd meg a visszajelzését, hogy közben ne írja a tervet. Addig mondd meg röviden, mire várunk, és állj meg.
2. Futtasd ezt, a mappát behelyettesítve:

   ```
   node ${CLAUDE_SKILL_DIR}/visualize.mjs [a terv mappája]
   ```

   A szkript ugyanazt a kódot futtatja, mint az `adf-plan-renumber` és az `adf-plan-review` vége: előbb sorba rendezi a K-sorokat, aztán a `docs/drafts/.views/` mappába írja a nézetet (ez nem kerül commitba), és kiírja a teljes útvonalát. Nyitott kérdés mellett is elkészül; ilyenkor a nézet tetején egy sáv mondja meg, hány kérdés van még. Ha hibát ad (például ismétlődő K-szám), mondd el a hibát; a javítás a tervező dolga.
3. **Ha volt tervező, és a számok változtak**, szólj neki (SendMessage): „A K-sorokat a szkript újraszámozta. Olvasd újra a plan.md-t, mielőtt írsz bele.” Ha hiányzó hivatkozást vagy le nem fedett K-sort jelzett a szkript, azt is add át neki javításra.
4. **Küldés:** **Mindkettő kell:** (1) küldd el a fájlt a SendUserFile eszközzel (`display: render`), hogy Remote Controlnál a telefonon is meglegyen. Ez az eszköz gyakran halasztott (deferred), vagyis a neve ott van a listában, de még nincs betöltve: ilyenkor előbb töltsd be a ToolSearch eszközzel (`select:SendUserFile`), és utána küldd el. Csak akkor hagyd ki, ha a ToolSearch sem találja. (2) Utána írd ki a szkript „Megnyitás:” sorában kapott `file:///…` linket is, hogy a számítógépen rá lehessen kattintani.

## Vége

Egy-két mondatban: a nézetet elküldted (vagy miért nem), gépileg készült a tervből, hány K-sor kapott új számot (a párokat ne sorold fel), és ha volt, a lefedetlen K-sorok és a nyitott kérdések száma.
