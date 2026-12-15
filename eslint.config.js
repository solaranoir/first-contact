import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-*'], message: 'Domain must not import React.' },
            { group: ['phaser', 'phaser/*'], message: 'Domain must not import Phaser.' },
            { group: ['**/ui/*', '**/game/*', '**/app/*', '**/audio/*'], message: 'Domain must stay pure and independent of presentation/runtime layers.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/world/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-*'], message: 'World model must not import React (GUG-010).' },
            { group: ['phaser', 'phaser/*'], message: 'World model must stay Phaser-free so navigation can consume it (GUG-010).' },
            { group: ['**/ui/*', '**/game/*', '**/app/*', '**/audio/*', '**/content/*'], message: 'World model is a pure contract layer; content and rendering depend on it, not the reverse.' },
          ],
        },
      ],
    },
  },
);
