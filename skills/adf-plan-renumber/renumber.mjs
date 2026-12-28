#!/usr/bin/env node
// Egy terv K-sorainak újraszámozása: a „Kész, ha…” részben a megjelenés sorrendjében K1-től,
// és a fájl minden K-hivatkozása a régi→új leképezés szerint, egyszerre (nem láncolódik).
// Sima JavaScript, külső függőség nélkül: más projektben a node_modules-ból fut, ott nincs TS.
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ACCEPTANCE_MARKER,
  acceptanceRange,
  compress,
  editableParts,
  HEADING,
  HEADING_WITH_LIST,
  kLinesIn,
  parseList,
  PlanSyntaxError,
  REF_LIST,
  visibleText,
} from '../shared/plan-k.mjs';

export { compress };

export class RenumberError extends Error {}

/**
 * @param {string} text a plan.md tartalma
 * @returns {{ text: string, changed: boolean, count: number, pairs: [number, number][],
 *   missing: { ref: string, lines: number[] }[], uncovered: number[], hasCovers: boolean }}
 */
export function renumber(text) {
  const lines = text.split('\n');
  const editable = editableParts(lines);
  const visible = editable.map((parts) => (parts ? visibleText(parts) : ''));

  const range = acceptanceRange(lines);
  if (!range) throw new RenumberError(`Nincs „Kész, ha…” rész (a ${ACCEPTANCE_MARKER} jelölő hiányzik).`);
  const { start, end } = range;

  // A K-sorok a megjelenés sorrendjében.
  const kLines = kLinesIn(lines, editable, range);

  // Ismétlődő számnál nem lehet tudni, melyik sorra mutat egy hivatkozás: ezt ember dönti el.
  const seen = new Map();
  for (const k of kLines) seen.set(k.old, [...(seen.get(k.old) ?? []), k.line + 1]);
  const duplicates = [...seen].filter(([, at]) => at.length > 1);
  if (duplicates.length > 0) {
    const list = duplicates.map(([n, at]) => `K${n} (${at.map((l) => `${l}.`).join(', ')} sor)`).join('; ');
    throw new RenumberError(
      `Ismétlődő K-szám: ${list}. Nem számoztam át, mert nem tudni, melyik sorra mutatnak a hivatkozások. ` +
        'Adj az egyiknek egy még nem használt számot, és futtasd újra.',
    );
  }

  /** @type {Map<number, number>} */
  const map = new Map(kLines.map((k, i) => [k.old, i + 1]));
  const pairs = kLines.map((k, i) => /** @type {[number, number]} */ ([k.old, i + 1])).filter(([o, n]) => o !== n);
  const changed = pairs.length > 0;

  // A részcímek K-listája a rész tényleges K-soraiból (új számokkal).
  /** @type {Map<number, number[]>} */
  const headingSets = new Map();
  for (let i = start + 1; i < end; i++) {
    const heading = HEADING.exec(visible[i]);
    if (!heading || !HEADING_WITH_LIST.test(visible[i])) continue;
    const level = heading[1].length;
    let sectionEnd = end;
    for (let j = i + 1; j < end; j++) {
      const h = HEADING.exec(visible[j]);
      if (h && h[1].length <= level) {
        sectionEnd = j;
        break;
      }
    }
    const own = kLines.filter((k) => k.line > i && k.line < sectionEnd).map((k) => /** @type {number} */ (map.get(k.old)));
    if (own.length > 0) headingSets.set(i, own);
  }

  /** @type {Map<string, Set<number>>} */
  const missing = new Map();
  const noteMissing = (ref, line) => missing.set(ref, (missing.get(ref) ?? new Set()).add(line + 1));

  /** @type {Set<number>} */
  const covered = new Set();
  let hasCovers = false;

  const out = lines.map((line, i) => {
    const parts = editable[i];
    if (!parts) return line;

    const headingSet = headingSets.get(i);
    if (headingSet) {
      const m = /** @type {RegExpExecArray} */ (HEADING_WITH_LIST.exec(visible[i]));
      const parsed = parseList(m[3], map);
      const sameNumbers = parsed.items.every((item) => item.missing || item.numbers.every((n) => map.get(n) === n));
      const listed = parsed.items.flatMap((item) => item.numbers);
      const sameSet = listed.length === headingSet.length && headingSet.every((n) => listed.includes(n));
      if (sameNumbers && sameSet) return line;
      // A lista a látható szöveg végén áll: az utolsó olyan szakaszban cseréljük, amelyikben megvan; a megjegyzés marad.
      const list = `(${m[3]})`;
      const at = parts.findLastIndex((p) => p.editable && p.text.includes(list));
      if (at === -1) return line;
      return parts
        .map(({ text: segment }, p) => {
          if (p !== at) return segment;
          const from = segment.lastIndexOf(list);
          return `${segment.slice(0, from)}(${compress(headingSet)})${segment.slice(from + list.length)}`;
        })
        .join('');
    }

    const isCovers = visible[i].includes('Lefedi:');
    if (isCovers) hasCovers = true;
    return parts
      .map(({ text: segment, editable: canEdit }) => {
        if (!canEdit) return segment;
        return segment.replace(REF_LIST, (listText) => {
          const parsed = parseList(listText, map);
          for (const item of parsed.items) if (item.missing) noteMissing(item.text, i);
          if (isCovers) for (const item of parsed.items) if (!item.missing) for (const n of item.numbers) covered.add(/** @type {number} */ (map.get(n)));
          if (!changed) return listText;
          // Egyetlen hivatkozás: csak a szám cserélődik.
          if (parsed.items.length === 1 && !parsed.items[0].range) {
            const item = parsed.items[0];
            return item.missing ? listText : `K${map.get(item.numbers[0])}`;
          }
          // Lista vagy tartomány, amelyet a leképezés nem érint: marad szó szerint.
          if (parsed.items.every((item) => item.missing || item.numbers.every((n) => map.get(n) === n))) return listText;
          const mapped = parsed.items.flatMap((item) => (item.missing ? [] : item.numbers.map((n) => /** @type {number} */ (map.get(n)))));
          const kept = parsed.items.filter((item) => item.missing).map((item) => item.text);
          return [mapped.length > 0 ? compress(mapped) : '', ...kept].filter(Boolean).join(', ');
        });
      })
      .join('');
  });

  const uncovered = hasCovers ? kLines.map((_, i) => i + 1).filter((n) => !covered.has(n)) : [];
  return {
    text: changed ? out.join('\n') : text,
    changed,
    count: kLines.length,
    pairs,
    missing: [...missing].map(([ref, at]) => ({ ref, lines: [...at] })),
    uncovered,
    hasCovers,
  };
}

