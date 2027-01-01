// A plan.md K-sorainak és „Lefedi” sorainak közös elemzője: a renumber.mjs és a view.mjs is ebből dolgozik.
// Sima JavaScript, külső függőség nélkül: más projektben a node_modules-ból fut, ott nincs TS.
// A skillek relatív úton (../shared/plan-k.mjs) importálják. A Node a modul valódi helyéből oldja fel
// az importot (a symlinket követi), ezért a .claude/skills/<skill> linken át futtatva is ez a fájl töltődik be.

export const ACCEPTANCE_MARKER = 'adf:acceptance';
export const QUESTIONS_MARKER = 'adf:open-questions';
// Egy K-sor: lehet előtte behúzás és felsorolásjel, utána a „**K<szám>:**”.
export const K_LINE = /^\s*(?:[-*+]\s+)?\*\*K(\d+):\*\*/;
// Egy hivatkozás (K5) vagy tartomány (K3–K7, K3-K7). Előtte nem állhat betű vagy szám (AK5),
// a szám mohó, ezért a K12 sosem illeszkedik K1-ként.
export const REF = String.raw`K\d+(?:\s?[–-]\s?K\d+)?`;
export const REF_LIST = new RegExp(String.raw`(?<![\p{L}\p{N}_])${REF}(?:\s*,\s*${REF})*(?![\p{L}\p{N}_])`, 'gu');
export const ONE_REF = /K(\d+)(?:\s?[–-]\s?K(\d+))?/g;
// Részcím a végén zárójeles K-listával: „### Mentés (K5–K7)”.
export const HEADING_WITH_LIST = new RegExp(String.raw`^(#{3,6})(\s.*?\()(${REF}(?:\s*,\s*${REF})*)(\)\s*)$`, 'u');
export const HEADING = /^(#{1,6})\s/;
export const COVERS = 'Lefedi:';

/**
 * A jelölők és a „## ” címek soronként. Jelölő csak a sor legelején, kódblokkon kívül álló HTML-megjegyzés,
 * amely az „adf:” névvel kezdődik: a név puszta említése nem az. A kódblokkban vagy megjegyzésben álló „## ” sor nem cím.
 * @param {string[]} lines
 */
export function planStructure(lines) {
  // Az editableParts a kódblokkot és a megjegyzést egyformán null-nak veszi. A sor eleji megjegyzés elé tett betűvel
  // a kettő szétválik: így csak az a sor nem szerkeszthető az elején, amely kódblokkban vagy folytatódó megjegyzésben van.
  const probe = editableParts(lines.map((line) => (line.startsWith('<!--') ? `x${line}` : line)));
  const free = probe.map((parts) => parts?.[0]?.editable === true);
  return {
    /** @type {(string | undefined)[]} */
    markers: lines.map((line, i) => (free[i] ? /^<!--\s*(adf:\w+(?:-\w+)*)/.exec(line)?.[1] : undefined)),
    headings: lines.map((line, i) => free[i] && line.startsWith('## ')),
  };
}

/**
 * Egy rész sorai: a jelölő sora és a következő „## ” cím (vagy a fájl vége) között.
 * @param {ReturnType<typeof planStructure>} structure
 * @param {string} marker
 * @returns {{ start: number, end: number } | undefined}
 */
function sectionRange({ markers, headings }, marker) {
  const start = markers.indexOf(marker);
  if (start === -1) return undefined;
  const end = headings.indexOf(true, start + 1);
  return { start, end: end === -1 ? headings.length : end };
}

/**
 * A „Kész, ha…” rész sorai.
 * @param {string[]} lines
 */
export function acceptanceRange(lines) {
  return sectionRange(planStructure(lines), ACCEPTANCE_MARKER);
}

/**
 * A „Kész, ha…” rész szövege, ahogy az olvasó látja: csak a megjegyzések maradnak ki, minden más szó szerint, a kódblokk is.
 * @param {string} text a plan.md tartalma
 * @returns {string | undefined} undefined, ha a rész jelölője hiányzik
 */
export function acceptanceText(text) {
  const lines = text.split('\n');
  const range = acceptanceRange(lines);
  if (!range) return undefined;
  const section = lines.slice(range.start, range.end);
  // Az editableParts a kódblokkot és a megjegyzést is null-nak veszi. A sor után tett --> egy nyitott megjegyzést lezár,
  // egy nyitott kódblokkot nem: így a kettő szétválik.
  const fenceOpenAfter = (/** @type {number} */ i) => editableParts([...section.slice(0, i + 1), '-->', 'x']).at(-1) === null;
  const shown = [];
  for (const [i, parts] of editableParts(section).entries()) {
    if (!parts) {
      if (i > 0 && (fenceOpenAfter(i - 1) || fenceOpenAfter(i))) shown.push(section[i]);
      continue;
    }
    const line = visibleText(parts);
    // Ahol csak megjegyzés állt, ott üres sor sem marad.
    if (line.trim() !== '' || parts.every((p) => p.editable)) shown.push(line);
  }
  return shown.join('\n').replace(/^(?:[^\S\n]*\n)+/, '').trimEnd();
}

/**
 * A K-sorok a megjelenés sorrendjében (a védett sorok nélkül).
 * @param {string[]} lines
 * @param {ReturnType<typeof editableParts>} editable
 * @param {{ start: number, end: number }} range
 */
export function kLinesIn(lines, editable, { start, end }) {
  /** @type {{ line: number, old: number }[]} */
  const kLines = [];
  for (let i = start + 1; i < end; i++) {
    const parts = editable[i];
    if (!parts) continue;
    const match = K_LINE.exec(visibleText(parts));
    if (match) kLines.push({ line: i, old: Number(match[1]) });
  }
  return kLines;
}

/**
 * Egy K-lista elemei. A tartományt halmazra bontja; ami a régi számozásban nincs meg, az hiányzó.
 * Tartományban csak a két vége számít: a belső hézag sosem volt K-sor, az egyszerűen kimarad.
 * @param {string} listText
 * @param {Map<number, number>} map
 */
export function parseList(listText, map) {
  /** @type {{ text: string, range: boolean, missing: boolean, numbers: number[] }[]} */
  const items = [];
  for (const m of listText.matchAll(ONE_REF)) {
    const from = Number(m[1]);
    if (m[2] === undefined) {
      items.push({ text: m[0], range: false, missing: !map.has(from), numbers: [from] });
      continue;
    }
    const to = Number(m[2]);
    const [lo, hi] = from <= to ? [from, to] : [to, from];
    const numbers = [];
    for (let n = lo; n <= hi; n++) if (map.has(n)) numbers.push(n);
    items.push({ text: m[0], range: true, missing: !map.has(from) || !map.has(to), numbers });
  }
  return { items };
}

/**
 * Rendezett, tömör lista: három vagy több egymást követő szám tartomány (K3–K5), a többi felsorolás.
 * @param {number[]} numbers
 */
export function compress(numbers) {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const parts = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    if (j - i >= 2) parts.push(`K${sorted[i]}–K${sorted[j]}`);
    else for (let k = i; k <= j; k++) parts.push(`K${sorted[k]}`);
    i = j + 1;
  }
  return parts.join(', ');
}

