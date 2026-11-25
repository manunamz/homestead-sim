/**
 * export-per-line: an `export { }` list with two or more names gives each name its
 * own line, so a public api reads top to bottom and a diff touches one name. One name
 * stays on one line. eslint.format.mjs scopes the rule to package index files.
 * Autofix rewrites the list, except when a comment sits inside it.
 */

export default {
  meta: {
    type: 'layout',
    docs: {
      description: 'give each name in a multi-name `export { }` list its own line',
      command: 'format',
      severity: 'warn',
      files: ['**/src/index.ts'],
    },
    fixable: 'whitespace',
    messages: {
      perLine: 'list each exported name on its own line',
    },
    schema: [],
  },
  create(context) {
    const source = context.sourceCode;
    return {
      ExportNamedDeclaration(node) {
        const specs = node.specifiers;
        if (specs.length < 2) { return; }
        const open = source.getTokenBefore(specs[0]);
        const close = source.getTokenAfter(specs[specs.length - 1], (t) => t.value === '}');
        const ok = open.loc.end.line < specs[0].loc.start.line
          && specs.every((s, i) => i === 0 || specs[i - 1].loc.end.line < s.loc.start.line)
          && specs[specs.length - 1].loc.end.line < close.loc.start.line;
        if (ok) { return; }
        context.report({
          node,
          messageId: 'perLine',
          fix(fixer) {
            if (source.commentsExistBetween(open, close)) { return null; }
            const indent = ' '.repeat(node.loc.start.column);
            const names = specs.map((s) => `${indent}  ${source.getText(s)},\n`).join('');
            return fixer.replaceTextRange([open.range[0], close.range[1]], `{\n${names}${indent}}`);
          },
        });
      },
    };
  },
};
