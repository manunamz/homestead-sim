/**
 * no-comment-only-block — a branch or loop body that holds only comments does
 * nothing: the case it names is checked and then ignored. The built-in `no-empty`
 * passes it, since a comment counts as content there. Function bodies may be empty
 * on purpose, and `catch` is house/no-silent-catch's. A block that opens with a
 * `// log:` marker is skipped: it stands for a reason the function does not return
 * yet. No autofix: whether the check should act or go is a judgment call.
 */

const OWNED = new Set([
  'ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression',  // may be empty on purpose
  'CatchClause',                                                          // house/no-silent-catch
]);

const isLogMarker = (comment) => /^\s*log:/.test(comment.value);

export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow a branch or loop body that holds only comments — handle the case, or drop the check',
      command: 'lint',
      severity: 'error',
    },
    messages: {
      commentOnly: 'comment-only block: the case is checked and then ignored. handle it, or drop the check',
    },
    schema: [],
  },
  create(context) {
    return {
      BlockStatement(node) {
        if (node.body.length > 0 || OWNED.has(node.parent.type)) return;
        const comments = context.sourceCode.getCommentsInside(node);
        if (comments.length === 0 || isLogMarker(comments[0])) return;
        context.report({ node, messageId: 'commentOnly' });
      },
    };
  },
};
