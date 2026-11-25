/**
 * operator-column — the wrapped pieces of a value share a column.
 *
 *   const rest: string = (end === i)
 *                      ? first
 *                      : last;
 *
 *   const items: string = value.map(f)
 *                              .join(g);
 *
 *   const text: string = 'a\n'
 *                      + 'b\n';
 *
 * The pieces line up with the value, and a leading operator (`+`, `&&`, `?`, `:`, ...)
 * sits one space to their left: two columns left of the value, or three for `&&`.
 * A chained call sits under the dot of the chain's first call.
 *
 * Governs the value of a declaration, an assignment, a `return`, or a type alias,
 * and the operators (not the chains) of a property or an arrow body, when the value
 * starts on that line. A piece already aligned by hand past a plain indent is left
 * alone (an operator one column past is not), and so are a parser setup (`.use(...)`
 * chain), a value whose first piece spans lines, and one whose line would pass the
 * hard limit.
 */

// past this, a piece was placed by hand
const PLAIN_INDENT = 4;
// hard/max-len
const MAX_LEN = 150;

const indentOf = (line) => line.length - line.trimStart().length;

// the operator tokens on the left spine of a value, or its ternary's `?` and `:`
function operatorsOf(value, src) {
  const between = (a, b, text) => src.getFirstTokenBetween(a, b, (t) => t.value === text);
  const ops = [];
  if (value.type === 'ConditionalExpression') {
    for (let cur = value; cur.type === 'ConditionalExpression'; cur = cur.alternate) {
      ops.push(between(cur.test, cur.consequent, '?'), between(cur.consequent, cur.alternate, ':'));
    }
    return ops;
  }
  if (value.type === 'TSConditionalType') {
    for (let cur = value; cur.type === 'TSConditionalType'; cur = cur.falseType) {
      ops.push(between(cur.extendsType, cur.trueType, '?'), between(cur.trueType, cur.falseType, ':'));
    }
    return ops;
  }
  const isBinary = (n) => n.type === 'BinaryExpression' || n.type === 'LogicalExpression';
  for (let cur = value; isBinary(cur); cur = cur.left) {
    ops.unshift(between(cur.left, cur.right, cur.operator));
    const inner = src.getTokenBefore(ops[0]);
    if (inner.value === ')' && inner.range[0] >= cur.left.range[1]) break; // a group is one piece
  }
  return ops;
}

// the dots of a value's chained calls, first call first
function dotsOf(value, src) {
  const dots = [];
  let cur = value;
  while (cur.type === 'CallExpression' && cur.callee.type === 'MemberExpression' && !cur.callee.computed) {
    if (cur.callee.property.name === 'use') return [];
    dots.unshift(src.getTokenBefore(cur.callee.property));
    cur = cur.callee.object;
  }
  return dots;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'layout',
    docs: {
      description: 'the wrapped pieces of a value line up with it: each leading operator one space to their left, chained calls under the first dot',
      command: 'format',
      severity: 'warn',
    },
    fixable: 'whitespace',
    messages: {
      operator: 'wrapped pieces line up with the value, each leading operator one space to their left',
      chain: 'chained calls line up under the dot of the first call',
    },
    schema: [],
  },
  create(context) {
    const src = context.sourceCode;

    // lines whose leading whitespace is text (inside a template literal or comment)
    function isTextLine(line) {
      const start = src.getIndexFromLoc({ line, column: 0 });
      const spans = (n) => n.range[0] < start && start < n.range[1];
      return src.ast.tokens.some((t) => t.type === 'Template' && spans(t)) || src.getAllComments().some(spans);
    }

    // each piece runs from its token's line to the line before the next piece
    function movePieces(fixer, pieces, lastLine) {
      const fixes = [];
      for (let i = 0; i < pieces.length; i++) {
        const { token, column, joined } = pieces[i];
        const from = token.loc.start.line;
        const to = i + 1 < pieces.length ? pieces[i + 1].token.loc.start.line - 1 : lastLine;
        const delta = column - token.loc.start.column;
        for (let line = from; line <= to; line++) {
          if (isTextLine(line)) return null;
          const start = src.getIndexFromLoc({ line, column: 0 });
          const text = src.lines[line - 1];
          if (line === from && joined) {
            const before = src.getTokenBefore(token);
            fixes.push(fixer.removeRange([before.range[1], token.range[0]]));
          } else if (text.trim() !== '') {
            const indent = indentOf(text);
            fixes.push(fixer.replaceTextRange([start, start + indent], ' '.repeat(Math.max(0, indent + delta))));
          }
        }
      }
      return fixes;
    }

    function check(value, anchor, { chains } = { chains: true }) {
      if (!value || src.getTokenBefore(value) !== anchor) return;
      const first = src.getFirstToken(value);
      if (first.loc.start.line !== anchor.loc.start.line) return;
      const base = indentOf(src.lines[anchor.loc.start.line - 1]);
      const leads = (t) => src.lines[t.loc.start.line - 1].slice(0, t.loc.start.column).trim() === '';
      const report = (pieces, messageId) => {
        const slipped = ({ token, column }) => messageId === 'operator' && token.loc.start.column === column + 1;
        const off = pieces.filter((piece) => piece.token.loc.start.column !== piece.column
                                          && (piece.token.loc.start.column <= base + PLAIN_INDENT || slipped(piece)));
        if (off.length === 0) return;
        const tooLong = ({ token, column }) => src.lines[token.loc.start.line - 1].length
                                             + column - token.loc.start.column > MAX_LEN;
        if (pieces.some(tooLong)) return;
        context.report({
          loc: off[0].token.loc,
          messageId,
          fix: (fixer) => movePieces(fixer, pieces, value.loc.end.line),
        });
      };

      const ops = operatorsOf(value, src).filter(leads);
      const spansLines = (token) => src.getTokenBefore(token).loc.end.line !== first.loc.start.line;
      if (ops.length > 0) {
        if (spansLines(ops[0])) return;
        const columnOf = (token) => Math.max(base, first.loc.start.column - token.value.length - 1);
        report(ops.map((token) => ({ token, column: columnOf(token) })), 'operator');
        return;
      }

      if (!chains) return;
      const dots = dotsOf(value, src);
      const wrapped = dots.filter(leads);
      if (wrapped.length === 0 || spansLines(wrapped[0])) return;
      const root = src.getTokenBefore(dots[0]);
      const joined = wrapped[0] === dots[0];
      if (joined && src.commentsExistBetween(root, dots[0])) return;
      const column = joined ? root.loc.end.column : dots[0].loc.start.column;
      report(wrapped.map((token, i) => (joined && i === 0)
        ? { token, column: base, joined: true }
        : { token, column }), 'chain');
    }

    return {
      VariableDeclarator(node) {
        if (node.init) check(node.init, src.getTokenAfter(node.id));
      },
      AssignmentExpression(node) {
        check(node.right, src.getTokenBefore(node.right));
      },
      Property(node) {
        check(node.value, src.getTokenBefore(node.value), { chains: false });
      },
      ArrowFunctionExpression(node) {
        check(node.body, src.getTokenBefore(node.body), { chains: false });
      },
      TSTypeAliasDeclaration(node) {
        check(node.typeAnnotation, src.getTokenBefore(node.typeAnnotation));
      },
      ReturnStatement(node) {
        check(node.argument, src.getFirstToken(node));
      },
    };
  },
};
