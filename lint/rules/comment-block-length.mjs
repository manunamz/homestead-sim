/**
 * comment-block-length — flags a contiguous comment block over `maxLines`
 * (default 12): a prompt to move the prose to a README, jsdoc, or spec doc.
 * Warn-tier: the final call on a block stays human.
 *
 * Contiguous = comments on adjacent lines with no code token between them;
 * a /* ... *\/ block counts its full line span.
 */

const DEFAULT_MAX_LINES = 12;

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'flag over-long contiguous comment blocks',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      tooLong: '{{lines}}-line comment block (over {{max}}); move the prose to a README, jsdoc, or spec doc',
    },
    schema: [
      {
        type: 'object',
        properties: {
          maxLines: { type: 'integer', minimum: 1 },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const maxLines = context.options[0]?.maxLines ?? DEFAULT_MAX_LINES;
    const sourceCode = context.sourceCode;

    function codeBetween(prev, next) {
      const token = sourceCode.getTokenAfter(prev);
      return token !== null && token.range[0] < next.range[0];
    }

    return {
      Program() {
        const comments = sourceCode.getAllComments();
        // group contiguous comments into blocks
        const blocks = [];
        for (const comment of comments) {
          const current = blocks[blocks.length - 1];
          const prev = current ? current[current.length - 1] : null;
          if (prev
            && comment.loc.start.line <= prev.loc.end.line + 1
            && !codeBetween(prev, comment)) {
            current.push(comment);
          } else {
            blocks.push([comment]);
          }
        }
        for (const block of blocks) {
          const lines = block[block.length - 1].loc.end.line - block[0].loc.start.line + 1;
          if (lines > maxLines) {
            context.report({
              loc: { start: block[0].loc.start, end: block[block.length - 1].loc.end },
              messageId: 'tooLong',
              data: { lines: String(lines), max: String(maxLines) },
            });
          }
        }
      },
    };
  },
};
