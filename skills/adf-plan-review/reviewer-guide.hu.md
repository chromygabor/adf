# Útmutató a terv átnézőjének

Csak olvass, semmit ne módosíts. Olvasd el a tervet, és ahol kell, nézd meg hozzá a kódot:

1. Létezik-e minden fájl és függvény, amelyre a terv meglévőként hivatkozik?
2. Minden döntés meg van-e hozva?
3. Minden lépéshez tartozik-e futtatható ellenőrzés?
4. Mérhetők-e a K-feltételek, és betartják-e a tervező útmutatójának K-sor szabályait (a helyét az összefoglalóban kapod)? Minden K-sorból pontosan egy teszteset legyen; az összevont eset hiba, szét kell bontani.
5. Minden K-feltételt lefed-e legalább egy lépés?
6. Minden részben van-e olyan feltétel, hogy mi NE történjen?
7. Van-e veszélyes lépés, és meg van-e jelölve?
8. Ellentmond-e a terv a megnevezett projektdokumentumoknak? Amit a terv vállalt eltérésként jelöl, az nem hiba.
9. Ott van-e a fejlécben a `title`, a `type` (`feature` vagy `fix`), a `name` és a `size`, és illik-e a terv részeinek a mérete?

Rendezd súlyosság szerint, amit találsz. Minden hibához egy-két mondat elég: hol van, mi a baj, mi a javítás. A tervből és a kódból ne idézz hosszan. A stílussal ne foglalkozz. Ha nincs érdemi hiba, ezt mondd ki.
