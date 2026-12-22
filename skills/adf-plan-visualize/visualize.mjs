#!/usr/bin/env node
// A K-nézet átnézés nélkül: előbb a K-sorok sorba rendezése, aztán a nézet, nyitott kérdés mellett is.
// Nincs saját logikája: a két szkript kódját hívja. A testvérskillek mappáját importtal érjük el, mert a Node
// a modul valódi helyéből oldja fel (követi a .claude/skills linket); a parancssori „../” viszont nem követné.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { main as renumber } from '../adf-plan-renumber/renumber.mjs';
import { main as view } from '../adf-plan-review/view.mjs';

/** @param {string[]} args */
export function main(args) {
  if (args.length !== 1) {
    console.error('Használat: node visualize.mjs <terv mappája vagy plan.md>');
    return 1;
  }
  console.log('1. A K-sorok sorba rendezése');
  const code = renumber(args);
  if (code !== 0) return code;
  console.log('\n2. A K-nézet');
  return view(['--open-ok', ...args]);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
