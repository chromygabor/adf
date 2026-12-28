import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { APPROVALS_FILE } from './approvals.ts';
import type { Result } from './cli.ts';
import { DRAFTS_DIR, listDrafts, nextDraftId, pickDraft, readSessionFile, SESSION_FILE } from './drafts.ts';
import { messages } from './messages.ts';
import {
  currentBranch,
  gitRoot,
  hasChanges,
  NAME,
  otherBranchesNamed,
  removeEmptyDirs,
  savedPlanOfBranch,
  type SavedPlan,
} from './saved-plan.ts';

const SKILL_FILE = '.claude/skills/adf-plan/SKILL.md';
// Az átnéző, a számozó és a nézetkészítő skill nélkül is lehet tervezni, ezért ezek hiánya csak figyelmeztetés.
const REVIEW_SKILL_FILE = '.claude/skills/adf-plan-review/SKILL.md';
const RENUMBER_SKILL_FILE = '.claude/skills/adf-plan-renumber/SKILL.md';
const VISUALIZE_SKILL_FILE = '.claude/skills/adf-plan-visualize/SKILL.md';
// A Ctrl+C-vel megszakított parancs szokásos kilépési kódja.
export const INTERRUPTED = 130;

export async function planStart(args: string[], cwd: string, adfRoot: string): Promise<Result> {
  const projectRoot = gitRoot(cwd);
  if (!projectRoot) return { exitCode: 1, error: messages.notGitRepo(cwd) };

  // A --resume bárhol állhat, a név előtt vagy után is.
  const resume = args.includes('--resume');
  const names = args.filter((arg) => arg !== '--resume');
  const [name] = names;
  if (names.length > 1 || (names.length === 1 && !(name && NAME.test(name)))) {
    return { exitCode: 1, error: messages.invalidName };
  }

  // Az existsSync követi a linket, ezért a rossz helyre mutató link is hiányzónak számít.
  if (!existsSync(join(projectRoot, SKILL_FILE))) return { exitCode: 1, error: messages.missingSkill(SKILL_FILE) };

  const saved = savedPlanOfBranch(projectRoot);
  let target: Target;
  if (name) {
    // Az aktuális branch mentett terve előbb jön, mint az azonos nevű vázlat.
    if (saved && saved.name === name) target = savedTarget(projectRoot, saved);
    else if (existsSync(join(projectRoot, DRAFTS_DIR, name))) target = draftTarget(projectRoot, name);
    else {
      const branches = otherBranchesNamed(projectRoot, name);
      if (branches.length > 0) return { exitCode: 1, error: messages.otherBranch(name, branches) };
      target = draftTarget(projectRoot, name);
    }
  } else {
    // A --resume-nál csak a tárolt beszélgetésű terv jöhet szóba, új terv nem.
    const drafts = listDrafts(projectRoot).filter((d) => !resume || d.session);
    const listed = saved && (!resume || saved.session) ? saved : undefined;
    if (drafts.length === 0 && !listed) {
      if (resume) return { exitCode: 1, error: messages.noSessions };
      target = draftTarget(projectRoot, nextDraftId(projectRoot));
    } else {
      // Terminál nélkül a választásra hiába várnánk.
      if (!process.stdin.isTTY) return { exitCode: 1, error: messages.notTerminal(drafts, resume, listed) };
      const choice = await pickDraft(drafts, { input: process.stdin, output: process.stdout, resume, saved: listed });
      process.stdin.pause();
      if (!choice) return { exitCode: INTERRUPTED, output: messages.pickCancelled };
      if (choice === 'saved') target = savedTarget(projectRoot, listed!);
      else target = draftTarget(projectRoot, choice === 'new' ? nextDraftId(projectRoot) : choice.draft);
    }
  }

  const { dir, label, sessionFile } = target;
  const planFile = join(dir, 'plan.md');
  const planLabel = `${label}/plan.md`;

  let session: Session;
  if (resume) {
    if (!existsSync(dir)) return { exitCode: 1, error: messages.noDraft(label) };
    const stored = readSessionFile(sessionFile);
    if (!stored) return { exitCode: 1, error: messages.noSession(label, target.name, !!target.saved) };
    session = { id: stored, resume: true };
  } else {
    session = { id: randomUUID(), resume: false };
  }

  // A mentett terv mappája megvan; csak a vázlatét kell létrehozni (és csak azt szabad takarítani).
  const firstCreated = target.saved ? undefined : mkdirSync(dir, { recursive: true });
  if (target.saved) mkdirSync(dirname(sessionFile), { recursive: true });
  // Az előző tartalom kell, ha a claude el sem indul: akkor nincs mit folytatni az új azonosítóval.
  const previousSession = existsSync(sessionFile) ? readFileSync(sessionFile, 'utf8') : undefined;
  // Már indulás előtt tároljuk, hogy akkor is meglegyen, ha az adf a beszélgetés közben leáll.
  if (!resume) writeFileSync(sessionFile, session.id + '\n');

  // A run() csak a végén ír ki, ezeknek viszont a beszélgetés előtt kell megjelenniük.
  if (!existsSync(join(projectRoot, REVIEW_SKILL_FILE))) console.error(messages.missingReviewSkill(REVIEW_SKILL_FILE));
  if (!existsSync(join(projectRoot, RENUMBER_SKILL_FILE))) console.error(messages.missingRenumberSkill(RENUMBER_SKILL_FILE));
  if (!existsSync(join(projectRoot, VISUALIZE_SKILL_FILE))) console.error(messages.missingVisualizeSkill(VISUALIZE_SKILL_FILE));
  if (resume) console.log(messages.resuming(planLabel));
  else if (target.saved) console.log(messages.continuingSaved(planLabel, target.saved.branch));
  else console.log(existsSync(planFile) ? messages.continuing(planLabel) : messages.starting(planLabel));

  // A folytatásnál nincs kezdő üzenet: a beszélgetés ott folytatódik, ahol abbamaradt.
  const start = session.resume ? ['--resume', session.id] : [`/adf-plan ${label}`, '--session-id', session.id];
  const failure = runClaude(start, target.remoteName, projectRoot, adfRoot);
  if (failure && !resume) {
    if (previousSession === undefined) unlinkSync(sessionFile);
    else writeFileSync(sessionFile, previousSession);
  }
  const hasPlan = existsSync(planFile);
  if (!hasPlan && !target.saved) {
    // Terv nélkül a vázlat nem marad meg: a csak azonosítót tartalmazó mappa üresnek számít.
    if (existsSync(sessionFile) && readdirSync(dir).length === 1) unlinkSync(sessionFile);
    removeEmptyDirs(dir, firstCreated ?? dir);
  }

  if (failure) return claudeFailure(failure);
  if (target.saved) {
    // A mentett terv mappáját az adf soha nem törli, és nem commitol: ha változott, a plan:save-et ajánlja.
    const lines = [hasPlan ? messages.savedPlanReady(planLabel, target.saved) : messages.savedPlanMissing(planLabel)];
    // A napló változása nem számít: a plan:save kihagyná.
    if (hasChanges(projectRoot, target.saved.dir, `${target.saved.dir}/${APPROVALS_FILE}`)) {
      lines.push(messages.uncommitted(target.saved, currentBranch(projectRoot)));
    }
    return { exitCode: 0, output: lines.join('\n') };
  }
  // A terv megléte dönt, nem a claude kilépési kódja.
  if (hasPlan) return { exitCode: 0, output: messages.planReady(planLabel, target.name) };
  // Ha a vázlat mappája megmaradt, a száma kell a folytatáshoz; ha eltűnt, a név nélküli indítás is jó.
  return { exitCode: 0, output: messages.noPlan(name || existsSync(dir) ? target.name : undefined) };
}

