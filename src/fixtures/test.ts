import { test as base } from '@playwright/test';
import { faker } from '@faker-js/faker';
import { VALID_CARDS } from '../data/cards';
import type { PaymentDetails } from '../pages/stripe-checkout';

/** Options a project or the environment can set; see playwright.config.ts. */
export interface Options {
    /** Pin the temperature instead of the shop's random one. Set by MOCK_WEATHER. */
    mockWeather: boolean;
}

interface Fixtures {
    /** Random but reproducible payment details: the same seed gives the same data. */
    paymentDetails: PaymentDetails;
    /** Pins the temperature of the home page when mockWeather is on; does nothing otherwise. */
    weather: { pin(celsius: number): Promise<void> };
}

export const test = base.extend<Options & Fixtures>({
    mockWeather: [false, { option: true }],

    // Seeds faker per test, before any data is drawn. The seed is derived from the run's seed and
    // the test's title, so every test gets its own data, whatever order the tests run in.
    paymentDetails: async ({}, use, testInfo) => {
        const runSeed = Number(process.env.FAKER_SEED);
        const seed = runSeed + hash(testInfo.titlePath.join(' > '));
        faker.seed(seed);
        testInfo.annotations.push({ type: 'faker seed', description: `FAKER_SEED=${runSeed}` });

        const card = faker.helpers.arrayElement(VALID_CARDS);
        await use({
            email: faker.internet.email({ provider: 'example.com' }).toLowerCase(),
            card,
            expiry: faker.date
                .future({ years: 5 })
                .toISOString()
                .replace(/^\d\d(\d\d)-(\d\d).*/, '$2$1'),
            cvc: faker.string.numeric(card.cvcLength),
            zip: faker.string.numeric(5),
        });
    },

    weather: async ({ page, mockWeather, baseURL }, use, testInfo) => {
        await use({
            async pin(celsius) {
                if (!mockWeather) return;
                testInfo.annotations.push({
                    type: 'weather',
                    description: `mocked at ${celsius} °C`,
                });
                // The home page draws its temperature with an inline script. Swap that block for
                // a fixed reading on the way in; the rest of the page stays as the shop sent it.
                const home = new URL('/', baseURL);
                await page.route(
                    (url) => url.href === home.href,
                    async (route) => {
                        const response = await route.fetch();
                        const html = await response.text();
                        const pinned = html.replace(
                            /(<div[^>]*id="weather"[^>]*>)[\s\S]*?<\/script>/,
                            `$1<span id="temperature">${celsius}<sup>&nbsp;&deg;C</sup></span>`,
                        );
                        if (pinned === html)
                            throw new Error('The weather block of the home page has changed');
                        await route.fulfill({ response, body: pinned });
                    },
                );
            },
        });
    },
});

export { expect } from '@playwright/test';

function hash(text: string): number {
    let value = 0;
    for (const char of text) value = (value * 31 + char.charCodeAt(0)) | 0;
    return Math.abs(value);
}
