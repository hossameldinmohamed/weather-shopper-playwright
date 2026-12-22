// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';

export default tseslint.config(
    {
        ignores: [
            'node_modules/',
            'test-results/',
            'playwright-report/',
            'blob-report/',
            'allure-results/',
            'allure-report/',
            'site/',
        ],
    },
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ['scripts/**/*.mjs', '*.mjs'],
        languageOptions: { globals: { process: 'readonly', console: 'readonly', URL: 'readonly' } },
    },
    {
        files: ['tests/**/*.ts', 'src/**/*.ts'],
        ...playwright.configs['flat/recommended'],
        rules: {
            ...playwright.configs['flat/recommended'].rules,
            // Locators by role, label or text survive design changes; CSS needs a reason.
            'playwright/no-raw-locators': 'error',
            'playwright/no-wait-for-timeout': 'error',
            'playwright/no-force-option': 'error',
            'playwright/prefer-web-first-assertions': 'error',
            // Steps written as `await test.step(...)` hold the expects.
            'playwright/no-standalone-expect': 'off',
        },
    },
    {
        // Page objects act and read; the tests decide what is right.
        files: ['src/pages/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: '@playwright/test',
                            importNames: ['expect'],
                            message: 'Assertions belong in tests/. Return a value instead.',
                        },
                    ],
                },
            ],
        },
    },
);
