---
name: adf-plan-renumber
description: Egy terv K-sorainak sorba rendezése (K1-től folyamatosan) és a hivatkozások átírása, egy szkripttel. Csak akkor fusson, ha a felhasználó kéri (/adf-plan-renumber), vagy ha az adf-plan hívja.
allowed-tools: Bash(node *adf-plan-renumber/renumber.mjs *)
---

# A K-sorok sorba rendezése

A terv mappája a projekt gyökeréhez képest: „$ARGUMENTS”

**Melyik tervet rendezzük:**

- Ha az idézőjelek között van valami, az a terv mappája.
- Ha nincs, ennek a beszélgetésnek a tervét: azt a mappát, amelyet a `/adf-plan` kapott.
- Ha ez sem derül ki, kérdezd meg a felhasználót, melyik terv mappáját rendezzük, és várd meg a választ.

Magyarul, egyszerűen és röviden fogalmazz.

## Amit nem szabad

- Fájlt ne olvass és ne írj, a K-számokat ne te írd át. Csak a szkriptet futtasd.
- Commit és branch nem készül.

## Menet

1. **Ha ebben a beszélgetésben dolgozik egy tervező al-ügynök**, várd meg a visszajelzését, hogy közben ne írja a tervet. Addig mondd meg röviden, mire várunk, és állj meg.
2. Futtasd ezt, a mappát behelyettesítve:

   ```
   node ${CLAUDE_SKILL_DIR}/renumber.mjs [a terv mappája]
   ```

3. Egy-két mondatban mondd el a kimenetet: hány K-sor kapott új számot (a párokat ne sorold fel), és ha volt, a nem létező hivatkozásokat és a lépéssel le nem fedett K-sorokat. Ha a szkript hibát ad (például ismétlődő K-szám), mondd el a hibát; a javítás a tervező dolga.
4. **Ha volt tervező, és a számok változtak**, szólj neki (SendMessage): „A K-sorokat a szkript újraszámozta. Olvasd újra a plan.md-t, mielőtt írsz bele.” Ha hiányzó hivatkozást vagy le nem fedett K-sort jelzett a szkript, azt is add át neki javításra.

## Vége

- **Ha az `adf-plan` hívott:** ott folytasd, ahol abbamaradt.
- **Ha a felhasználó hívott:** a fenti összefoglalóval kész vagy.
