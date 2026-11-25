/**
 * no-silent-catch — NEVER FAIL SILENTLY. A `catch` with an
 * empty body (comments included: a comment is not handling) swallows the
 * failure; so does `.catch(() => {})`. A body that only returns a fallback
 * (`return null`, `return []`, a bare `return`) swallows it too: the caller
 * cannot tell the failure from a real empty result. Rejection handlers count
 * the same, whether passed to `.catch` or as the second argument of `.then`.
 * Every catch must do one of: rethrow
 * with context, return errors-as-data preserving the original message, or
 * report the named condition up a channel (logger warn/error) so it can be
 * handled properly. The built-in `no-empty` misses the comment-only case —
 * `catch { /* may be gone *\/ }` passes it — which is exactly the shape this
 * rule exists to flag. No autofix: the right handling is a judgment call.
 */

function isFunction(node) {
  return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression';
}

// a value a caller cannot tell from a real result: a literal, `undefined`, `[]`, `{}`
function isFallbackValue(node) {
  if (node.type === 'Literal') return true;
  if (node.type === 'Identifier') return node.name === 'undefined';
  if (node.type === 'UnaryExpression') return node.argument.type === 'Literal';
  if (node.type === 'ArrayExpression') return node.elements.length === 0;
  if (node.type === 'ObjectExpression') return node.properties.length === 0;
  return false;
}

// a block that is one return of a fallback, or a bare return
function isFallbackBlock(block) {
  if (block.body.length !== 1) return false;
  const [stmt] = block.body;
  return stmt.type === 'ReturnStatement' && (stmt.argument === null || isFallbackValue(stmt.argument));
}

// the rejection handler of a `.catch(h)` or `.then(ok, h)` call
function rejectionHandler(node) {
  const { callee } = node;
  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') return null;
  if (callee.property.name === 'catch') return node.arguments[0] ?? null;
  if (callee.property.name === 'then') return node.arguments[1] ?? null;
  return null;
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow catch blocks and rejection handlers that swallow the failure (empty, comment-only, or fallback-only bodies) — handle, rethrow with context, or report up the chain',
      command: 'lint',
      severity: 'error',
    },
    messages: {
      silentCatch: 'silent catch: the failure is swallowed (a comment is not handling). rethrow with context, return errors-as-data, or report via the logger — never fail silently',
      silentCatchFn: 'silent `.catch` handler: the rejection is swallowed. report it or handle the named condition — `.catch(() => {})` is banned',
      fallbackCatch: 'fallback catch: returning a default hides the failure from the caller. rethrow with context, return errors-as-data, or handle one named condition and rethrow the rest',
      fallbackCatchFn: 'fallback rejection handler: yielding a default hides the failure from the caller. report it, return errors-as-data, or handle one named condition',
    },
    schema: [],
  },
  create(context) {
    return {
      CatchClause(node) {
        if (node.body.body.length === 0) {
          context.report({ node, messageId: 'silentCatch' });
        } else if (isFallbackBlock(node.body)) {
          context.report({ node, messageId: 'fallbackCatch' });
        }
      },
      CallExpression(node) {
        const handler = rejectionHandler(node);
        if (!handler || !isFunction(handler)) return;
        if (handler.body.type !== 'BlockStatement') {
          if (isFallbackValue(handler.body)) context.report({ node: handler, messageId: 'fallbackCatchFn' });
        } else if (handler.body.body.length === 0) {
          context.report({ node: handler, messageId: 'silentCatchFn' });
        } else if (isFallbackBlock(handler.body)) {
          context.report({ node: handler, messageId: 'fallbackCatchFn' });
        }
      },
    };
  },
};
