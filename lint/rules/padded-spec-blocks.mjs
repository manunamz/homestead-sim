/**
 * padded-spec-blocks — grouping spec blocks carry blank-line padding just
 * inside their braces (docs/CODE.md § tests: "Pad with a blank line between
 * describe/it blocks"). A `describe` / `context` callback (incl. `.only` /
 * `.skip`) needs one blank line after its opening `{` and one before its
 * closing `}`:
 *
 *   describe('x', () => {
 *                          // <- blank
 *     it('a', () => { ... });
 *                          // <- blank
 *   });
 *
 * Padding is exactly one blank line, and consecutive spec calls (`describe`
 * / `context` / `it` / `test`) sit one blank line apart; a section is a
 * one-line `// label`, never a second blank line. Leaf `it` bodies are left
 * alone (the assertion body is not a grouping block); the `blocks` option
 * names which callees count as grouping blocks. warn-tier, format command.
 * An empty block has nothing to pad.
 */

const DEFAULT_BLOCKS = ['describe', 'context'];
const LEAF_TESTS = ['it', 'test'];

// `describe` (Identifier) or `describe.only` / `describe.skip` (MemberExpression)
function calleeName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier') {
    return callee.object.name;
  }
  return null;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    docs: {
      description: 'require blank-line padding inside describe/context spec blocks',
      command: 'format',
      severity: 'warn',
      files: ['**/test/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}', '**/*.spec.{ts,mts,js,mjs}', '**/*.test.{ts,mts,js,mjs}'],
    },
    messages: {
      padTop: 'blank line required after the opening of this {{name}} block',
      padBottom: 'blank line required before the closing of this {{name}} block',
      extraTop: 'one blank line after the opening of this {{name}} block, not {{blanks}}',
      extraBottom: 'one blank line before the closing of this {{name}} block, not {{blanks}}',
      padBetween: 'one blank line between spec blocks, not {{blanks}}; mark a section with a one-line comment',
    },
    schema: [
      {
        type: 'object',
        properties: {
          blocks: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const names = new Set(context.options[0]?.blocks ?? DEFAULT_BLOCKS);
    const specNames = new Set([...names, ...DEFAULT_BLOCKS, ...LEAF_TESTS]);
    const sourceCode = context.sourceCode;

    // the whitespace between two tokens, replaced by exactly one blank line
    function oneBlankLine(fixer, before, after) {
      const indent = sourceCode.lines[after.loc.start.line - 1].slice(0, after.loc.start.column);
      return fixer.replaceTextRange([before.range[1], after.range[0]], `\n\n${indent}`);
    }

    function isSpecCall(stmt) {
      if (stmt?.type !== 'ExpressionStatement' || stmt.expression.type !== 'CallExpression') return false;
      const name = calleeName(stmt.expression.callee);
      return name !== null && specNames.has(name);
    }

    // consecutive spec calls in one statement list sit one blank line apart
    function checkSiblings(statements) {
      for (let i = 1; i < statements.length; i++) {
        if (!isSpecCall(statements[i - 1]) || !isSpecCall(statements[i])) continue;
        // a trailing comment on the previous call's closing line belongs to that line
        let before = sourceCode.getLastToken(statements[i - 1]);
        let after = sourceCode.getTokenAfter(before, { includeComments: true });
        while ((after.type === 'Line' || after.type === 'Block') && after.loc.start.line === before.loc.end.line) {
          before = after;
          after = sourceCode.getTokenAfter(before, { includeComments: true });
        }
        const gap = after.loc.start.line - before.loc.end.line;
        if (gap !== 2) {
          context.report({
            node: statements[i],
            messageId: 'padBetween',
            data: { blanks: Math.max(gap - 1, 0) },
            fix: (fixer) => oneBlankLine(fixer, before, after),
          });
        }
      }
    }

    function check(node) {
      const name = calleeName(node.callee);
      if (name === null || !names.has(name)) return;
      // the grouping block is the callback body (arrow or function expression)
      const fn = node.arguments.find((a) =>
        (a.type === 'ArrowFunctionExpression' || a.type === 'FunctionExpression')
        && a.body.type === 'BlockStatement');
      if (!fn) return;
      const block = fn.body;
      if (block.body.length === 0) return; // empty block: nothing to pad
      const openBrace = sourceCode.getFirstToken(block);
      const closeBrace = sourceCode.getLastToken(block);
      const firstContent = sourceCode.getTokenAfter(openBrace, { includeComments: true });
      const lastContent = sourceCode.getTokenBefore(closeBrace, { includeComments: true });
      // a blank line = at least a two-line gap between the brace and its content;
      // the fix inserts the newlines needed to reach that gap (so it lands in one pass)
      const topGap = firstContent.loc.start.line - openBrace.loc.end.line;
      if (topGap > 2) {
        context.report({
          node: openBrace,
          messageId: 'extraTop',
          data: { name, blanks: topGap - 1 },
          fix: (fixer) => oneBlankLine(fixer, openBrace, firstContent),
        });
      } else if (topGap < 2) {
        context.report({
          node: openBrace,
          messageId: 'padTop',
          data: { name },
          fix: (fixer) => fixer.insertTextAfter(openBrace, '\n'.repeat(2 - topGap)),
        });
      }
      const bottomGap = closeBrace.loc.start.line - lastContent.loc.end.line;
      if (bottomGap > 2) {
        context.report({
          node: closeBrace,
          messageId: 'extraBottom',
          data: { name, blanks: bottomGap - 1 },
          fix: (fixer) => oneBlankLine(fixer, lastContent, closeBrace),
        });
      } else if (bottomGap < 2) {
        context.report({
          node: closeBrace,
          messageId: 'padBottom',
          data: { name },
          fix: (fixer) => fixer.insertTextBefore(closeBrace, '\n'.repeat(2 - bottomGap)),
        });
      }
    }

    return {
      CallExpression: check,
      Program: (node) => checkSiblings(node.body),
      BlockStatement: (node) => checkSiblings(node.body),
    };
  },
};
