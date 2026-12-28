// Az adf minden szövege itt van, hogy az angol változat később könnyen mellé kerüljön.

import type { ApprovalProblem } from './approvals.ts';
import type { Draft } from './drafts.ts';
import type { SavedPlan } from './saved-plan.ts';

const APPROVE_USAGE = 'Használat: pnpm adf plan:approve [-m "megjegyzés"]';

const HELP = `Használat: pnpm adf <parancs>

  plan:start [név]      egy új terv indítása, egy vázlat vagy a branch mentett tervének folytatása
                        (név nélkül: választólista)
    --resume            a terv előző beszélgetését folytatja, nem újat kezd
  plan:save [vázlat vagy név]
                        egy vázlat mentése új branchre (feature/<név> vagy fix/<név>), a terv első
                        commitjával; a branch mentett tervénél a terv változásának commitja
  plan:approve          az aktuális branch mentett tervének jóváhagyása; rákérdez, ezért csak
                        külön terminálból fut, a Claude Code-ból nem
    -m "megjegyzés"     megjegyzés a jóváhagyáshoz
  plan:review [vázlat vagy név]
                        egy terv független átnézése új beszélgetésben (/adf-plan-review)
  plan:visualize [vázlat vagy név]
                        egy terv K-nézetének elkészítése új beszélgetésben, átnézés nélkül
                        (/adf-plan-visualize)
  hello                 kiírja, hogy a bekötés működik, és honnan fut az adf
  --version             verzió
  --help                ez a súgó`;

// Egy hibás naplósor oka.
const APPROVAL_PROBLEMS: Record<ApprovalProblem, string> = {
  empty: 'üres sor',
  json: 'nem érvényes JSON',
  object: 'nem JSON-objektum',
  date: 'a date mező hiányzik vagy rossz',
  type: 'a type mező csak plan vagy code lehet',
  blob: 'a blob mező hiányzik vagy rossz',
  note: 'a note mező csak szöveg lehet',
};

