/**
 * qualified-directives — the shared configs run the core formatting rules
 * under `@stylistic/` (`@stylistic/indent`, `@stylistic/max-len`, ...), so an
 * eslint directive naming the bare core rule (`eslint-disable indent`)
 * suppresses nothing, and the format config does not report unused
 * directives, so nothing says so. Every directive form is read
 * (`eslint-disable`, `eslint-enable`, `-line`, `-next-line`), each name in its
 * comma list checked, and a bare replaced name is autofixed to the qualified
 * one. The justification after ` -- ` is left alone. Only comments eslint
 * itself reads as directives count: a directive quoted inside prose or
 * commented-out code is not one.
 */

/** the core rule names the shared configs enable as `@stylistic/<name>` */
export const REPLACED_RULES = new Set([
  'indent', 'quotes', 'semi', 'comma-dangle', 'eol-last',
  'no-trailing-spaces', 'no-multiple-empty-lines', 'max-len',
]);

// the directive keyword at the head of a comment, as eslint reads it
const DIRECTIVE = /^(\s*eslint-(?:disable|enable)(?:-(?:next-)?line)?)(?:\s|$)/;
// the ` -- reason` justification eslint splits off the rule list
const JUSTIFICATION = /\s-{2,}\s/;

// the rule names of a directive comment with their offsets in its value, or [] when it is not one
function directiveNames(value) {
  const head = value.match(DIRECTIVE);
  if (!head) return [];
  const start = head[1].length;
  const cut = value.slice(start).search(JUSTIFICATION);
  const list = cut === -1 ? value.slice(start) : value.slice(start, start + cut);
  const names = [];
  for (const m of list.matchAll(/[^\s,]+/g)) names.push({ name: m[0], offset: start + m.index });
  return names;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description: 'an eslint directive names the qualified `@stylistic/<rule>`, never the bare core rule the configs replace',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      bare: 'directive names `{{name}}`, which the shared configs run as `{{qualified}}`; the bare name suppresses nothing',
    },
    schema: [],
  },
  create(context) {
    const src = context.sourceCode;
    // `//` and `/*` both put the value two characters into the comment
    const VALUE_OFFSET = 2;

    return {
      Program() {
        for (const comment of src.getAllComments()) {
          for (const { name, offset } of directiveNames(comment.value)) {
            if (!REPLACED_RULES.has(name)) continue;
            const at = comment.range[0] + VALUE_OFFSET + offset;
            const qualified = `@stylistic/${name}`;
            context.report({
              loc: { start: src.getLocFromIndex(at), end: src.getLocFromIndex(at + name.length) },
              messageId: 'bare',
              data: { name, qualified },
              fix: (fixer) => fixer.replaceTextRange([at, at + name.length], qualified),
            });
          }
        }
      },
    };
  },
};
