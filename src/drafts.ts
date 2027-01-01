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
        title: (hasPlan && readHeader(plan)?.fields.title) || undefined,
        modified: statSync(hasPlan ? plan : draftDir).mtime,
        session: readSession(draftDir),
      };
    })
    .sort((a, b) => b.modified.getTime() - a.modified.getTime() || a.id.localeCompare(b.id));
}

export interface Header {
  // A mezők a fejléc sorrendjében, az értékük idézőjel nélkül; az üres érték üres szöveg.
  fields: Record<string, string>;
}

// A plan.md fejléce: az első sor ---, a következő --- sorig tart. Ha nincs ilyen, undefined.
export function readHeader(plan: string): Header | undefined {
  const lines = readFileSync(plan, 'utf8').split(/\r?\n/);
  if (lines[0]?.trimEnd() !== '---') return undefined;
  const end = lines.findIndex((line, i) => i > 0 && line.trimEnd() === '---');
  if (end < 0) return undefined;
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const field = /^([^\s:#][^:]*):(.*)$/.exec(line);
    if (field) fields[field[1]!.trim()] = field[2]!.trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return { fields };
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
  // A plan:save listája: „Menthető vázlatok:”, „Új terv” nélkül.
  save?: boolean;
  // A plan:review és a plan:visualize listája: „Tervek:”, a mentett tervvel, „Új terv” nélkül.
  existing?: boolean;
}

// Kiírja a listát, és megvárja a választást. Ctrl+C vagy a bemenet vége esetén undefined.
export function pickDraft(drafts: Draft[], { input, output, terminal, resume, saved, save, existing }: PickOptions): Promise<Choice | undefined> {
  output.write((save ? messages.saveDraftList(drafts) : messages.draftList(drafts, resume, saved, existing)) + '\n');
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
      if (n === offset + drafts.length + 1 && !resume && !save && !existing) return finish('new');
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

// Igen-nem kérdés: igen → true, nem → false, Ctrl+C vagy a bemenet vége → undefined. Más válaszra újra kérdez.
// Az endLine beállítással a bemenet vége (Ctrl+D) után új sort kezd, mint a Ctrl+C után.
export function askYesNo(
  question: string,
  { input, output, terminal, endLine }: Omit<PickOptions, 'resume' | 'saved' | 'save' | 'existing'> & { endLine?: boolean },
): Promise<boolean | undefined> {
  return new Promise((resolve) => {
    const rl = createInterface({ input, output, terminal });
    let done = false;
    const finish = (answer: boolean | undefined) => {
      if (done) return;
      done = true;
      rl.close();
      resolve(answer);
    };
    rl.setPrompt(question);
    rl.on('line', (line) => {
      const answer = line.trim().toLowerCase();
      if (answer === 'i') return finish(true);
      if (answer === 'n') return finish(false);
      rl.prompt();
    });
    rl.on('SIGINT', () => {
      output.write('\n');
      finish(undefined);
    });
    rl.on('close', () => {
      if (endLine && !done) output.write('\n');
      finish(undefined);
    });
    rl.prompt();
  });
}

// A névadó javaslat kérdése: „i” → elfogadja, más szöveg → a változtatás kérése, Ctrl+C vagy a bemenet vége → undefined.
// Puszta Enterre újra kérdez.
export function askAccept(question: string, { input, output, terminal }: Omit<PickOptions, 'resume' | 'saved' | 'save' | 'existing'>): Promise<true | { text: string } | undefined> {
  return new Promise((resolve) => {
    const rl = createInterface({ input, output, terminal });
    let done = false;
    const finish = (answer: true | { text: string } | undefined) => {
      if (done) return;
      done = true;
      rl.close();
      resolve(answer);
    };
    rl.setPrompt(question);
    rl.on('line', (line) => {
      const answer = line.trim();
      if (answer.toLowerCase() === 'i') return finish(true);
      if (answer) return finish({ text: answer });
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
