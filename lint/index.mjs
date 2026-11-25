/**
 * The house eslint plugin (`house/*` rules). Each rule's `meta.docs` declares
 * its `command` (lint | format), `severity`, and optional `files` scope;
 * eslint.config.mjs and eslint.format.mjs enable them through `ruleBlocks`.
 */

import commentBlockLength from './rules/comment-block-length.mjs';
import commentDivider from './rules/comment-divider.mjs';
import declarativeSpecs from './rules/declarative-specs.mjs';
import editParamOrder from './rules/edit-param-order.mjs';
import exportPerLine from './rules/export-per-line.mjs';
import fixturePieces from './rules/fixture-pieces.mjs';
import funcForm from './rules/func-form.mjs';
import importOrder from './rules/import-order.mjs';
import noCommentOnlyBlock from './rules/no-comment-only-block.mjs';
import noFragmentTypes from './rules/no-fragment-types.mjs';
import noInteriorNewline from './rules/no-interior-newline.mjs';
import noSilentCatch from './rules/no-silent-catch.mjs';
import operatorColumn from './rules/operator-column.mjs';
import paddedSpecBlocks from './rules/padded-spec-blocks.mjs';
import preferTerms from './rules/prefer-terms.mjs';
import provenanceProse from './rules/provenance-prose.mjs';
import qualifiedDirectives from './rules/qualified-directives.mjs';

const plugin = {
  meta: { name: 'house' },
  rules: {
    'no-interior-newline': noInteriorNewline,
    'import-order': importOrder,
    'edit-param-order': editParamOrder,
    'comment-block-length': commentBlockLength,
    'comment-divider': commentDivider,
    'provenance-prose': provenanceProse,
    'prefer-terms': preferTerms,
    'padded-spec-blocks': paddedSpecBlocks,
    'declarative-specs': declarativeSpecs,
    'func-form': funcForm,
    'no-silent-catch': noSilentCatch,
    'no-comment-only-block': noCommentOnlyBlock,
    'export-per-line': exportPerLine,
    'fixture-pieces': fixturePieces,
    'qualified-directives': qualifiedDirectives,
    'no-fragment-types': noFragmentTypes,
    'operator-column': operatorColumn,
  },
};

export default plugin;

/**
 * The flat config blocks that enable `command`'s rules at their declared
 * severity: one block under `scope` ({ files, ignores }) for the unscoped
 * rules, and one block per rule that declares its own `files`.
 */
export function ruleBlocks(command, scope) {
  const shared = {};
  const scoped = [];
  for (const [id, rule] of Object.entries(plugin.rules)) {
    const { command: declared, severity, files } = rule.meta.docs;
    if (declared !== command) continue;
    if (files) scoped.push({ files, plugins: { house: plugin }, rules: { [`house/${id}`]: severity } });
    else shared[`house/${id}`] = severity;
  }
  return [{ ...scope, plugins: { house: plugin }, rules: shared }, ...scoped];
}
