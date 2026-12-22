import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { messages } from './messages.ts';
import type { SavedPlan } from './saved-plan.ts';

export const DRAFTS_DIR = 'docs/drafts';
// A vázlat mappájában a legutóbbi claude-beszélgetés azonosítója; a --resume ezt folytatja.
export const SESSION_FILE = '.session';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Draft {
  id: string;
  title?: string;
  modified: Date;
  session?: string;
}

// A vázlatok a docs/drafts/ mappái, a legutóbb módosított elöl. A pontos kezdetű mappa nem vázlat
// (például a .views, ahová az átnézés a K-nézetet írja); a névszabály szerint vázlatnév nem kezdődhet ponttal.
export function listDrafts(projectRoot: string): Draft[] {
  const dir = join(projectRoot, DRAFTS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => {
      const draftDir = join(dir, entry.name);
      const plan = join(draftDir, 'plan.md');
      const hasPlan = existsSync(plan);
      return {
        id: entry.name,
        title: hasPlan ? readTitle(plan) : undefined,
        modified: statSync(hasPlan ? plan : draftDir).mtime,
        session: readSession(draftDir),
      };
    })
    .sort((a, b) => b.modified.getTime() - a.modified.getTime() || a.id.localeCompare(b.id));
}

// A plan.md fejlécéből a title, ha van.
export function readTitle(plan: string): string | undefined {
  const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(plan, 'utf8'));
  const title = header && /^title:[ \t]*(.*)$/m.exec(header[1]!);
  const value = title?.[1]?.trim().replace(/^(["'])(.*)\1$/, '$2');
  return value || undefined;
}

// A tárolt beszélgetés-azonosító, ha van, és érvényes UUID.
export function readSession(draftDir: string): string | undefined {
  return readSessionFile(join(draftDir, SESSION_FILE));
}

export function readSessionFile(file: string): string | undefined {
  if (!existsSync(file)) return undefined;
  const value = readFileSync(file, 'utf8').trim();
  return UUID.test(value) ? value : undefined;
}

// A következő szám: a meglévő legnagyobb számozott vázlat + 1, háromjegyűen.
export function nextDraftId(projectRoot: string): string {
  const dir = join(projectRoot, DRAFTS_DIR);
  const numbers = existsSync(dir)
    ? readdirSync(dir).filter((name) => /^\d+$/.test(name)).map(Number)
    : [];
  return String(Math.max(0, ...numbers) + 1).padStart(3, '0');
}

export type Choice = { draft: string } | 'saved' | 'new';

interface PickOptions {
  input: NodeJS.ReadableStream;
  output: NodeJS.WritableStream;
  // A tesztben kell; élesben a terminál dönti el.
  terminal?: boolean;
  // A --resume-nál nincs „Új terv”: új beszélgetést nem lehet folytatni.
  resume?: boolean;
  // Az aktuális branch mentett terve: ha van, ez a lista első sora.
  saved?: SavedPlan;
}

// Kiírja a listát, és megvárja a választást. Ctrl+C vagy a bemenet vége esetén undefined.
export function pickDraft(drafts: Draft[], { input, output, terminal, resume, saved }: PickOptions): Promise<Choice | undefined> {
  output.write(messages.draftList(drafts, resume, saved) + '\n');
  const offset = saved ? 1 : 0;
  return new Promise((resolve) => {
    const rl = createInterface({ input, output, terminal });
    let done = false;
    const finish = (choice: Choice | undefined) => {
      if (done) return;
      done = true;
      rl.close();
      resolve(choice);
    };
    rl.setPrompt(messages.draftPrompt);
    rl.on('line', (line) => {
      const answer = line.trim();
      const n = /^\d+$/.test(answer) ? Number(answer) : 0;
      if (n === 1 && saved) return finish('saved');
      if (n > offset && n <= offset + drafts.length) return finish({ draft: drafts[n - offset - 1]!.id });
      if (n === offset + drafts.length + 1 && !resume) return finish('new');
      output.write(messages.noSuchChoice(answer) + '\n');
      rl.prompt();
    });
    rl.on('SIGINT', () => {
      output.write('\n');
      finish(undefined);
    });
    rl.on('close', () => finish(undefined));
    rl.prompt();
  });
}
