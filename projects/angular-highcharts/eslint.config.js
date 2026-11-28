// @ts-check
const { defineConfig } = require('eslint/config');
const rootConfig = require('../../eslint.config.js');

module.exports = defineConfig([
  ...rootConfig,
  {
    // The published library keeps a few intentional design choices that the
    // default app-oriented rules would flag:
    // - it exposes an unprefixed `[chart]` selector as its public API;
    // - `ChartDirective` stays NgModule-based (`standalone: false`) for
    //   backward compatibility with existing consumers;
    // - it keeps constructor injection and interoperates with Highcharts'
    //   loosely-typed module registration (`any`).
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': 'off',
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/prefer-standalone': 'off',
      '@angular-eslint/prefer-inject': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: ['**/*.html'],
    rules: {},
  },
]);
