import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const adfBin = join(import.meta.dirname, '..', 'bin/adf.ts');
// A script parancs egy shell-parancssort kap, ezért minden argumentum idézőjelbe kerül.
const quote = (arg: string) => `'${arg.replace(/'/g, `'\\''`)}'`;

interface TerminalOptions {
  // Az adf argumentumai, a parancs nevével együtt, pl. ['plan:save', '001'].
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  // Amíg ez meg nem jelenik, az indítás nem tér vissza.
  first: RegExp;
  // Alapból a bemenet és a kimenet is terminál. Átirányítás, nem cső: a cső elrejtené az adf kilépési kódját.
  // A hibakimenet mindig a terminálra megy.
  redirect?: { inputFrom: string } | { outputTo: string };
}

// Valódi terminálban (a script parancs ál-termináljában) indítja az adf-et,
// és megvárja, amíg az első kivárandó szöveg megjelenik.
export async function inTerminal(t: TestContext, { args, cwd, env, first, redirect }: TerminalOptions) {
  const target = !redirect ? '' : 'inputFrom' in redirect ? ` < ${quote(redirect.inputFrom)}` : ` > ${quote(redirect.outputTo)}`;
  // Az exec miatt a shell helyére az adf lép: a Ctrl+C a shellt nem állíthatja le, és a kilépési kód az adf-é.
  const command = `exec ${[process.execPath, adfBin, ...args].map(quote).join(' ')}${target}`;
  const child = spawn('script', ['-qfec', command, '/dev/null'], {
    cwd,
    env: { ...env, SHELL: '/bin/sh' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  t.after(() => child.kill('SIGKILL'));
  let exited = false;
  const closed = once(child, 'close').finally(() => (exited = true));
  let text = '';
  child.stdout.on('data', (chunk) => (text += chunk));
  child.stderr.on('data', (chunk) => (text += chunk));
  const waitFor = async (pattern: RegExp) => {
    for (let i = 0; !pattern.test(text); i++) {
      // Ha a folyamat már kilépett, a szöveg nem jelenhet meg; nem kell kivárni az időkorlátot.
      assert.ok(i < 200 && !exited, `nem jelent meg: ${pattern}\n${text}`);
      await sleep(25);
    }
  };
  await waitFor(first);
  return {
    output: () => text,
    waitFor,
    type: (keys: string) => child.stdin.write(keys),
    exit: async () => {
      const [code] = await closed;
      return code as number;
    },
  };
}
