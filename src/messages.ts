// Az adf minden szövege itt van, hogy az angol változat később könnyen mellé kerüljön.

const HELP = `Használat: pnpm adf <parancs>

  feature:start <név>   egy új feature megtervezése, vagy a félbehagyott terv folytatása
  hello                 kiírja, hogy a bekötés működik, és honnan fut az adf
  --version             verzió
  --help                ez a súgó`;

export const messages = {
  help: HELP,
  hello: (version: string, adfRoot: string, cwd: string) =>
    `Hello World! Az adf működik.\n\n  verzió:       ${version}\n  az adf helye: ${adfRoot}\n  innen hívtad: ${cwd}`,
  unknownCommand: (command: string) => `Ismeretlen parancs: ${command}\n\n${HELP}`,

  notGitRepo: (cwd: string) =>
    `Ez a mappa nincs git-repóban: ${cwd}\nAz adf-et a projekt mappájából indítsd.`,
  invalidName: `Egy nevet kell megadni. A név csak ékezet nélküli kisbetűből, számból és kötőjelből állhat.
Például: pnpm adf feature:start jegyzet-kereses`,
  missingSkill: (skillFile: string) =>
    `Nem található a tervező skill: ${skillFile}
A linkje hiányzik, vagy rossz helyre mutat. Először futtasd ezt: pnpm install
Ha utána is ezt látod, létre kell hozni a linket. A parancsa az adf index.html fájljában van,
„A skill linkjének létrehozása” címnél.`,
  continuing: (plan: string) => `Ehhez a névhez már van terv, azt folytatjuk: ${plan}`,
  missingClaude: `Nem található a claude parancs. Telepíteni kell a Claude Code-ot, utána próbáld újra.
Útmutató: https://code.claude.com/docs`,
  claudeFailed: (reason: string) => `A claude parancsot nem sikerült elindítani: ${reason}`,
  planReady: (plan: string, name: string) =>
    `A terv itt van: ${plan}\nFolytatni ugyanezzel a paranccsal lehet: pnpm adf feature:start ${name}`,
  noPlan: (name: string) =>
    `Nem készült terv. Újrakezdeni ugyanezzel a paranccsal lehet: pnpm adf feature:start ${name}`,
};
