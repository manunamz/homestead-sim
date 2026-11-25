/**
 * fixture-pieces — an expected-html string is one piece per output line, nested
 * two spaces per tag depth after the `+`, with depth carried across lines:
 *
 *   html: '<aside>\n'
 *       +   '<dl>\n'
 *       +     '<dt>a</dt>\n'
 *       +   '</dl>\n'
 *       + '</aside>\n',
 *
 * A line that does not fit under `max` (default 150) splits into one tag or
 * text run per piece at the same depths. A tag that still does not fit keeps
 * its first attribute and puts each further attribute on a piece one deeper.
 * The children of such a wrapped tag sit one in from its attributes (two in
 * from the tag), and its closer returns to the tag's depth:
 *
 *   html: '<a class="wiki"'
 *       +   ' href="/a">\n'
 *       +     'text\n'
 *       + '</a>\n',
 *
 * A markdown string (a `mkdn` key) is one piece per output line, no depth.
 *
 * The `+` sits two columns left of the first piece's quote. Void and
 * self-closing tags open no depth; an unmatched closer stays at 0. Everything
 * from a `<pre>` through its `</pre>` stays at the `<pre>` depth. Only a
 * chain of plain string literals is governed: a template or non-string piece
 * leaves it alone. A piece too long for any line is left to max-len.
 */

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
]);
const MARKDOWN_KEYS = ['mkdn'];

// the string pieces of a `+` chain, or null when any piece is not a string literal
function piecesOf(node) {
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    const left = piecesOf(node.left);
    const right = piecesOf(node.right);
    return left && right ? [...left, ...right] : null;
  }
  return node.type === 'Literal' && typeof node.value === 'string' ? [node] : null;
}

function isChainPart(node) {
  return node.parent?.type === 'BinaryExpression' && node.parent.operator === '+';
}

// the property or member name a value is bound to (`mkdn: …`, `testcase.mkdn = …`)
function keyOf(node) {
  const parent = node.parent;
  const key = parent?.type === 'Property' && parent.value === node ? parent.key
    : parent?.type === 'AssignmentExpression' && parent.right === node && parent.left.type === 'MemberExpression'
      ? parent.left.property
      : null;
  return key?.name ?? key?.value ?? null;
}

function escape(value, quote) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(new RegExp(quote, 'g'), `\\${quote}`)
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

// a value cut after each `\n`: one entry per output line, a blank line its own
function outputLines(value) {
  return value.match(/[^\n]*\n|[^\n]+$/g) ?? [value];
}

// the tags and text runs of an html value, each with its depth in the tag
// tree (pre content keeps the pre depth); a `\n` trails the token before it,
// and a blank line is its own token
function tokensOf(value) {
  const tokens = [];
  let depth = 0;
  let pre = null;
  for (const text of value.match(/<[^>]*>\n?|[^<\n]+\n?|<|\n/g) ?? []) {
    const tag = text.trimEnd();
    const name = tag.match(/^<\/?([A-Za-z][\w-]*)/)?.[1]?.toLowerCase();
    if (pre !== null) {
      if (text === '\n' && tokens.length && !tokens[tokens.length - 1].text.endsWith('\n')) {
        tokens[tokens.length - 1].text += text;
        continue;
      }
      tokens.push({ text, depth: pre, tag: Boolean(name) });
      if (name === 'pre' && tag.startsWith('</')) {
        depth = pre;
        pre = null;
      }
      continue;
    }
    if (name === 'pre' && !tag.startsWith('</')) {
      tokens.push({ text, depth, tag: true });
      pre = depth;
      continue;
    }
    if (tag.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      tokens.push({ text, depth });
      continue;
    }
    if (text === '\n' && tokens.length && !tokens[tokens.length - 1].text.endsWith('\n')) {
      tokens[tokens.length - 1].text += text;
      continue;
    }
    const opens = Boolean(name) && !tag.endsWith('/>') && !VOID_TAGS.has(name);
    tokens.push({ text, depth, tag: Boolean(name), opens });
    if (opens) depth += 1;
  }
  return tokens;
}

