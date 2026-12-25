# agentic-development-framework (`adf`)

Általános fejlesztői parancssori eszköz (`pnpm adf …`) és Claude Code skillek egy munkafolyamathoz, amelyben az ügynökök dolgoznak, az ember pedig irányít és jóváhagy. Bármilyen projektbe be lehet húzni; az első használója az eLearning projekt.

## Mi hol van

Ez csak térkép. A nagy fájlokból (`TERV.md`, `index.html`, `epites/`) csak az érintett részt olvasd el.

| Hely | Mi van benne | Mikor kell |
|---|---|---|
| `TERV.md` | a döntések és az okaik; **ez az irányadó** | minden tervezés előtt, az érintett fejezet (lent) |
| `epites/` | az építési szakaszok részletes tervei. **Elavult** (2026-12-18): a tervezés menete megváltozott, a felhasználó egyelőre lépésről lépésre halad; ahol eltér, a `TERV.md` az irányadó | csak háttérnek, ha egy régi döntés okát keresed |
| `docs/drafts/<vázlat>/plan.md` | a készülő tervek vázlatai (gitignore-olt); a `pnpm adf plan:save` helyezi át őket | ha egy tervet folytatsz |
| `docs/features/<név>/plan.md` | egy-egy mentett feature terve | ha azon a feature-ön dolgozol |
| `projektek/elearning.md` | az eLearning adatai: parancsok, portok, mentés, élesítés, hiányok. **Csak helyi fájl** (gitignore-olt, mert a repó nyilvános) | ha a munka az eLearninget is érinti |
| `index.html` | tananyag: a munkafolyamat magyarázata példákkal, másolható parancsok | ha a leírt működés változik; a szerkesztés szabályai a fájl elején vannak |
| `skills/adf-plan/` | a tervező skill, a tervsablon, a tervező útmutatója, a K-nézet belépője S méretnél (`view.mjs`) | ha a tervezés menete változik |
| `skills/adf-plan-review/` | a tervátnéző skill (`/adf-plan-review`), az átnéző útmutatója és a K-nézet szkriptje (`view.mjs`) | ha a tervátnézés vagy a K-nézet változik |
| `skills/adf-plan-renumber/` | a K-sorokat számozó skill (`/adf-plan-renumber`) és a szkriptje (`renumber.mjs`) | ha a K-sorok számozása változik |
| `skills/adf-plan-visualize/` | a K-nézet átnézés nélkül (`/adf-plan-visualize`); a belépője (`visualize.mjs`) a `renumber.mjs` és a `view.mjs` kódját hívja | ha a K-nézet átnézés nélküli útja változik |
| `skills/shared/` | a K-sorok közös elemzője (`plan-k.mjs`), a `renumber.mjs` és a `view.mjs` is ezt használja; nem skill | ha a K-sorok vagy a „Lefedi” sorok formája változik |
| `src/`, `bin/adf.ts` | a parancsok kódja: elosztás a `cli.ts`-ben, minden szöveg a `messages.ts`-ben | ha egy parancs változik |
| `tests/` | a parancsok tesztjei, ál-`claude`-dal | ha a kód változik |

A `TERV.md` fejezetei:

- **1–2.** alapelvek, háromszintű felépítés
- **3.** döntések: 3.1 tervezés, `plan:start`, vázlat, `plan:save` (1.x, főleg 1.23–1.27, 1.32) · 3.2 építés, tesztek, worktree (2.x) · 3.3 jóváhagyás és kiadás (3.x) · 3.4 költség (4.x) · 3.5 az eszköz, `init`, terjesztés (5.x) · 3.6 a Claude Code lehetőségei
- **4.** a megépítendő parancsok · **5.** fájlformátumok · **6.** nyitott kérdések · **9.** építési sorrend

Egy zárójeles szám (pl. 1.13) a döntés száma a 3. fejezet táblázataiban, a 6/18 pedig a 6. fejezet 18. kérdése. A 3.1–3.6 fejezetet és döntést is jelölhet, a szövegből derül ki, melyik.

## Szabályok

- Tervezés előtt nézd meg a `TERV.md` érintett fejezetét. Ha egy döntés ellentmond neki, jelezd a felhasználónak.
- Ha a `TERV.md` és más leírás eltér, a `TERV.md` az irányadó.
- Kód csak jóváhagyott terv után készül.
- Az `adf` fejlesztésének törzse az `adf-development` branch: a feature-ök ebből indulnak, és ide térnek vissza (5.14).

## Ellenőrzés

- `pnpm test`: a tesztek
- `pnpm typecheck`: a típusellenőrzés
