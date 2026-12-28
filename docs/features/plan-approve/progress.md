# plan-approve: haladás

### 1. Ellenőrzések és a napló olvasása · ✅
<!-- adf:progress — One entry per plan step. Status: ⏳ in progress, ✅ done, 🛑 blocked. -->
Ellenőrzés (tesztek, piros): `pnpm typecheck` → nincs típushiba; `pnpm test` → 213 teszt, 176 zöld (a régiek mind), 37 piros (mind új).

Ellenőrzés (kód, zöld): `pnpm typecheck && pnpm test` → nincs típushiba; 213 teszt, mind zöld. Tesztcommit: 8f465af, a `tests/` azóta nem változott.

A piros tesztek bukásának oka a hiányzó működés volt:
- `tests/plan-approve.test.ts`, 32 teszt (K1–K9, K17–K23, K25–K38, a `-m` értéke és az ellenőrzések sorrendje): az üres váz „plan:approve: nincs kész” hibája.
- `tests/plan-approve.test.ts`, 1 teszt: a súgóban még nem volt `plan:approve`.
- `tests/renumber.test.ts` és `tests/view.test.ts`, 2-2 teszt: a régi elemzőt megtévesztette a jelölő korábbi említése és a kódblokkban álló `## ` sor.

Amit érdemes tudni:
- Minden hibaeset terminál nélkül is lefut, az alapeseteik valódi ál-terminálban is: ott derül ki, hogy a parancs nem kérdez.
- A tesztek a teljes kimenetet hasonlítják, a tördeléstől eltekintve: más szöveg nem jelenhet meg mellette.
- Az `inTerminal` új `redirect` beállítása külön ellenőrizve: csak a bemenetet, illetve csak a kimenetet veszi el a termináltól.
- A K23 az első átnézés után bővült: S méretnél az `adf:` név puszta említése a cím alatt nem számít jelölőnek.
- K27, a felhasználó döntése (2026-12-28): ha a naplósor érvényes JSON, de nem objektum (`[]`, `5`), a hiba oka „nem JSON-objektum”.
- K29, a felhasználó döntése (2026-12-28): az alakra jó, de nem létező dátum (`2026-13-45`, `2026-02-30`) is hibás sor, a K29 szövegével.
- Jelölő, a felhasználó döntése (2026-12-28): csak az a sor eleji megjegyzés jelölő, ahol a `<!--` után rögtön (szóköz lehet közte) az `adf:` név jön. Ha a megjegyzés csak a szövege közben említi, nem jelölő.
- K31, a felhasználó döntése (2026-12-28): a csak szóközökből álló naplósor üres sornak számít, ugyanazzal a szöveggel.
- **A 2. lépésnek:** ha minden ellenőrzés jó és van terminál, a parancs most „még nincs kész” hibával, 1-es kóddal áll meg (`approveNotReady`); ezt kell kiváltani. A `parseArgs` a megjegyzést már visszaadja, de még semmi nem használja.
- Már itt elkészült, de a tesztje a 2. lépésé: az üres napló nem hiba (K14), az S méretű terv átengedése (K24), és az elemző része a K12-ből és a K13-ból.
- Behúzott `<!-- adf:… -->` nem jelölő: a terv szerint a jelölő „csak a sor elején” áll. Teszt nincs rá.
- A `code` sor nem szöveges `note` mezője nem hiba: a terv szerint a `note`-ot csak a `plan` sornál kell nézni, „a `code` sor többi mezőjét a `code:approve` terve dönti el”. Teszt nincs rá.
- Megjegyzésben álló `## ` sor sem cím, mint a kódblokkban álló: különben K-sorok maradnának ki szó nélkül. Teszt nincs rá.
- Az `editableParts` a hosszabb (négy backtickes) kódblokkot nem kezeli külön: a benne álló három backtickes sor lezárja. Ez régi korlát, a terv szerint a függvény nem változik.
- A számozó a részcím K-listájánál a kódblokkban álló `#` kezdetű sort még a rész végének veszi (`renumber.mjs`); a lépés ezt nem kéri, ezért nem változott.
- A gitignore-olt `plan.md` vagy `approvals.jsonl` nem számít nem commitolt változásnak, mert a `git status` nem mutatja (`hasChanges`).