// a tag as its name plus first attribute, then one piece per further attribute
function attributePieces(text) {
  const m = text.match(/^(<[A-Za-z][\w-]*)((?:\s+[^\s=>/]+(?:=(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)(\s*\/?>\n?)$/);
  if (!m) return [text];
  const attrs = m[2].match(/\s+[^\s=>/]+(?:=(?:"[^"]*"|'[^']*'|[^\s>"']+))?/g) ?? [];
  if (attrs.length < 2) return [text];
  const pieces = [m[1] + attrs[0], ...attrs.slice(1)];
  pieces[pieces.length - 1] += m[3];
  return pieces;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'layout',
    fixable: 'code',
    docs: {
      description: 'expected html is one piece per line nested by tag depth, split by tag only where a line does not fit; markdown is one piece per line',
      command: 'format',
      severity: 'warn',
      files: ['**/test/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}', '**/cases/**/*.{ts,mts,js,mjs}', '**/*.spec.{ts,mts,js,mjs}', '**/*.test.{ts,mts,js,mjs}'],
    },
    messages: {
      layout: 'expected {{kind}}: one piece per line{{nesting}}',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: { type: 'integer', minimum: 1 },
          markdownKeys: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const max = context.options[0]?.max ?? 150;
    const markdownKeys = context.options[0]?.markdownKeys ?? MARKDOWN_KEYS;
    const src = context.sourceCode;

    function check(node) {
      if (isChainPart(node)) return;
      const pieces = piecesOf(node);
      if (!pieces) return;
      const value = pieces.map((p) => p.value).join('');
      const markdown = markdownKeys.includes(keyOf(node));
      if (!markdown && !value.trimStart().startsWith('<')) return;

      const quote = pieces[0].raw[0];
      const col = node.loc.start.column;
      const plus = ' '.repeat(Math.max(0, col - 2)) + '+';
      const suffix = src.lines[node.loc.end.line - 1].slice(node.loc.end.column).trimEnd().length;
      const fits = (text, depth, last) => col + 2 * depth + escape(text, quote).length + 2 + (last ? suffix : 0) <= max;

      const rows = markdown ? outputLines(value).map((text) => ({ text, depth: 0 })) : htmlRows(value, fits);
      if (laidOut(pieces, rows, plus)) return;

      const text = rows
        .map((r, i) => (i === 0 ? '' : `\n${prefixOf(plus, r.depth)}`) + `${quote}${escape(r.text, quote)}${quote}`)
        .join('');
      context.report({
        node,
        messageId: 'layout',
        data: markdown
          ? { kind: 'markdown', nesting: '' }
          : { kind: 'html', nesting: ` nested by tag depth, split by tag only where a line does not fit under ${max}` },
        fix: (fixer) => fixer.replaceText(node, text),
      });
    }

    return {
      BinaryExpression: check,
      Literal: check,
    };

    // the pieces already match the rows, each behind its exact prefix
    function laidOut(pieces, rows, plus) {
      if (pieces.length !== rows.length) return false;
      return pieces.every((p, i) => p.value === rows[i].text
        && (i === 0 || src.lines[p.loc.start.line - 1].slice(0, p.loc.start.column) === prefixOf(plus, rows[i].depth)));
    }
  },
};

function prefixOf(plus, depth) {
  return `${plus}${' '.repeat(1 + 2 * depth)}`;
}

// the target rows of an html value: one per output line where it fits, else
// one per token, else a too-long tag one per attribute; the descendants of a
// wrapped tag sit one further in, until its closer
function htmlRows(value, fits) {
  const tokens = tokensOf(value);
  const lines = [];
  for (const token of tokens) {
    const open = lines[lines.length - 1];
    if (open && !open[open.length - 1].text.endsWith('\n')) open.push(token);
    else lines.push([token]);
  }
  const wrapped = [];
  const depthOf = (t) => t.depth + wrapped.filter((d) => d < t.depth).length;
  const close = (t) => {
    if (t.text.startsWith('</') && wrapped[wrapped.length - 1] === t.depth) wrapped.pop();
  };
  return lines.flatMap((line, l) => {
    const last = l === lines.length - 1;
    const text = line.map((t) => t.text).join('');
    const depth = depthOf(line[0]);
    if (fits(text, depth, last)) {
      line.forEach(close);
      return [{ text, depth }];
    }
    return line.flatMap((t, i) => {
      const lastRow = last && i === line.length - 1;
      const depth = depthOf(t);
      close(t);
      if (!t.tag || fits(t.text, depth, lastRow)) return [{ text: t.text, depth }];
      const attrs = attributePieces(t.text);
      if (attrs.length > 1 && t.opens) wrapped.push(t.depth);
      return attrs.map((a, j) => ({ text: a, depth: depth + (j === 0 ? 0 : 1) }));
    });
  });
}
