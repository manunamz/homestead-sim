/**
 * prefer-terms — flags a comment that uses a discouraged word from
 * terms.txt and names the preferred term. Only comments are read: an
 * identifier or string may name an outside api (`fs.readdir`, `{ dir }`).
 * Warn-tier: the final call stays human.
 *
 * terms.txt is one row per discouraged word (over, prefer, where), in
 * columns aligned with spaces, so the same file feeds a plain grep.
 */

import { readFileSync } from 'node:fs';
import { URL, fileURLToPath } from 'node:url';

export const TERMS_PATH = fileURLToPath(new URL('./terms.txt', import.meta.url));

/** Rows of a terms.txt text. A malformed row throws with its line number. */
export function parseTerms(text) {
  const terms = [];
  text.split('\n').forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return;
    const fields = line.split(/ {2,}/);
    if (fields.length !== 3) {
      throw new Error(`terms.txt:${i + 1}: expected 3 fields (over, prefer, where) `
        + `separated by two or more spaces, got ${fields.length}`);
    }
    const [over, prefer, where] = fields.map((f) => f.trim());
    terms.push({ over, prefer, where });
  });
  return terms;
}

/** The first term whose `over` word appears in `text` outside code spans, or null. */
export function termHit(text, terms) {
  const prose = text.replace(/`[^`]*`/g, '');
  for (const term of terms) {
    if (new RegExp(`\\b${term.over}\\b`, 'i').test(prose)) return term;
  }
  return null;
}

const TERMS = parseTerms(readFileSync(TERMS_PATH, 'utf8'));

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'flag comments that use a discouraged word from terms.txt',
      command: 'lint',
      severity: 'warn',
    },
    messages: {
      preferTerm: "prefer '{{prefer}}' over '{{over}}' ({{where}})",
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const term = termHit(comment.value, TERMS);
          if (term) {
            context.report({ loc: comment.loc, messageId: 'preferTerm', data: term });
          }
        }
      },
    };
  },
};
