/**
 * no-interior-newline — within a `+` string concatenation, every piece keeps
 * its `\n` in the trailing run.
 *
 * The per-line-concatenation style (the spec-fixture shape) is:
 *
 *   content: 'line one\n'
 *     + 'line two\n',
 *
 * so each concatenated piece ends on its `\n`. An interior `\n` in a piece
 * (`'a\nb' + ...`) means the split is wrong and gets flagged.
 *
 * The rule governs ONLY concatenation. A standalone literal may span lines
 * (`'a\nb'` on its own is fine): inline multi-line literals are readable and
 * common in fixtures, so the rule does not force them to be split.
 *
 * Two things are never flagged:
 *   - template literals (a different node, never visited);
 *   - regex-source strings — a `\n` inside a `new RegExp(...)` / `RegExp(...)`
 *     argument is a newline MATCHER, not a line break, so `+ '(?<!\n)'` and
 *     friends stay exempt even inside a concatenation.
 *
 * The eslint-rule form of the former `check-strings` checker: the parser hands
 * us string `Literal` nodes already tokenized, so no manual quote-matching or
 * comment-stripping is needed.
 */

// a literal is regex-source when its concatenation chain feeds a `RegExp`
// constructor; walk up through the `+` chain and check what it lands in.
function inRegExpCall(node) {
  let cur = node.parent;
  while (cur) {
    if (cur.type === 'BinaryExpression' && cur.operator === '+') {
      cur = cur.parent;
      continue;
    }
    return (cur.type === 'NewExpression' || cur.type === 'CallExpression')
      && cur.callee
      && cur.callee.type === 'Identifier'
      && cur.callee.name === 'RegExp';
  }
  return false;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'within a `+` string concatenation, keep every `\\n` in the trailing run (no interior `\\n` in a concatenated piece)',
      command: 'format',
      severity: 'warn',
    },
    messages: {
      interior: 'interior `\\n` in a concatenated string piece; split into per-line concatenation (every `\\n` belongs to the trailing run)',
    },
    schema: [],
  },
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value !== 'string') return;
        const raw = node.raw;
        if (!raw || raw.length < 2) return;
        // only a piece of a `+` concatenation is governed; a standalone
        // literal may span lines
        if (!(node.parent
          && node.parent.type === 'BinaryExpression'
          && node.parent.operator === '+')) return;
        // regex-source strings carry `\n` as a matcher, not a line break
        if (inRegExpCall(node)) return;
        const body = raw.slice(1, -1);                 // strip the surrounding quotes
        const withoutTrailing = body.replace(/(\\n)+$/, ''); // drop the trailing `\n` run
        if (withoutTrailing.includes('\\n')) {
          context.report({ node, messageId: 'interior' });
        }
      },
    };
  },
};
