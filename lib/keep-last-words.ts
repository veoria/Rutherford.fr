/**
 * No block of an article ends on a word alone. Once the browser has set the
 * lines, a block whose last line holds a single word gets its last two words
 * tied together (non-breaking space, no break after their hyphens), as long as
 * the pair then sits whole on one line inside the block; otherwise the block
 * stays as it was. Measured in the page, so it holds at any width and in any
 * browser. The wording never changes, only where the lines may break.
 */

const NBSP = '\u00a0';
/** Word joiner: invisible, it only forbids a line break where it sits. */
const WJ = '\u2060';
const WORD = /[\p{L}\p{N}]/u;
const BREAKABLE_SPACE = /[ \t\n\r]/;
/** Characters a line may break after inside a word. */
const SOFT_BREAK = /[-\u2010/]/;

type Edit = { node: Text; before: string; after: string };

/** Ties the last two words of every block that needs it; returns a function that unties them. */
export function keepLastWords(blocks: Iterable<HTMLElement>): () => void {
  const edits: Edit[] = [];
  for (const block of blocks) tieBlock(block, edits);
  return () => {
    for (let i = edits.length - 1; i >= 0; i--) {
      const { node, before, after } = edits[i];
      // A node React has since rewritten keeps its new text.
      if (node.data === after) node.data = before;
    }
  };
}

function textNodes(block: HTMLElement): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

/** Top of the line that holds the character at `index` of the block's text, or null when it is not laid out. */
function lineTop(nodes: Text[], index: number): number | null {
  let start = 0;
  for (const node of nodes) {
    if (index < start + node.data.length) {
      const range = document.createRange();
      range.setStart(node, index - start);
      range.setEnd(node, index - start + 1);
      const rect = Array.from(range.getClientRects()).find((r) => r.width > 0);
      return rect ? rect.top : null;
    }
    start += node.data.length;
  }
  return null;
}

function tieBlock(block: HTMLElement, edits: Edit[]): void {
  const nodes = textNodes(block);
  const text = nodes.map((node) => node.data).join('');
  // Words as a reader sees them: a non-breaking space separates words too.
  const words = Array.from(text.matchAll(/\S+/g), (m) => ({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, real: WORD.test(m[0]) }));
  const real = words.filter((w) => w.real);
  if (real.length < 2) return;
  const last = real[real.length - 1];
  const previous = real[real.length - 2];
  const lastTop = lineTop(nodes, last.end - 1);
  const previousTop = lineTop(nodes, previous.end - 1);
  if (lastTop === null || previousTop === null || Math.abs(lastTop - previousTop) < 4) return;

  // The last line holds one word, or the end of one: tie the last two words.
  const end = words[words.length - 1].end;
  const made = tieRange(nodes, previous.start, end);
  if (!made.length) return;

  const tied = nodes.map((node) => node.data).join('');
  const tiedEnd = tied.trimEnd().length;
  const firstTop = lineTop(nodes, previous.start);
  const endTop = lineTop(nodes, tiedEnd - 1);
  const range = document.createRange();
  const startAt = locate(nodes, previous.start);
  const endAt = locate(nodes, tiedEnd - 1);
  let fits = firstTop !== null && endTop !== null && Math.abs(firstTop - endTop) < 4 && startAt !== null && endAt !== null;
  if (fits && startAt && endAt) {
    range.setStart(startAt[0], startAt[1]);
    range.setEnd(endAt[0], endAt[1] + 1);
    const box = block.getBoundingClientRect();
    const style = getComputedStyle(block);
    const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    const pair = range.getBoundingClientRect();
    fits = pair.left >= left - 1 && pair.right <= right + 1;
  }
  if (fits) {
    edits.push(...made);
    return;
  }
  for (let i = made.length - 1; i >= 0; i--) made[i].node.data = made[i].before;
}

/** Node and offset of the character at `index` of the block's text. */
function locate(nodes: Text[], index: number): [Text, number] | null {
  let start = 0;
  for (const node of nodes) {
    if (index < start + node.data.length) return [node, index - start];
    start += node.data.length;
  }
  return null;
}

/** Turns the spaces of [from, to) into non-breaking spaces and forbids a break after its hyphens and slashes. */
function tieRange(nodes: Text[], from: number, to: number): Edit[] {
  const made: Edit[] = [];
  let start = 0;
  for (const node of nodes) {
    const before = node.data;
    const a = Math.max(from - start, 0);
    const b = Math.min(to - start, before.length);
    start += before.length;
    if (a >= b) continue;
    let middle = '';
    for (let i = a; i < b; i++) {
      const c = before[i];
      if (BREAKABLE_SPACE.test(c)) middle += NBSP;
      else if (SOFT_BREAK.test(c) && i + 1 < before.length && before[i + 1] !== WJ && WORD.test(before[i + 1])) middle += c + WJ;
      else middle += c;
    }
    const after = before.slice(0, a) + middle + before.slice(b);
    if (after !== before) {
      node.data = after;
      made.push({ node, before, after });
    }
  }
  return made;
}
