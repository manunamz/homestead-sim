/**
 * provenance-prose — flags a comment that tells how the code got here
 * instead of what it does: a dated ruling, a move, a replacement, a rollout
 * status. That story belongs in roadmaps, plans, and commit history.
 * Warn-tier: the final call on a comment stays human.
 *
 * `provenancePhrase` is shared with readme-core, which applies the same
 * phrases to README prose.
 */

const PROVENANCE_PHRASES = [
  /\bruled\s+\d{4}-\d{2}-\d{2}/i,
  /\bmoved (?:to|from|into|out of)\b/i,
  /\bwas previously\b/i,
  /\bretired\b/i,
  /\bformerly\b/i,
  /\breplac(?:es|ing|ed) the old\b/i,
  /\bsupersedes?\b/i,
  /\bin favou?r of\b/i,
  /\buntil the fleet\b/i,
];

/** The first provenance phrase in `text`, or null. */
export function provenancePhrase(text) {
  for (const re of PROVENANCE_PHRASES) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'flag comments that tell how the code got here instead of what it does',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      provenance: "provenance prose ('{{phrase}}'); state what the code does, "
        + 'history lives in roadmaps, plans, and commits',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const phrase = provenancePhrase(comment.value);
          if (phrase) {
            context.report({ loc: comment.loc, messageId: 'provenance', data: { phrase } });
          }
        }
      },
    };
  },
};
