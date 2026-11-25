/**
 * declarative-specs — neighbouring leaf tests (`it` / `test`, incl. `.only` /
 * `.skip`) whose bodies share one token shape belong to one curried runner
 * (docs/CODE.md § tests: "prefer parametrized tests with data fed into test
 * runners"). Data literals (strings, numbers, templates, regexes) count as one
 * placeholder each, so tests that differ only in their data read as the same
 * shape. Each test is compared with the one before it; a run of `suggestAt`
 * alike tests suggests a runner and a run of `insistAt` insists on one.
 *
 * Each case stays in its own `it`: tests made by a loop (`for...of`,
 * `forEach`, `.each`) over rows declared in the same file are flagged, as is
 * a table handed to a local function that loops over it. Imported and
 * computed rows are left alone.
 *
 * warn-tier: a test whose setup must read on its own keeps its body behind a
 * disable comment that says why.
 */

const LEAF_TESTS = new Set(['it', 'test']);
const DATA_TOKENS = new Set(['String', 'Numeric', 'Template', 'RegularExpression']);

// `it` (Identifier) or `it.only` / `it.skip` (MemberExpression)
function calleeName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier') {
    return callee.object.name;
  }
  return null;
}

/**
 * Shared tokens over total tokens (the Dice ratio of the longest common
 * subsequence): 1 for identical shapes, 0 for shapes with nothing in common.
 */
export function shapeSimilarity(a, b) {
  if (a.length + b.length === 0) return 1;
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = [0];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    prev = cur;
  }
  return (2 * prev[b.length]) / (a.length + b.length);
}

// the expression under `as const`, `satisfies` and `!`
function unwrap(node) {
  let expr = node;
  while (expr && ['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression'].includes(expr.type)) {
    expr = expr.expression;
  }
  return expr;
}

function isFunction(node) {
  return ['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration'].includes(node.type);
}

function isMethodCall(node, name) {
  return node.type === 'CallExpression'
    && node.callee.type === 'MemberExpression'
    && node.callee.property.type === 'Identifier'
    && node.callee.property.name === name;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'flag runs of alike tests that read better through a curried runner, and tests made by a loop',
      command: 'lint',
      severity: 'warn',
      files: ['**/test/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}', '**/*.spec.{ts,mts,js,mjs}', '**/*.test.{ts,mts,js,mjs}'],
    },
    messages: {
      suggestRunner: '{{count}} neighbouring tests share one shape; consider one curried runner, with each case in its own it',
      insistRunner: '{{count}} neighbouring tests share one shape; make one curried runner, with each case in its own it',
      loopedCases: 'tests made by a loop over a case table; write each case as its own it, through a curried runner',
    },
    schema: [
      {
        type: 'object',
        properties: {
          suggestAt: { type: 'integer', minimum: 2 },
          insistAt: { type: 'integer', minimum: 2 },
          similarity: { type: 'number', minimum: 0, maximum: 1 },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = context.options[0] ?? {};
    const suggestAt = options.suggestAt ?? 3;
    const insistAt = options.insistAt ?? 5;
    const similarity = options.similarity ?? 0.8;
    const sourceCode = context.sourceCode;

    // the function body of a leaf test, or null for any other statement
    function testBody(stmt) {
      if (stmt.type !== 'ExpressionStatement' || stmt.expression.type !== 'CallExpression') return null;
      const call = stmt.expression;
      if (!LEAF_TESTS.has(calleeName(call.callee))) return null;
      const fn = call.arguments[1];
      if (fn?.type !== 'ArrowFunctionExpression' && fn?.type !== 'FunctionExpression') return null;
      return fn.body;
    }

    function shapeOf(body) {
      return sourceCode.getTokens(body).map((t) => (DATA_TOKENS.has(t.type) ? t.type : t.value));
    }

    function report(runStmts) {
      const count = runStmts.length;
      if (count < suggestAt) return;
      const messageId = count >= insistAt ? 'insistRunner' : 'suggestRunner';
      context.report({ node: runStmts[0], messageId, data: { count: String(count) } });
    }

    function checkStatements(node) {
      let runStmts = [];
      let lastShape = null;
      for (const stmt of node.body) {
        const body = testBody(stmt);
        if (!body) {
          report(runStmts);
          runStmts = [];
          lastShape = null;
          continue;
        }
        const shape = shapeOf(body);
        if (lastShape && shapeSimilarity(lastShape, shape) < similarity) {
          report(runStmts);
          runStmts = [];
        }
        runStmts.push(stmt);
        lastShape = shape;
      }
      report(runStmts);
    }

    function variableOf(identifier) {
      let scope = sourceCode.getScope(identifier);
      while (scope) {
        const variable = scope.set.get(identifier.name);
        if (variable) return variable;
        scope = scope.upper;
      }
      return null;
    }

    // rows written out in this file: an array literal, or a name for one
    function isLocalTable(node) {
      const expr = unwrap(node);
      if (expr?.type === 'ArrayExpression') return true;
      if (expr?.type !== 'Identifier') return false;
      const def = variableOf(expr)?.defs[0];
      return def?.type === 'Variable'
        && def.node.id.type === 'Identifier'
        && unwrap(def.node.init)?.type === 'ArrayExpression';
    }

    const reported = new Set();

    function reportLoop(node) {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node, messageId: 'loopedCases' });
    }

    // the calls that hand a local table to the function whose parameter is looped over
    function reportTableCalls(param) {
      const fn = param.node;
      const index = fn.params.findIndex((p) => p === param.name);
      const id = fn.id ?? (fn.parent.type === 'VariableDeclarator' ? fn.parent.id : null);
      if (index < 0 || id?.type !== 'Identifier') return;
      for (const ref of variableOf(id)?.references ?? []) {
        const call = ref.identifier.parent;
        if (call.type !== 'CallExpression' || call.callee !== ref.identifier) continue;
        if (isLocalTable(call.arguments[index])) reportLoop(call);
      }
    }

    function checkRows(rows, loop) {
      if (isLocalTable(rows)) {
        reportLoop(loop);
        return;
      }
      const expr = unwrap(rows);
      if (expr.type !== 'Identifier') return;
      const def = variableOf(expr)?.defs[0];
      if (def?.type === 'Parameter') reportTableCalls(def);
    }

    // every loop between a test and the function that holds it
    function checkLoops(test) {
      for (let node = test; node.parent; node = node.parent) {
        const parent = node.parent;
        if (parent.type === 'ForOfStatement') {
          checkRows(parent.right, parent);
        } else if (isFunction(node)) {
          if (!isMethodCall(parent, 'forEach') || parent.arguments[0] !== node) return;
          checkRows(parent.callee.object, parent);
        }
      }
    }

    function checkCall(node) {
      if (LEAF_TESTS.has(calleeName(node.callee))) {
        if (isMethodCall(node, 'each')) {
          if (node.arguments[0]) checkRows(node.arguments[0], node);
          return;
        }
        checkLoops(node);
      }
    }

    return {
      Program: checkStatements,
      BlockStatement: checkStatements,
      CallExpression: checkCall,
    };
  },
};
