/**
 * comment-divider — a section label is a plain `// label`; dash dividers are
 * visual noise. Two findings, both autofixed, warn-tier:
 *
 *   - a line comment of only punctuation (`// -----`, `////`, `// ====`):
 *     the fix deletes it (the whole line when it stands alone).
 *   - a label padded with a run of three or more dash-like characters
 *     (`// ---- label`, `// label ====`, `// ── label ──`): the fix strips the runs.
 *
 * Only line comments whose text starts at most one space after `//` are read,
 * so an indented diagram line inside a comment block is left alone, as are a
 * dash inside prose and block comments.
 */

const SEPARATOR = /^ ?[-=─━═~*#/]+\s*$/;
const LEADING_RUN = /^ ?[-=─━═~*#]{3,}\s*(\S.*?)\s*(?:[-=─━═~*#]{3,})?\s*$/;
const TRAILING_RUN = /^ ?(\S.*?)\s*[-=─━═~*#]{3,}\s*$/;

/** a separator is three or more run characters, or a bare `////` */
function isSeparator(value) {
  if (!SEPARATOR.test(value)) return false;
  const text = value.trim();
  return text.length >= 3 || /^\/+$/.test(text);
}

/** the label inside a padded comment, else null; a shorter run on the other side goes too */
function paddedLabel(value) {
  const match = value.match(LEADING_RUN) ?? value.match(TRAILING_RUN);
  if (!match) return null;
  return match[1].replace(/^[-=─━═~*#]{2,}\s*/, '').replace(/\s*[-=─━═~*#]{2,}$/, '');
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description: 'a section label is a plain `// label`, never a dash divider',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      separator: 'divider line; delete it (a blank line or a `// label` is enough)',
      paddedLabel: 'padded section label; write `// {{label}}`',
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode;
    const text = sourceCode.getText();

    function separatorRange(comment) {
      const lineStart = comment.range[0] - comment.loc.start.column;
      const before = text.slice(lineStart, comment.range[0]);
      if (before.trim() !== '') {
        // a trailing comment after code: drop it and the space before it
        return [lineStart + before.trimEnd().length, comment.range[1]];
      }
      // take the newline before the line, so the fix never touches the next comment's range
      if (lineStart > 0) return [lineStart - 1, comment.range[1]];
      const end = text[comment.range[1]] === '\n' ? comment.range[1] + 1 : comment.range[1];
      return [lineStart, end];
    }

    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (comment.type !== 'Line') continue;
          if (isSeparator(comment.value)) {
            context.report({
              loc: comment.loc,
              messageId: 'separator',
              fix: (fixer) => fixer.removeRange(separatorRange(comment)),
            });
            continue;
          }
          const label = paddedLabel(comment.value);
          if (label !== null) {
            context.report({
              loc: comment.loc,
              messageId: 'paddedLabel',
              data: { label },
              fix: (fixer) => fixer.replaceText(comment, `// ${label}`),
            });
          }
        }
      },
    };
  },
};
