// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

/**
 * ESLint flat config for `client-ng`.
 *
 * Baseline mechanism (plan D3, clarification C8): rule levels are native. Rules that
 * are clean on the current code keep their recommended `error` level; rules that
 * already report pre-existing violations in legacy code are explicitly lowered to
 * `warn` and the reason is documented next to each entry. There is no
 * `eslint-baseline.json` and no source-wide `eslint-disable` comment.
 *
 * TypeScript and HTML templates are both covered, including `*.spec.ts` files.
 * Generated output directories are ignored.
 */
module.exports = tseslint.config(
  {
    ignores: ['dist/**', '.angular/**', 'coverage/**', 'node_modules/**'],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Error level is required for the deterministic lint fault check (plan D3).
      'no-debugger': 'error',

      // Pre-existing violations on the current code base. Kept as warnings so the
      // baseline is green without touching source files; cleanup is a separate task.
      '@angular-eslint/prefer-inject': 'warn', // 33 findings: legacy constructor injection
      '@typescript-eslint/no-unused-vars': 'warn', // 24 findings: legacy imports/params
      '@typescript-eslint/no-explicit-any': 'warn', // 15 findings: legacy `any` usage
      '@typescript-eslint/no-extra-non-null-assertion': 'warn', // 1 finding: auth.service.ts
      'no-extra-boolean-cast': 'warn', // 3 findings: legacy `!!` casts
      'prefer-const': 'warn', // 1 finding: model/base.ts
      '@angular-eslint/directive-class-suffix': 'warn', // 3 findings: security/directives.ts
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    rules: {
      // Pre-existing template violations on the current code base; kept visible as
      // warnings so the baseline is green without editing templates.
      '@angular-eslint/template/prefer-control-flow': 'warn', // 2 findings: app.component.html `*ngIf`
      '@angular-eslint/template/eqeqeq': 'warn', // 6 findings: `==` in templates
      '@angular-eslint/template/click-events-have-key-events': 'warn', // 3 findings
      '@angular-eslint/template/interactive-supports-focus': 'warn', // 3 findings
    },
  },
);
