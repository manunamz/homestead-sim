// Correctness rules. Formatting rules live in eslint.format.mjs.
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import tseslint from 'typescript-eslint';
import { ruleBlocks } from './lint/index.mjs';

const CODE = ['**/*.{ts,mts,js,mjs}'];
// a line that is only one quoted or template piece, optionally led by `+`
const STRING_PIECE_LINE = /^\s*(\+\s*)?('(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)[,;)]*$/.source;

export default [
  { ignores: ['dist/', 'coverage/', 'node_modules/', '.nyc_output/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-inferrable-types': 'off',
    },
  },
  // every binding, parameter and return in src/ carries a declared type
  {
    files: ['src/**/*.ts'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'error',
      '@typescript-eslint/typedef': ['error', {
        variableDeclaration: true,
        variableDeclarationIgnoreFunction: true,
        parameter: true,
        propertyDeclaration: true,
        memberVariableDeclaration: true,
      }],
    },
  },
  ...ruleBlocks('lint', { files: CODE }),
  // line length: warn past 100, error past 150. One rule id carries one level,
  // so the plugin registers again as `hard` for the error tier.
  {
    files: CODE,
    plugins: { '@stylistic': stylistic, 'hard': stylistic },
    rules: {
      '@stylistic/max-len': ['warn', {
        code: 100, ignoreUrls: true, ignoreRegExpLiterals: true, ignorePattern: STRING_PIECE_LINE,
      }],
      'hard/max-len': ['error', { code: 150, ignoreUrls: true, ignoreRegExpLiterals: true }],
    },
  },
  // four arguments at most; past that the inputs want an options object
  {
    files: CODE,
    rules: { 'max-params': ['warn', { max: 4 }] },
  },
];