/**
 * A szkript kimenete egy eredményből.
 * @param {ReturnType<typeof renumber>} result
 * @param {string} file
 */
export function report(result, file) {
  const out = [];
  if (result.count === 0) out.push(`A „Kész, ha…” részben nincs K-sor: ${file}`);
  else if (!result.changed) out.push(`A K-sorok már sorban vannak (${result.count} sor), a fájl nem változott: ${file}`);
  else {
    const pairs = [...result.pairs].sort((a, b) => a[1] - b[1]).map(([o, n]) => `K${o}→K${n}`);
    out.push(`Új számot kapott ${result.pairs.length} K-sor (összesen ${result.count}): ${file}`);
    out.push(pairs.join(', '));
  }
  if (result.missing.length > 0) {
    const list = result.missing.map((m) => `${m.ref} (${m.lines.map((l) => `${l}.`).join(', ')} sor)`).join('; ');
    out.push(`Nem létező K-sorra mutat, ezért változatlanul hagytam: ${list}`);
  }
  if (result.count > 0) {
    if (!result.hasCovers) out.push('Nincs „Lefedi” sor a tervben.');
    else if (result.uncovered.length > 0) out.push(`Egyetlen lépés sem fedi le: ${compress(result.uncovered)}`);
    else out.push('Minden K-sort lefed legalább egy lépés.');
  }
  return out.join('\n');
}

/** @param {string[]} args */
export function main(args) {
  const [arg] = args;
  if (!arg || args.length > 1) {
    console.error('Használat: node renumber.mjs <terv mappája vagy plan.md>');
    return 1;
  }
  const file = existsSync(arg) && statSync(arg).isDirectory() ? join(arg, 'plan.md') : arg;
  if (!existsSync(file)) {
    console.error(`Nincs ilyen fájl: ${file}`);
    return 1;
  }
  let result;
  try {
    result = renumber(readFileSync(file, 'utf8'));
  } catch (error) {
    if (!(error instanceof RenumberError || error instanceof PlanSyntaxError)) throw error;
    console.error(`${error.message}\nFájl: ${file}`);
    return 1;
  }
  if (result.changed) writeFileSync(file, result.text);
  console.log(report(result, file));
  return 0;
}

// Csak közvetlen futtatáskor; a node_modules-beli symlink miatt a valódi útvonalakat hasonlítjuk.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
