import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Result } from './cli.ts';
import { messages } from './messages.ts';

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SKILL_FILE = '.claude/skills/adf-plan/SKILL.md';

export function featureStart(args: string[], cwd: string, adfRoot: string): Result {
  const projectRoot = gitRoot(cwd);
  if (!projectRoot) return { exitCode: 1, error: messages.notGitRepo(cwd) };

  const [name] = args;
  if (args.length !== 1 || !name || !NAME.test(name)) return { exitCode: 1, error: messages.invalidName };

  // Az existsSync követi a linket, ezért a rossz helyre mutató link is hiányzónak számít.
  if (!existsSync(join(projectRoot, SKILL_FILE))) return { exitCode: 1, error: messages.missingSkill(SKILL_FILE) };

  const featureDir = join(projectRoot, 'docs/features', name);
  const planFile = join(featureDir, 'plan.md');
  const planLabel = `docs/features/${name}/plan.md`;
  const firstCreated = mkdirSync(featureDir, { recursive: true });

  // A run() csak a végén ír ki, ennek viszont a beszélgetés előtt kell megjelennie.
  if (existsSync(planFile)) console.log(messages.continuing(planLabel));

  const failure = runClaude(name, projectRoot, adfRoot);
  const hasPlan = existsSync(planFile);
  if (!hasPlan) removeEmptyDirs(featureDir, firstCreated ?? featureDir);

  if (failure) {
    const error = failure.code === 'ENOENT' ? messages.missingClaude : messages.claudeFailed(failure.message);
    return { exitCode: 1, error };
  }
  // A terv megléte dönt, nem a claude kilépési kódja.
  return { exitCode: 0, output: hasPlan ? messages.planReady(planLabel, name) : messages.noPlan(name) };
}

function gitRoot(cwd: string): string | undefined {
  try {
    const out = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.replace(/\r?\n$/, '') || undefined;
  } catch {
    return undefined;
  }
}

// Csak akkor ad vissza hibát, ha a claude el sem indult.
function runClaude(name: string, projectRoot: string, adfRoot: string): NodeJS.ErrnoException | undefined {
  // A Ctrl+C a claude-nak szól. Enélkül az adf is leállna tőle, és a takarítás elmaradna.
  const ignoreInterrupt = () => {};
  process.on('SIGINT', ignoreInterrupt);
  try {
    // Az üzenet legyen elöl: az --add-dir több mappát is elfogad, és a mögötte álló üzenetet is annak venné.
    // A --remote-control után mindig ott a név, különben a következő paramétert venné névnek.
    const remoteName = `${basename(projectRoot)}/feature/${name}`;
    const args = [`/adf-plan ${name}`, '--remote-control', remoteName, '--add-dir', adfRoot];
    return spawnSync('claude', args, { cwd: projectRoot, stdio: 'inherit' }).error;
  } finally {
    process.off('SIGINT', ignoreInterrupt);
  }
}

// Az üres mappákat törli, belülről kifelé, legfeljebb a topmost mappáig. Fájlt soha nem töröl.
function removeEmptyDirs(innermost: string, topmost: string): void {
  let dir = innermost;
  while (existsSync(dir) && readdirSync(dir).length === 0) {
    rmdirSync(dir);
    if (dir === topmost) return;
    dir = dirname(dir);
  }
}
