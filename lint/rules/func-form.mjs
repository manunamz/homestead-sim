/**
 * func-form — the hard half of the const-vs-function house convention: a
 * function assigned to a `const` / `let` (arrow or function expression) that
 * is RECURSIVE should be a `function` declaration. Named recursion reads
 * cleaner as a declaration and avoids self-reference through a binding that
 * has not finished initializing. Recursion is detected via scope analysis
 * (the declared variable is referenced inside its own initializer), so a
 * same-named inner shadow does not count. The softer "lean const by default"
 * bias stays prose; this rule only flags the mechanical case.
 *
 * Autofix rewrites the statement in place, preserving async, generics,
 * params, return type, and body; a concise arrow body becomes
 * `{ return expr; }`. The fix is WITHHELD (report-only) when the body uses
 * `this` or `arguments`, since a declaration rebinds both, and for
 * multi-declarator statements, where splicing one declarator out is unsafe.
 */

// `this` / `arguments` used by the initializer function itself (nested
// non-arrow functions rebind their own, so the walk stops at their boundary)
function usesThisOrArguments(fn) {
  const stack = [...fn.params.map((p) => ({ node: p, parent: fn })), { node: fn.body, parent: fn }];
  while (stack.length > 0) {
    const { node, parent } = stack.pop();
    if (node.type === 'ThisExpression') return true;
    if (node.type === 'Identifier' && node.name === 'arguments') {
      const memberProp = parent.type === 'MemberExpression' && parent.property === node && !parent.computed;
      const propKey = parent.type === 'Property' && parent.key === node && !parent.computed;
      if (!memberProp && !propKey) return true;
    }
    // a nested function (non-arrow) owns its own this/arguments
    if (node !== fn.body && (node.type === 'FunctionExpression' || node.type === 'FunctionDeclaration')) continue;
    for (const key of Object.keys(node)) {
      if (key === 'parent') continue;
      const value = node[key];
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item.type === 'string') stack.push({ node: item, parent: node });
        }
      } else if (value && typeof value.type === 'string') {
        stack.push({ node: value, parent: node });
      }
    }
  }
  return false;
}

// `const foo = <T>(a: A): R => body;` becomes `function foo<T>(a: A): R { body }`
function buildDeclaration(sourceCode, name, fn) {
  const asyncPrefix = fn.async ? 'async ' : '';
  const star = fn.generator ? '*' : '';
  const typeParams = fn.typeParameters ? sourceCode.getText(fn.typeParameters) : '';
  const params = `(${fn.params.map((p) => sourceCode.getText(p)).join(', ')})`;
  const returnType = fn.returnType ? sourceCode.getText(fn.returnType) : '';
  const body = fn.body.type === 'BlockStatement'
    ? sourceCode.getText(fn.body)
    : `{ return ${sourceCode.getText(fn.body)}; }`;
  return `${asyncPrefix}function${star} ${name}${typeParams}${params}${returnType} ${body}`;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description: 'require recursive const/let function initializers to be function declarations',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      preferDeclaration: 'recursive function `{{name}}` should be a `function` declaration, not a `const`/`let` initializer',
      preferDeclarationManual: 'recursive function `{{name}}` should be a `function` declaration; its body uses `this` or `arguments`, so rewrite it by hand',
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode;

    function check(node) {
      const declaration = node.parent;
      if (declaration.kind !== 'const' && declaration.kind !== 'let') return;
      if (node.id.type !== 'Identifier' || node.init === null) return;
      const fn = node.init;
      if (fn.type !== 'ArrowFunctionExpression' && fn.type !== 'FunctionExpression') return;
      // recursion = the declared variable is referenced inside its own initializer
      const [variable] = sourceCode.getDeclaredVariables(node);
      const recursive = variable.references.some((ref) =>
        ref.identifier.range[0] >= fn.range[0] && ref.identifier.range[1] <= fn.range[1]);
      if (!recursive) return;
      // a declaration rebinds this/arguments: report, but leave the rewrite to the author
      if (usesThisOrArguments(fn)) {
        context.report({ node: node.id, messageId: 'preferDeclarationManual', data: { name: node.id.name } });
        return;
      }
      // multi-declarator: splicing one declarator out is unsafe, report without fix
      if (declaration.declarations.length > 1) {
        context.report({ node: node.id, messageId: 'preferDeclaration', data: { name: node.id.name } });
        return;
      }
      context.report({
        node: node.id,
        messageId: 'preferDeclaration',
        data: { name: node.id.name },
        fix: (fixer) => fixer.replaceText(declaration, buildDeclaration(sourceCode, node.id.name, fn)),
      });
    }

    return {
      VariableDeclarator: check,
    };
  },
};
