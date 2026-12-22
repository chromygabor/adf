// Az adf minden szövege itt van, hogy az angol változat később könnyen mellé kerüljön.

import type { Draft } from './drafts.ts';
import type { SavedPlan } from './saved-plan.ts';

const HELP = `Használat: pnpm adf <parancs>

  feature:start [név]   egy új terv indítása, egy vázlat vagy a branch mentett tervének folytatása
                        (név nélkül: választólista)
    --resume            a terv előző beszélgetését folytatja, nem újat kezd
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
  invalidName: `Legfeljebb egy nevet lehet megadni. A név csak ékezet nélküli kisbetűből, számból és kötőjelből állhat.
Például: pnpm adf feature:start jegyzet-kereses
Név nélkül is indítható: pnpm adf feature:start
Az előző beszélgetés folytatása: pnpm adf feature:start <vázlat> --resume`,
  missingSkill: (skillFile: string) =>
    `Nem található a tervező skill: ${skillFile}
A linkje hiányzik, vagy rossz helyre mutat. Először futtasd ezt: pnpm install
Ha utána is ezt látod, létre kell hozni a linket. A parancsa az adf index.html fájljában van,
„A skill linkjének létrehozása” címnél.`,
  missingReviewSkill: (skillFile: string) =>
    `Figyelem: nem található az átnéző skill: ${skillFile}
A tervezés mehet nélküle, de a tervet nem lehet átnézetni (/adf-plan-review).
A link létrehozásának parancsa az adf index.html fájljában van, „A skill linkjének létrehozása” címnél.`,
  missingRenumberSkill: (skillFile: string) =>
    `Figyelem: nem található a K-sorokat számozó skill: ${skillFile}
A tervezés mehet nélküle, de a K-sorokat nem lehet sorba rendezni (/adf-plan-renumber).
A link létrehozásának parancsa az adf index.html fájljában van, „A skill linkjének létrehozása” címnél.`,
  missingVisualizeSkill: (skillFile: string) =>
    `Figyelem: nem található a K-nézetet készítő skill: ${skillFile}
A tervezés mehet nélküle, de a K-nézetet átnézés nélkül nem lehet elkészíteni (/adf-plan-visualize).
A link létrehozásának parancsa az adf index.html fájljában van, „A skill linkjének létrehozása” címnél.`,
  // A --resume-nál minden sor folytatható beszélgetés, ezért ott nincs jelölés, és „Új terv” sincs.
  // A mentett terv (ha van) az első sor, utána jönnek a vázlatok.
  draftList: (drafts: Draft[], resume = false, saved?: SavedPlan) => {
    const offset = saved ? 1 : 0;
    const resumable = (session?: string) => (session && !resume ? '  · a beszélgetés is folytatható (--resume)' : '');
    return [
      resume ? 'Folytatható beszélgetések:' : saved ? 'Folytatható tervek:' : 'Folytatható vázlatok:',
      ...(saved
        ? [`  1. mentett terv: ${saved.title ?? 'még nincs címe'} (${saved.branch})${resumable(saved.session)}`]
        : []),
      ...drafts.map(
        (d, i) =>
          `  ${i + offset + 1}. ${d.id}  ${d.title ?? 'még nincs címe'}  (${formatDate(d.modified)})${resumable(d.session)}`,
      ),
      ...(resume ? [] : [`  ${drafts.length + offset + 1}. Új terv`]),
    ].join('\n');
  },
  draftPrompt: 'Írd be a számát, és nyomj Entert (kilépés: Ctrl+C): ',
  noSuchChoice: (answer: string) => `Nincs ilyen lehetőség: „${answer}”. Egy számot írj a listából.`,
  pickCancelled: 'Kiléptél, nem indult tervezés.',
  notTerminal: (drafts: Draft[], resume = false, saved?: SavedPlan) =>
    [
      'A választólistához terminál kell, de a bemenet nem terminál.',
      `Add meg, melyik tervet folytatod: pnpm adf feature:start <vázlat>${resume ? ' --resume' : ''}`,
      ...(saved ? [`A mentett terv: ${saved.name} (${saved.branch})`] : []),
      ...(drafts.length ? [`A vázlatok: ${drafts.map((d) => d.id).join(', ')}`] : []),
    ].join('\n'),
  // A név egy másik branch mentett tervéé lehet; branchet az adf magától nem vált.
  otherBranch: (name: string, branches: string[]) =>
    `Nincs ilyen vázlat: docs/drafts/${name}, de van ilyen branch: ${branches.join(', ')}
A mentett terv csak a saját branchén folytatható. Válts rá, és indítsd újra:
${branches.map((b) => `  git switch ${b}`).join('\n')}
  pnpm adf feature:start ${name}`,
  noDraft: (draft: string) =>
    `Nincs ilyen vázlat: ${draft}
A --resume csak meglévő vázlat beszélgetését folytatja. Kapcsoló nélkül új terv indul: pnpm adf feature:start`,
  noSession: (draft: string, id: string, saved = false) =>
    `Ehhez a ${saved ? 'mentett tervhez' : 'vázlathoz'} nincs folytatható beszélgetés: ${draft}
Kapcsoló nélkül új beszélgetés indul, és a terv a fájlból folytatódik: pnpm adf feature:start ${id}`,
  noSessions: `Nincs folytatható beszélgetés. Kapcsoló nélkül indítsd: pnpm adf feature:start`,
  starting: (plan: string) => `Új terv indul: ${plan}`,
  continuing: (plan: string) => `Ezt a tervet folytatjuk: ${plan}`,
  continuingSaved: (plan: string, branch: string) => `Ezt a mentett tervet folytatjuk: ${plan} (${branch})`,
  resuming: (plan: string) => `Az előző beszélgetést folytatjuk: ${plan}`,
  missingClaude: `Nem található a claude parancs. Telepíteni kell a Claude Code-ot, utána próbáld újra.
Útmutató: https://code.claude.com/docs`,
  claudeFailed: (reason: string) => `A claude parancsot nem sikerült elindítani: ${reason}`,
  planReady: (plan: string, id: string) =>
    `A terv itt van: ${plan}
Folytatni így lehet: pnpm adf feature:start ${id} (vagy név nélkül, a listából)
Ugyanezt a beszélgetést így: pnpm adf feature:start ${id} --resume
A jóváhagyott terv mentése: pnpm adf plan:save`,
  savedPlanReady: (plan: string, saved: SavedPlan) =>
    `A terv itt van: ${plan} (${saved.branch})
Folytatni így lehet: pnpm adf feature:start ${saved.name} (vagy név nélkül, a listából)
Ugyanezt a beszélgetést így: pnpm adf feature:start ${saved.name} --resume`,
  savedPlanMissing: (plan: string) => `A terv nincs meg: ${plan}. A mappáját az adf nem törölte; a git mutatja, mi történt.`,
  // A feature:start nem commitol: a mentett terv változását a plan:save commitolja.
  uncommitted: (saved: SavedPlan, current: string | undefined) =>
    current === saved.branch
      ? `A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save`
      : `A terv változott, és nincs commitolva. A commitja a ${saved.branch} branchen: git switch ${saved.branch}, utána pnpm adf plan:save`,
  noPlan: (id?: string) => `Nem készült terv. Újrakezdeni így lehet: pnpm adf feature:start${id ? ` ${id}` : ''}`,
};

function formatDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
