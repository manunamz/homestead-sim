# Code rules

What the code must satisfy. `(enforced: <rule>)` means `yarn lint` or `yarn format` checks it; `(convention)` means review upholds it. The `house/*` rules live in `lint/`.

## Imports

Two contiguous tiers, in order: node builtins and third-party packages, then local relative imports. (enforced: `house/import-order`.)

## Types

Every binding, parameter and return in `src/` carries a declared type; tests are exempt. (enforced: `@typescript-eslint/typedef`, `explicit-function-return-type`.)

A type lives with the module that owns it. `src/sim/types.ts` and `src/money/types.ts` hold only shapes that several modules share, and no runtime values. (enforced: `lint/type-placement.mjs` flags a shared type that one module or none imports.)

A shape the code passes around is a full named type, never a fragment of another: no `Partial`, `Required`, `Pick` or `Omit`, and no `&` mixing object types. (enforced in `src/`: `house/no-fragment-types`.)

## Formatting

Applied by `yarn format` (`yarn format:fix` writes):

- two-space indentation, switch cases one level further
- single quotes, semicolons, trailing commas on multi-line literals
- a final newline, no trailing whitespace, at most two blank lines in a row

Lines warn past 100 characters and fail past 150. An interior newline belongs at the end of a `+` concatenated piece, never inside one literal. (enforced: `@stylistic/*`, `house/no-interior-newline`.)

Wrapped pieces of a value line up with it, each leading operator (`+`, `&&`, `?`, `:`) one space to the left, and chained calls sit under the first call's dot. (enforced: `house/operator-column`, which autofixes.)

A directive that fences a formatting rule names it in full: `eslint-disable @stylistic/indent`, not `indent`. (enforced: `house/qualified-directives`.)

## Readability

Layout a lint count cannot judge; a fix that breaks one of these is a regression even when the warnings drop. (convention.)

- A table or catalog keeps one record per line, columns aligned. Never wrap a row; fence the block from max-len.
- Deliberate layout gets a reason comment plus a qualified disable and enable pair around it.
- Wrap where a line holds several ideas, at a clause or operator boundary, and let each line carry a whole entry, condition or message.
- The max-len warning is not a target. Wrap evenly or not at all.
- Split code to reuse it or to name an idea, never only for layout.
- Use the preferred term, such as folder over dir. (enforced in comments: `house/prefer-terms`, from `lint/rules/terms.txt`.)

## Comments

A comment block stays under about a dozen lines; longer prose goes in a doc. A comment describes the code as it is, not how it got here: no "moved to", "was previously" or "retired". (enforced: `house/comment-block-length`, `house/provenance-prose`.)

A section label is a plain `// label`, never a dash divider. (enforced: `house/comment-divider`, which autofixes.)

Public exports carry a doc comment stating their intent. (convention.)

## Functions

A function that edits content takes the content last, after what describes the edit. (enforced: `house/edit-param-order`.)

Never fail silently. A `catch` rethrows with context, returns the error as data, or reports it with `console.warn` or `console.error`. An empty, comment-only or fallback-only catch is flagged, and so is `.catch(() => {})`. (enforced: `house/no-silent-catch`.)

A branch or loop body that holds only a comment names a case and ignores it: handle it or drop the check. (enforced: `house/no-comment-only-block`.)

Prefer a `const` arrow for a function that is a value: a callback, a table entry, a closure. Use a `function` declaration when it is recursive, used above its definition, or reads better as a named routine. (enforced for recursion: `house/func-form`; the rest is convention.)

Four arguments at most; past that, pass an options object. (enforced: `max-params`, warn.)

## Tests

`test/unit/` tests single functions; `test/feat/` tests realistic uses. Specs run with mocha through `yarn test`.

Prefer one curried runner fed with data, so each case is one line:

```ts
const testSlug = (p: { content: string, expd: string }) => () => {
  assert.strictEqual(slugify(p.content), p.expd);
};

describe('slugify', () => {

  it('lowercase',     testSlug({ content: 'MyNote',  expd: 'mynote' }));
  it('space to dash', testSlug({ content: 'my note', expd: 'my-note' }));

});
```

Each case stays in its own `it`. Three neighbouring tests with one shape get a suggestion to share a runner, five a stronger one. (enforced: `house/declarative-specs`.)

Exactly one blank line inside a describe and between sibling blocks; mark a section with a one-line `// label`. (enforced: `house/padded-spec-blocks`.)

Expected html in a spec is one piece per output line, nested two spaces per tag depth. (enforced: `house/fixture-pieces`.)

The outer describe matches the file name. (convention.)
