// Formatting rules only: `yarn format` reports, `yarn format:fix` applies.
// To keep a hand-aligned block, wrap it in
// `/* eslint-disable @stylistic/indent */ … /* eslint-enable @stylistic/indent */`.
import stylistic from '@stylistic/eslint-plugin';
import tseslint from 'typescript-eslint';
import house, { ruleBlocks } from './lint/index.mjs';

const CODE = ['**/*.{ts,mts,js,mjs}'];

export default [
  { ignores: ['dist/', 'coverage/', 'node_modules/', '.nyc_output/'] },
  {
    files: CODE,
    languageOptions: { parser: tseslint.parser },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    // registered so directives naming these rules resolve; only @stylistic runs here
    plugins: { '@stylistic': stylistic, 'hard': stylistic, '@typescript-eslint': tseslint.plugin, house },
    rules: {
      '@stylistic/indent': ['error', 2, { SwitchCase: 1, ignoredNodes: ['MemberExpression', 'ConditionalExpression'] }],
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      '@stylistic/semi': ['error', 'always'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/eol-last': ['error', 'always'],
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/no-multiple-empty-lines': ['error', { max: 2, maxEOF: 1 }],
    },
  },
  ...ruleBlocks('format', { files: CODE }),
];