// Amin a tervezés folyik: egy vázlat vagy az aktuális branch mentett terve.
export interface Target {
  // A pnpm adf plan:start után írható név: a vázlat mappája vagy a mentett terv neve.
  name: string;
  dir: string;
  // A mappa a projekt gyökeréhez képest; ez a skill argumentuma is.
  label: string;
  sessionFile: string;
  remoteName: string;
  saved?: SavedPlan;
}

export function draftTarget(projectRoot: string, id: string): Target {
  const dir = join(projectRoot, DRAFTS_DIR, id);
  return {
    name: id,
    dir,
    label: `${DRAFTS_DIR}/${id}`,
    sessionFile: join(dir, SESSION_FILE),
    remoteName: `${basename(projectRoot)}/drafts/${id}`,
  };
}

export function savedTarget(projectRoot: string, saved: SavedPlan): Target {
  return {
    name: saved.name,
    dir: join(projectRoot, saved.dir),
    label: saved.dir,
    sessionFile: saved.sessionFile,
    remoteName: `${basename(projectRoot)}/${saved.type}/${saved.name}`,
    saved,
  };
}

// Új beszélgetésnél az előre megadott azonosító (resume: false), folytatásnál a tárolt.
interface Session {
  id: string;
  resume: boolean;
}

// A start a claude első argumentumai: a kezdő üzenet vagy a folytatandó beszélgetés.
// Csak akkor ad vissza hibát, ha a claude el sem indult.
export function runClaude(
  start: string[],
  remoteName: string,
  projectRoot: string,
  adfRoot: string,
): NodeJS.ErrnoException | undefined {
  // A Ctrl+C a claude-nak szól. Enélkül az adf is leállna tőle, és a takarítás elmaradna.
  const ignoreInterrupt = () => {};
  process.on('SIGINT', ignoreInterrupt);
  try {
    // Az üzenet legyen elöl: az --add-dir több mappát is elfogad, és a mögötte álló üzenetet is annak venné.
    // A --remote-control után mindig ott a név, különben a következő paramétert venné névnek.
    const args = [...start, '--remote-control', remoteName, '--add-dir', adfRoot];
    return spawnSync('claude', args, { cwd: projectRoot, stdio: 'inherit' }).error;
  } finally {
    process.off('SIGINT', ignoreInterrupt);
  }
}

export function claudeFailure(failure: NodeJS.ErrnoException): Result {
  const error = failure.code === 'ENOENT' ? messages.missingClaude : messages.claudeFailed(failure.message);
  return { exitCode: 1, error };
}
