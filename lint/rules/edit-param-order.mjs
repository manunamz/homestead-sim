/**
 * edit-param-order — an exported edit-style function is data-last:
 * `(old, new, content)`, never `(content, old, new)`. Data-last is
 * curry/pipe friendly and the old -> new mapping reads naturally with the
 * content threaded last.
 *
 * wikirefs is the reference (`renameWikiRefs`, `renameHeader`, `retype*`: all
 * `(old, new, content, opts?)`); caml's old `renameKey(content, oldKey,
 * newKey)` is the reference violator. The content-ish param (names from the
 * `contentNames` option, default `['content']`) may only be followed by
 * options-ish params: optional (`?`), defaulted, destructured, rest, or
 * named opts/options. Only exported declarations are checked (named, const
 * arrow/function, default); `export { f }` specifier lists are out of scope
 * for this cheap structural pass.
 */

const DEFAULT_CONTENT_NAMES = ['content'];
const OPTS_NAME = /^opt(?:ion)?s?$/i;

function paramName(p) {
  if (p.type === 'Identifier') return p.name;
  if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') return p.left.name;
  return null;
}

// options-ish: anything legitimately allowed after the content param
function isOptionsIsh(p) {
  if (p.type === 'AssignmentPattern') return true; // defaulted
  if (p.type === 'RestElement') return true;
  if (p.type === 'ObjectPattern' || p.type === 'ArrayPattern') return true; // destructured options
  if (p.type === 'Identifier') {
    if (p.optional) return true; // TS `opts?`
    if (OPTS_NAME.test(p.name)) return true;
  }
  return false;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'require exported edit-style functions to be data-last: (old, new, content), never (content, old, new)',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      contentNotLast: "exported edit function '{{fn}}' takes '{{param}}' before other data params; edit signatures are data-last: (old, new, {{param}})",
    },
    schema: [
      {
        type: 'object',
        properties: {
          contentNames: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const contentNames = new Set(context.options[0]?.contentNames ?? DEFAULT_CONTENT_NAMES);

    function checkFn(fnNode, fnName) {
      const params = fnNode.params;
      const contentIdx = params.findIndex((p) => {
        const name = paramName(p);
        return name !== null && contentNames.has(name);
      });
      if (contentIdx === -1) return;
      for (const p of params.slice(contentIdx + 1)) {
        if (!isOptionsIsh(p)) {
          context.report({
            node: params[contentIdx],
            messageId: 'contentNotLast',
            data: { fn: fnName, param: paramName(params[contentIdx]) },
          });
          return;
        }
      }
    }

    function checkExported(decl) {
      if (!decl) return;
      if (decl.type === 'FunctionDeclaration') {
        checkFn(decl, decl.id ? decl.id.name : '(default)');
        return;
      }
      if (decl.type === 'ArrowFunctionExpression' || decl.type === 'FunctionExpression') {
        checkFn(decl, '(default)');
        return;
      }
      if (decl.type === 'VariableDeclaration') {
        for (const d of decl.declarations) {
          if (d.init && (d.init.type === 'ArrowFunctionExpression' || d.init.type === 'FunctionExpression')) {
            checkFn(d.init, d.id.type === 'Identifier' ? d.id.name : '(destructured)');
          }
        }
      }
    }

    return {
      ExportNamedDeclaration(node) {
        checkExported(node.declaration);
      },
      ExportDefaultDeclaration(node) {
        checkExported(node.declaration);
      },
    };
  },
};
