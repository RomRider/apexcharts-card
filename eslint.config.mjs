import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'off',
    },
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      'no-else-return': 0,
      'no-underscore-dangle': 0,
      'nonblock-statement-body-position': 0,
      curly: 0,
      'no-return-assign': 0,
      'consistent-return': 0,
      'no-mixed-operators': 0,
      'class-methods-use-this': 0,
      'no-nested-ternary': 0,
      camelcase: 0,
      // Added to the recommended sets in eslint 9/10 & typescript-eslint 6-8, disabled to keep previous behaviour
      'no-useless-assignment': 0,
      'preserve-caught-error': 0,
      '@typescript-eslint/no-unsafe-declaration-merging': 0,
      '@typescript-eslint/no-unused-expressions': 0,
    },
  },
);