/** A terv szintaxishibája: a szkriptek ennél megállnak, és nem írnak semmit. */
export class PlanSyntaxError extends Error {}

/**
 * Az első megjegyzést nyitó <!-- helye, vagy -1. A backtickben álló és az escape-elt <!-- csak szöveg.
 * @param {string} text
 */
function commentStart(text) {
  const token = /\\[\\`<]|`+|<!--/g;
  for (let m = token.exec(text); m; m = token.exec(text)) {
    if (m[0] === '<!--') return m.index;
    if (m[0][0] !== '`') continue;
    // A kódot csak egy ugyanilyen hosszú backticksor zárja le; pár nélkül a backtick is szöveg.
    const ticks = m[0].length;
    const close = [...text.slice(token.lastIndex).matchAll(/`+/g)].find((run) => run[0].length === ticks);
    if (close) token.lastIndex += close.index + ticks;
  }
  return -1;
}

/**
 * Egy sor szövege, ahogy az olvasó látja: a megjegyzések nélkül.
 * @param {{ text: string, editable: boolean }[]} parts
 */
export function visibleText(parts) {
  return parts.map((p) => (p.editable ? p.text : '')).join('');
}

/**
 * Soronként a szerkeszthető és a védett szakaszok: a HTML-megjegyzéshez (<!-- … -->) és a
 * kódblokkhoz (```) nem nyúlunk, mert az nem K-hivatkozás (a sablon jelölője is említ K1-et).
 * Teljesen védett sornál null. A lezáratlan megjegyzés hiba, különben csendben elrejtene K-sorokat.
 * @param {string[]} lines
 * @returns {({ text: string, editable: boolean }[] | null)[]}
 */
export function editableParts(lines) {
  let fence = '';
  let inComment = false;
  let openedAt = 0;
  const result = lines.map((line, i) => {
    if (fence) {
      // Csak ugyanolyan jelű, legalább olyan hosszú, magában álló sor zárja le.
      const text = line.trim();
      if (text.startsWith(fence) && text === fence[0].repeat(text.length)) fence = '';
      return null;
    }
    const opening = inComment ? null : /^\s*(`{3,}(?!.*`)|~{3,})/.exec(line);
    if (opening) {
      fence = opening[1];
      return null;
    }
    /** @type {{ text: string, editable: boolean }[]} */
    const parts = [];
    let rest = line;
    while (rest.length > 0) {
      if (inComment) {
        const close = rest.indexOf('-->');
        if (close === -1) {
          parts.push({ text: rest, editable: false });
          rest = '';
        } else {
          parts.push({ text: rest.slice(0, close + 3), editable: false });
          rest = rest.slice(close + 3);
          inComment = false;
        }
      } else {
        const open = commentStart(rest);
        if (open === -1) {
          parts.push({ text: rest, editable: true });
          rest = '';
        } else {
          if (open > 0) parts.push({ text: rest.slice(0, open), editable: true });
          rest = rest.slice(open);
          inComment = true;
          openedAt = i + 1;
          const close = rest.indexOf('-->', 4);
          if (close !== -1) {
            parts.push({ text: rest.slice(0, close + 3), editable: false });
            rest = rest.slice(close + 3);
            inComment = false;
          } else {
            parts.push({ text: rest, editable: false });
            rest = '';
          }
        }
      }
    }
    if (parts.length === 0) parts.push({ text: '', editable: true });
    return parts.some((p) => p.editable) ? parts : null;
  });
  if (inComment) throw new PlanSyntaxError(`Lezáratlan megjegyzés: a „<!--” után nincs „-->” (${openedAt}. sor).`);
  return result;
}

/**
 * Egy „Lefedi” sor létező K-számai (a tartományt kibontva). A sor szerkeszthető szakaszaiból olvas.
 * @param {{ text: string, editable: boolean }[]} parts
 * @param {Map<number, number>} map a létező K-számok (régi → új)
 */
export function coveredBy(parts, map) {
  /** @type {number[]} */
  const numbers = [];
  for (const part of parts) {
    if (!part.editable) continue;
    for (const listText of part.text.match(REF_LIST) ?? []) {
      for (const item of parseList(listText, map).items) if (!item.missing) numbers.push(...item.numbers);
    }
  }
  return numbers;
}

/**
 * A terv K-modellje a nézethez: a lépések a lefedett K-számaikkal, a „Kész, ha…” részei,
 * bennük a csoportok (közös HA) és a K-sorok feltétele és eredménye. A questionsMarked: megvan-e a „Nyitott kérdések”
 * jelölője; az unmarkedHeading: van-e „## ” cím, amely alatt az első nem üres sor nem jelölő.
 * @param {string} text a plan.md tartalma
 */
export function planModel(text) {
  const lines = text.split('\n');
  const editable = editableParts(lines);
  const structure = planStructure(lines);
  const range = sectionRange(structure, ACCEPTANCE_MARKER);
  if (!range) return undefined;
  const kLines = kLinesIn(lines, editable, range);
  const identity = new Map(kLines.map((k) => [k.old, k.old]));

  const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const titleLine = header && /^title:[ \t]*(.*)$/m.exec(header[1]);
  const title = titleLine?.[1]?.trim().replace(/^(["'])(.*)\1$/, '$2') || undefined;

  // Lépések: „### 1. Név” a „Kész, ha…” előtt; a „Lefedi” sor a legutóbbi lépéshez tartozik.
  /** @type {{ no: string, title: string, covers: number[] }[]} */
  const steps = [];
  for (let i = 0; i < range.start; i++) {
    const parts = editable[i];
    if (!parts) continue;
    const line = visibleText(parts);
    const step = /^###\s+(\d+)\.\s+(.*?)\s*$/.exec(line);
    if (step) steps.push({ no: step[1], title: step[2], covers: [] });
    else if (steps.length > 0 && line.includes(COVERS)) {
      const last = /** @type {(typeof steps)[number]} */ (steps.at(-1));
      last.covers = [...new Set([...last.covers, ...coveredBy(parts, identity)])];
    }
  }

  /** @typedef {{ n: number, cond: string, res: string, base: boolean }} KItem */
  /** @type {{ title: string, groups: { head: string | null, items: KItem[] }[] }[]} */
  const parts = [];
  let part = null;
  /** @type {{ head: string | null, items: KItem[] } | null} */
  let group = null;
  for (let i = range.start + 1; i < range.end; i++) {
    const visible = editable[i];
    if (!visible) continue;
    const line = visibleText(visible);
    const heading = /^#{3,6}\s+(.*?)\s*$/.exec(line);
    if (heading) {
      part = { title: heading[1], groups: [] };
      parts.push(part);
      group = null;
      continue;
    }
    const k = /^(\s*)(?:[-*+]\s+)?\*\*K(\d+):\*\*\s*(.*)$/.exec(line);
    if (k) {
      if (!part) parts.push((part = { title: 'Kész, ha…', groups: [] }));
      const [cond, ...rest] = k[3].split(/\s→\s/);
      const item = { n: Number(k[2]), cond: cond.trim(), res: rest.join(' → ').trim(), base: /^alapeset/.test(cond.trim()) };
      if (k[1].length > 0 && group) group.items.push(item);
      else {
        group = null;
        part.groups.push({ head: null, items: [item] });
      }
      continue;
    }
    // Csoportcím: felsorolás K-szám nélkül, behúzás nélkül.
    const head = /^[-*+]\s+(.*?),?\s*$/.exec(line);
    if (head) {
      if (!part) parts.push((part = { title: 'Kész, ha…', groups: [] }));
      group = { head: head[1], items: [] };
      part.groups.push(group);
    }
  }
  for (const p of parts) p.groups = p.groups.filter((g) => g.items.length > 0);

  // Nyitott kérdések: a rész szövege a megjegyzések nélkül; ha nem üres, maradt kérdés.
  // A szám a felső szintű listaelemek száma; lista nélküli szövegnél egy kérdés.
  const open = sectionRange(structure, QUESTIONS_MARKER);
  let openQuestions = 0;
  let openText = false;
  if (open) {
    for (let i = open.start + 1; i < open.end; i++) {
      const parts = editable[i];
      const raw = parts ? parts.filter((p) => p.editable).map((p) => p.text).join('') : '';
      const rest = raw.trim();
      // A „Nincs” nem kérdés, csak a tervező mégis odaírta.
      if (rest === '' || /^[-*+]?\s*nincs\.?$/i.test(rest)) continue;
      openText = true;
      if (/^(?:[-*+]|\d+[.)])\s/.test(raw)) openQuestions++;
    }
  }
  if (openText && openQuestions === 0) openQuestions = 1;

  const unmarkedHeading = structure.headings.some((heading, i) => {
    if (!heading) return false;
    const first = lines.findIndex((line, j) => j > i && line.trim() !== '');
    return first === -1 || structure.markers[first] === undefined;
  });

  return {
    title,
    steps,
    parts: parts.filter((p) => p.groups.length > 0),
    count: kLines.length,
    openQuestions,
    questionsMarked: open !== undefined,
    unmarkedHeading,
  };
}
