/**
 * import-order — imports run in two contiguous tiers, in order:
 *
 *   1. global / third-party (node builtins, npm packages)
 *   2. local relative (`./`, `../`)
 *
 * An import whose tier is earlier than one already seen is flagged (monotonic
 * tiers imply each tier is an unbroken run). Side-effect imports (no specifiers:
 * css/json/polyfills) are invisible to ordering.
 */

const TIER_NAMES = ['external', 'local'];

function tierFor(spec) {
  return spec.startsWith('./') || spec.startsWith('../') ? 1 : 0;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'require imports in two contiguous tiers: builtins/third-party, then local relative',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      outOfOrder: "{{tierName}} import of '{{spec}}' after a {{prevTierName}} import; tiers run builtins/third-party → local",
    },
    schema: [],
  },
  create(context) {
    let maxTier = 0;
    let maxTierName = TIER_NAMES[0];
    return {
      ImportDeclaration(node) {
        if (node.specifiers.length === 0) return; // side-effect imports ride anywhere
        const spec = node.source.value;
        if (typeof spec !== 'string') return;
        const tier = tierFor(spec);
        if (tier < maxTier) {
          context.report({
            node,
            messageId: 'outOfOrder',
            data: { spec, tierName: TIER_NAMES[tier], prevTierName: maxTierName },
          });
          return; // a backslider does not lower the bar for what follows
        }
        maxTier = tier;
        maxTierName = TIER_NAMES[tier];
      },
    };
  },
};
