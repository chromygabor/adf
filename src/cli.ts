import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface Result {
  exitCode: number;
  output?: string;
  error?: string;
}

// A package.json-t felfelé keressük, mert a lefordított kód mélyebben lesz, mint a forrás.
function packageRoot(): string {
  let dir = import.meta.dirname;
  while (!existsSync(join(dir, 'package.json'))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error('Nem található az adf package.json fájlja.');
    dir = parent;
  }
  return dir;
}

const HELP = `Használat: pnpm adf <parancs>

  hello        kiírja, hogy a bekötés működik, és honnan fut az adf
  --version    verzió
  --help       ez a súgó`;

export function run(args: string[], cwd: string): Result {
  const root = packageRoot();
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

  switch (args[0]) {
    case 'hello':
      return {
        exitCode: 0,
        output: `Hello World! Az adf működik.\n\n  verzió:       ${version}\n  az adf helye: ${root}\n  innen hívtad: ${cwd}`,
      };
    case '--version':
      return { exitCode: 0, output: `${version} (${root})` };
    case undefined:
    case '--help':
      return { exitCode: 0, output: HELP };
    default:
      return { exitCode: 1, error: `Ismeretlen parancs: ${args[0]}\n\n${HELP}` };
  }
}
