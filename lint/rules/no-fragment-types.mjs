/**
 * no-fragment-types — a shape the code passes around is a full named type,
 * never a fragment of another. Two findings, no autofix (the full type is
 * written out by hand):
 *
 *   - a fragment utility type: `Partial<T>`, `Required<T>`, `Pick<T, K>`,
 *     `Omit<T, K>`, wherever a type is written (annotation, alias, `extends`).
 *   - an `&` intersection whose operands are all named or literal object types
 *     (`A & B`, `A & { c: string }`): an ad hoc type mixed from pieces.
 *
 * Wrappers that keep the whole shape (`Readonly`, `Record`, `NonNullable`,
 * `Array`) pass, as does an intersection with a non-object operand such as the
 * brand idiom `string & { __brand: 'Id' }`. A type parameter counts as a named
 * type, so `T & Opts` is flagged. Scoped to `src/`.
 */

const FRAGMENT_UTILITIES = new Set(['Partial', 'Required', 'Pick', 'Omit']);

// a named type or an inline object type
function isObjectShape(type) {
  return type.type === 'TSTypeReference' || type.type === 'TSTypeLiteral';
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'a type is declared in full and named, never as a Partial/Pick/Omit fragment or an `&` mix of object types',
      command: 'lint',
      severity: 'warn',
      files: ['**/src/**/*.{ts,tsx,mts,cts}'],
    },
    messages: {
      fragmentUtility: '`{{name}}<…>` is a fragment of another type; declare the full named type instead',
      intersection: '`&` mixes object types into an ad hoc shape; declare the full named type instead',
    },
    schema: [],
  },
  create(context) {
    function checkName(node, id) {
      if (id.type !== 'Identifier' || !FRAGMENT_UTILITIES.has(id.name)) return;
      context.report({ node, messageId: 'fragmentUtility', data: { name: id.name } });
    }

    return {
      TSTypeReference(node) {
        checkName(node, node.typeName);
      },
      TSInterfaceHeritage(node) {
        checkName(node, node.expression);
      },
      TSIntersectionType(node) {
        if (node.types.every(isObjectShape)) context.report({ node, messageId: 'intersection' });
      },
    };
  },
};