export const messages = {
  help: HELP,
  hello: (version: string, adfRoot: string, cwd: string) =>
    `Hello World! Az adf működik.\n\n  verzió:       ${version}\n  az adf helye: ${adfRoot}\n  innen hívtad: ${cwd}`,
  unknownCommand: (command: string) => `Ismeretlen parancs: ${command}\n\n${HELP}`,

  notGitRepo: (cwd: string) =>
    `Ez a mappa nincs git-repóban: ${cwd}\nAz adf-et a projekt mappájából indítsd.`,
  invalidName: `Legfeljebb egy nevet lehet megadni. A név csak ékezet nélküli kisbetűből, számból és kötőjelből állhat.
Például: pnpm adf plan:start jegyzet-kereses
Név nélkül is indítható: pnpm adf plan:start
Az előző beszélgetés folytatása: pnpm adf plan:start <vázlat> --resume`,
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
  // Az existing a plan:review és a plan:visualize listája: ott sincs --resume és „Új terv”.
  // A mentett terv (ha van) az első sor, utána jönnek a vázlatok.
  draftList: (drafts: Draft[], resume = false, saved?: SavedPlan, existing = false) => {
    const offset = saved ? 1 : 0;
    const resumable = (session?: string) => (session && !resume && !existing ? '  · a beszélgetés is folytatható (--resume)' : '');
    return [
      existing ? 'Tervek:' : resume ? 'Folytatható beszélgetések:' : saved ? 'Folytatható tervek:' : 'Folytatható vázlatok:',
      ...(saved
        ? [`  1. mentett terv: ${saved.title ?? 'még nincs címe'} (${saved.branch})${resumable(saved.session)}`]
        : []),
      ...drafts.map(
        (d, i) =>
          `  ${i + offset + 1}. ${d.id}  ${d.title ?? 'még nincs címe'}  (${formatDate(d.modified)})${resumable(d.session)}`,
      ),
      ...(resume || existing ? [] : [`  ${drafts.length + offset + 1}. Új terv`]),
    ].join('\n');
  },
  draftPrompt: 'Írd be a számát, és nyomj Entert (kilépés: Ctrl+C): ',
  noSuchChoice: (answer: string) => `Nincs ilyen lehetőség: „${answer}”. Egy számot írj a listából.`,
  pickCancelled: 'Kiléptél, nem indult tervezés.',
  notTerminal: (drafts: Draft[], resume = false, saved?: SavedPlan) =>
    [
      'A választólistához terminál kell, de a bemenet nem terminál.',
      `Add meg, melyik tervet folytatod: pnpm adf plan:start <vázlat>${resume ? ' --resume' : ''}`,
      ...(saved ? [`A mentett terv: ${saved.name} (${saved.branch})`] : []),
      ...(drafts.length ? [`A vázlatok: ${drafts.map((d) => d.id).join(', ')}`] : []),
    ].join('\n'),
  // A név egy másik branch mentett tervéé lehet; branchet az adf magától nem vált.
  otherBranch: (name: string, branches: string[], command = 'plan:start') =>
    `Nincs ilyen vázlat: docs/drafts/${name}, de van ilyen branch: ${branches.join(', ')}
A mentett terv csak a saját branchén érhető el. Válts rá, és indítsd újra:
${branches.map((b) => `  git switch ${b}`).join('\n')}
  pnpm adf ${command} ${name}`,
  noDraft: (draft: string) =>
    `Nincs ilyen vázlat: ${draft}
A --resume csak meglévő vázlat beszélgetését folytatja. Kapcsoló nélkül új terv indul: pnpm adf plan:start`,
  noSession: (draft: string, id: string, saved = false) =>
    `Ehhez a ${saved ? 'mentett tervhez' : 'vázlathoz'} nincs folytatható beszélgetés: ${draft}
Kapcsoló nélkül új beszélgetés indul, és a terv a fájlból folytatódik: pnpm adf plan:start ${id}`,
  noSessions: `Nincs folytatható beszélgetés. Kapcsoló nélkül indítsd: pnpm adf plan:start`,
  starting: (plan: string) => `Új terv indul: ${plan}`,
  continuing: (plan: string) => `Ezt a tervet folytatjuk: ${plan}`,
  continuingSaved: (plan: string, branch: string) => `Ezt a mentett tervet folytatjuk: ${plan} (${branch})`,
  resuming: (plan: string) => `Az előző beszélgetést folytatjuk: ${plan}`,
  missingClaude: `Nem található a claude parancs. Telepíteni kell a Claude Code-ot, utána próbáld újra.
Útmutató: https://code.claude.com/docs`,
  claudeFailed: (reason: string) => `A claude parancsot nem sikerült elindítani: ${reason}`,
  planReady: (plan: string, id: string) =>
    `A terv itt van: ${plan}
Folytatni így lehet: pnpm adf plan:start ${id} (vagy név nélkül, a listából)
Ugyanezt a beszélgetést így: pnpm adf plan:start ${id} --resume
A terv mentése új branchre: pnpm adf plan:save ${id}`,
  savedPlanReady: (plan: string, saved: SavedPlan) =>
    `A terv itt van: ${plan} (${saved.branch})
Folytatni így lehet: pnpm adf plan:start ${saved.name} (vagy név nélkül, a listából)
Ugyanezt a beszélgetést így: pnpm adf plan:start ${saved.name} --resume`,
  savedPlanMissing: (plan: string) => `A terv nincs meg: ${plan}. A mappáját az adf nem törölte; a git mutatja, mi történt.`,
  // A plan:start nem commitol: a mentett terv változását a plan:save commitolja.
  uncommitted: (saved: SavedPlan, current: string | undefined) =>
    current === saved.branch
      ? `A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save`
      : `A terv változott, és nincs commitolva. A commitja a ${saved.branch} branchen: git switch ${saved.branch}, utána pnpm adf plan:save`,
  noPlan: (id?: string) => `Nem készült terv. Újrakezdeni így lehet: pnpm adf plan:start${id ? ` ${id}` : ''}`,

  // plan:review és plan:visualize
  skillInvalidArgs: (command: string) =>
    `Legfeljebb egy vázlatot vagy nevet lehet megadni, kapcsoló nincs. A név csak ékezet nélküli kisbetűből, számból és kötőjelből állhat.
Például: pnpm adf ${command} 003
Név nélkül is indítható: pnpm adf ${command}`,
  skillMissing: (skillFile: string) =>
    `Nem található a parancs skillje: ${skillFile}
A link létrehozásának parancsa az adf index.html fájljában van, „A skill linkjének létrehozása” címnél.`,
  skillNoPlans: 'Nincs még terv. Tervezni így lehet: pnpm adf plan:start',
  skillNotTerminal: (command: string, drafts: Draft[], saved?: SavedPlan) =>
    [
      'A választólistához terminál kell, de a bemenet nem terminál.',
      `Add meg, melyik tervről van szó: pnpm adf ${command} <vázlat vagy név>`,
      ...(saved ? [`A mentett terv: ${saved.name} (${saved.branch})`] : []),
      ...(drafts.length ? [`A vázlatok: ${drafts.map((d) => d.id).join(', ')}`] : []),
    ].join('\n'),
  skillCancelled: 'Kiléptél, nem indult beszélgetés.',
  skillStarting: (skill: string, plan: string) => `Új beszélgetés indul (/${skill}): ${plan}`,

  // plan:save
  saveTooManyArgs: `Legfeljebb egy vázlatot lehet megadni.\nPéldául: pnpm adf plan:save 001`,
  saveInvalidArg: (arg: string) =>
    `A vázlat vagy a név csak ékezet nélküli kisbetűből, számból és kötőjelből állhat, most: ${arg}`,
  saveNoSuch: (name: string, drafts: Draft[]) =>
    [
      `Nincs ilyen vázlat vagy mentett terv: ${name}`,
      ...(drafts.length ? [`A vázlatok: ${drafts.map((d) => d.id).join(', ')}`] : []),
    ].join('\n'),
  saveNoPlanFile: (plan: string) => `Ebben a vázlatban nincs terv: ${plan}`,
  saveDraftLog: (log: string) =>
    `Nem mentettem: a vázlat mappájában approvals.jsonl van: ${log}.
Vázlatot nem lehet jóváhagyni, ezért ez a napló nem érvényes. Töröld, és futtasd újra.`,
  saveMissingHeader: (plan: string, template: string) =>
    `A tervnek nincs fejléce vagy title sora: ${plan}. A fejléc mintája: ${template}`,
  saveUnknownDraftFields: (fields: string[]) =>
    `A vázlat fejlécében csak title, type, name és size lehet, ezek nem: ${fields.join(', ')}. Javítsd kézzel, és futtasd újra.`,
  saveBadType: (value: string) => `A type értéke feature vagy fix lehet, most: ${value}`,
  saveBadName: (value: string) => `A name csak ékezet nélküli kisbetűből, számból és kötőjelből állhat, most: ${value}`,
  saveBadSize: (value: string) => `A size értéke S, M vagy L lehet, most: ${value}`,
  saveTaken: (occupiers: string[]) => `A név foglalt, ez foglalja: ${occupiers.join(', ')}`,
  saveDetached: 'Nem állsz branchen, ezért nem tudom, honnan induljon az új branch. Válts egy branchre, és próbáld újra.',
  saveNotTerminal: 'A plan:save mentés előtt rákérdez, ehhez terminál kell. Futtasd terminálból.',
  saveDraftList: (drafts: Draft[]) =>
    ['Menthető vázlatok:', ...drafts.map((d, i) => `  ${i + 1}. ${d.id}  ${d.title ?? 'még nincs címe'}  (${formatDate(d.modified)})`)].join('\n'),
  saveNoDrafts: 'Nincs menthető vázlat. Tervezni így lehet: pnpm adf plan:start',
  saveListNotTerminal: (drafts: Draft[]) =>
    [
      'A választólistához terminál kell, de a bemenet nem terminál.',
      'Add meg a vázlatot: pnpm adf plan:save <vázlat>',
      `A vázlatok: ${drafts.map((d) => d.id).join(', ')}`,
    ].join('\n'),
  saveCancelled: 'Kiléptél, nem mentettem.',
  saveSummary: (branch: string, from: string, to: string, newBranch: string) =>
    `Ezen a branchen állsz: ${branch}. Az új branch innen ágazik le, és ide olvad majd vissza.
Mentés: ${from} → ${to}, új branch: ${newBranch}`,
  saveUncommitted: (files: string[]) =>
    ['Figyelem: nem commitolt fájlok. A commitba nem kerülnek bele, de az új branchre átjönnek:', ...files.map((f) => `  ${f}`)].join('\n'),
  saveQuestion: (branch: string) => `Az új branch a(z) ${branch} branchről ágazik le. Jó így, mentsem? (i/n) `,
  saveDeclined: 'Nem mentettem. Ha másik branchről kell leágaznia, válts rá (git switch <branch>), és futtasd újra.',
  // A mentés
  saveDone: (branch: string, dir: string) => `Mentve a ${branch} branchre: ${dir}/`,
  saveNowOnBranch: 'Most ezen a branchen állsz.',
  saveSwitchFailed: 'Nem mentettem: a branch létrehozása nem sikerült. Semmi nem változott.',
  saveCommitFailed: 'Nem mentettem: a commit nem sikerült. Minden visszaállt.',
  saveStepFailed: (reason: string) => `Nem mentettem: ${reason}. Minden visszaállt.`,
  saveRestoreFailed: (reason: string, problems: string[]) =>
    [
      `Nem mentettem: ${reason}. A visszaállítás sem sikerült teljesen, ezeket nézd meg kézzel:`,
      ...problems.map((problem) => `  ${problem}`),
    ].join('\n'),
  // A mentett terv commitja
  saveWrongBranch: (branch: string, current: string) =>
    `Ez a terv a ${branch} branchre van mentve, de most ezen állsz: ${current}. Válts rá (git switch ${branch}), és futtasd újra.`,
  saveWrongBranchDetached: (branch: string) =>
    `Nem állsz branchen. Ez a terv a ${branch} branchre van mentve: válts rá (git switch ${branch}), és futtasd újra.`,
  saveUnknownSavedFields: (fields: string[]) =>
    `A mentett terv fejlécében csak title, size és base lehet, ezek nem: ${fields.join(', ')}. Javítsd kézzel, és futtasd újra.`,
  saveMissingValue: 'hiányzik',
  saveNothing: (dir: string) => `Nincs mit menteni: a ${dir}/ nem változott.`,
  saveOnlyLog: (dir: string) => `Nincs mit menteni: a ${dir}/ mappában csak az approvals.jsonl változott.`,
  saveLogSkipped: (log: string) =>
    `Figyelem: az approvals.jsonl módosult, de nincs commitolva, ezért kimaradt a mentésből: ${log}.
Amíg így van, a plan:approve nem fut le. Vond vissza, vagy ha te javítottad kézzel, commitold.`,
  saveSavedCommitMessage: (name: string) => `${name}: terv módosítása`,
  saveSavedCommitFailed: 'Nem mentettem: a commit nem sikerült. A terv változásai megmaradtak.',
  saveIndexRestoreFailed: (tree: string, problem: string) =>
    `Nem mentettem: a commit nem sikerült, és az indexet sem tudtam visszaállítani (${problem}). A terv változásai megmaradtak. Az index így tölthető vissza: git read-tree ${tree}`,

  // plan:approve
  approveUnknownArg: (arg: string) => `Ismeretlen paraméter: ${arg}. ${APPROVE_USAGE}`,
  approveNoteMissing: `A -m után hiányzik a megjegyzés. ${APPROVE_USAGE}`,
  approveNoteEmpty: 'A megjegyzés üres. Írj bele szöveget, vagy hagyd el a -m kapcsolót.',
  approveNoteTwice: 'A -m csak egyszer adható meg.',
  approveNoPlan: (branch: string) =>
    `Ezen a branchen nincs mentett terv: ${branch}. Válts a terv branchére (feature/<név> vagy fix/<név>), és futtasd újra.
Ha a terv még vázlat, előbb mentsd: pnpm adf plan:save`,
  approveDetached: 'Nem állsz branchen. Válts a terv branchére (feature/<név> vagy fix/<név>), és futtasd újra.',
  approveNoAcceptanceMarker: (plan: string, template: string) =>
    `A tervből hiányzik a Kész, ha… rész jelölője, ezért nem látszik, mit hagynál jóvá: ${plan}.
Pótold a sablon alapján (${template}), mentsd (pnpm adf plan:save), és futtasd újra.`,
  approveNoAcceptance: (plan: string) => `A tervben nincs egyetlen K-sor sem, nincs mit jóváhagyni: ${plan}`,
  approveNoQuestionsMarker: (plan: string, template: string) =>
    `A tervből hiányzik a Nyitott kérdések rész jelölője, ezért nem látszik, maradt-e kérdés: ${plan}.
Pótold a sablon alapján (${template}), mentsd (pnpm adf plan:save), és futtasd újra.`,
  approveOpenQuestions: (count: number, plan: string) =>
    `A tervben még ${count} nyitott kérdés van, amíg nincsenek lezárva, nem hagyható jóvá: ${plan}`,
  approvePlanUncommitted: 'A terv változott, és nincs commitolva. Előbb mentsd: pnpm adf plan:save',
  approveLogUncommitted: (log: string) =>
    `Az approvals.jsonl-nek nem commitolt változása van: ${log}.
Ha hibás sort javítottál benne, commitold kézzel, különben vond vissza: jóváhagyást csak a jóváhagyó parancs írhat bele. Utána futtasd újra.`,
  approveBadLine: (line: number, problem: ApprovalProblem) =>
    `Az approvals.jsonl ${line}. sora hibás: ${APPROVAL_PROBLEMS[problem]}. Javítsd kézzel, commitold, és futtasd újra.`,
  approveAlready: (date: string) => `Ez a tervváltozat már jóvá van hagyva (${date}). Nem írtam semmit.`,
  approveNotTerminal: `A plan:approve rákérdez, mielőtt jóváhagy, ehhez terminál kell. A Claude Code-ból \`!\`-lel indítva nincs terminál.
Futtasd egy külön terminálból: pnpm adf plan:approve`,
  approveSyntaxError: (problem: string, plan: string) =>
    `${problem}\nFájl: ${plan}\nPótold, mentsd (pnpm adf plan:save), és futtasd újra.`,
  approveDetails: (title: string, size: string, acceptance: string) => `Cím: ${title}\nMéret: ${size}\n\nKész, ha…\n\n${acceptance}\n`,
  approvePrevious: (date: string) => `Az előző jóváhagyás: ${date}. A különbség azóta:`,
  approveNoPrevious: 'Az előző jóváhagyott változat nincs meg a gitben, a különbség nem mutatható. Nézd át az egész tervet.',
  approveQuestion: 'Így jóváhagyod? (i/n) ',
  approveCancelled: 'Kiléptél, nem hagytad jóvá.',
  approveDeclined: 'Nem hagytad jóvá, semmi nem változott.',
  approveBranchChanged: 'Közben másik branchre váltottál, nem hagytam jóvá. Válts vissza a terv branchére, és futtasd újra.',
  approvePlanChanged: 'A terv közben megváltozott, nem hagytam jóvá. Futtasd újra.',
  approveLogChanged: 'Az approvals.jsonl közben megváltozott, nem hagytam jóvá. Futtasd újra.',
  approveNotWritten: (log: string, reason: string) => `Nem tudtam megírni: ${log} (${reason}). Nincs jóváhagyva.`,
  approveCommitMessage: (name: string) => `${name}: terv jóváhagyva`,
  approveCommitFailed: 'Nem hagytam jóvá: a commit nem sikerült. Minden visszaállt.',
  approveIndexRestoreFailed: (tree: string, problem: string) =>
    `Nem hagytam jóvá: a commit nem sikerült, és az indexet sem tudtam visszaállítani (${problem}). A napló visszaállt. Az index így tölthető vissza: git read-tree ${tree}`,
  approveDone: (plan: string) => `Jóváhagyva: ${plan}`,

  // A névadás
  namingStarts: 'A tervnek még nincs típusa, neve vagy mérete. Az ügynök javasol egyet.',
  namingProposal: (type: string, name: string, size: string, reason: string) =>
    `Javaslat: típus ${type}, név ${name}, méret ${size}. ${reason}`.trimEnd(),
  namingQuestion: 'Elfogadod? (i = igen, vagy írd meg, mit változtatnál; kilépés: Ctrl+C) ',
  namingUnusable: (reason: string, draft: string) =>
    `A névadó ügynök nem adott használható javaslatot: ${reason}. A fejlécbe a tervezővel is beírathatod: pnpm adf plan:start ${draft}`,
  namingNoStructured: 'nincs strukturált válasz',
  namingUnreadable: 'a claude válasza nem értelmezhető',
  namingClaudeError: 'a claude hibát jelzett',
  // A névadó ügynöknek szóló szövegek (a claude standard bemenetén mennek).
  namingPrompt: (guide: string, given: Partial<Record<'type' | 'name' | 'size', string>>, plan: string) => {
    const fields = Object.entries(given).map(([field, value]) => `- ${field}: ${value}`);
    return `${guide.trimEnd()}

## A fejlécben már meglévő értékek

${fields.length ? `${fields.join('\n')}\n\nEzeket változatlanul add vissza a javaslatban.` : 'Nincs ilyen: mindhárom értéket te javasolod.'}

## A terv

${plan}`;
  },
  namingRetry: (reason: string) => `Ez a javaslat nem használható: ${reason}. Adj új javaslatot, mind a négy mezővel.`,
  namingFeedback: (text: string) =>
    `A felhasználó nem fogadta el a javaslatot. Ezt írta:\n${text}\n\nAdj új javaslatot, mind a négy mezővel.`,
  namingReasonChanged: (field: string, given: string, got: string | undefined) =>
    `a fejlécben a ${field} értéke már adott (${given}), ezt változatlanul kell visszaadni, most: ${got ?? 'hiányzik'}`,
  namingReasonType: (value: string | undefined) => `a type értéke feature vagy fix lehet, most: ${value ?? 'hiányzik'}`,
  namingReasonName: (value: string | undefined) =>
    `a name csak ékezet nélküli kisbetűből, számból és kötőjelből állhat, most: ${value ?? 'hiányzik'}`,
  namingReasonSize: (value: string | undefined) => `a size értéke S, M vagy L lehet, most: ${value ?? 'hiányzik'}`,
  namingReasonMissing: 'a reason mező hiányzik',
  namingReasonTaken: (occupiers: string[]) => `a név foglalt, ez foglalja: ${occupiers.join(', ')}`,
};

function formatDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
