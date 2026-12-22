// Allure 3 configuration, read by `npx allure generate`.
// The history file carries the trends from run to run; CI restores it before generating.
import { defineConfig } from 'allure';

export default defineConfig({
    name: 'Weather Shopper · Allure report',
    output: './allure-report',
    historyPath: './allure-history/history.jsonl',
    historyLimit: 30,
    plugins: {
        awesome: {
            options: { reportLanguage: 'en', groupBy: ['parentSuite', 'suite', 'subSuite'] },
        },
    },
});
