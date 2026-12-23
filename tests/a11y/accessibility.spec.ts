import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/test';
import {
    ACCESSIBILITY_BASELINE,
    type AuditedPage,
    WCAG_TAGS,
} from '../../src/data/accessibility-baseline';
import { SHOPPING_RULES } from '../../src/data/shopping-rules';
import { HomePage } from '../../src/pages/home.page';
import { ProductListPage } from '../../src/pages/product-list.page';

// An axe-core scan of every page a customer passes on the way to paying, against WCAG 2.2 AA.
// The shop has accessibility bugs of its own, listed in src/data/accessibility-baseline.ts.
// Like the known bug in shop.spec.ts, they stay visible without making every run red: a test
// fails only when the list stops being true, in either direction.

const [moisturizers, sunscreens] = SHOPPING_RULES;

const pages: { name: AuditedPage; open(page: Page): Promise<void> }[] = [
    { name: 'home', open: (page) => new HomePage(page).open() },
    {
        name: 'moisturizers',
        open: async (page) => {
            await page.goto(moisturizers.path);
            await new ProductListPage(page).readProducts();
        },
    },
    {
        name: 'sunscreens',
        open: async (page) => {
            await page.goto(sunscreens.path);
            await new ProductListPage(page).readProducts();
        },
    },
    {
        // A cart with a product in it: an empty cart hides the table a customer reads.
        name: 'cart',
        open: async (page) => {
            await page.goto(moisturizers.path);
            const shop = new ProductListPage(page);
            const [product] = await shop.readProducts();
            await shop.addToCart(product);
            const cart = await shop.openCart();
            await cart.readItems();
        },
    },
];

for (const audited of pages) {
    const known: readonly string[] = ACCESSIBILITY_BASELINE[audited.name];

    test(
        `the ${audited.name} page has no accessibility violations beyond the known ones`,
        {
            tag: '@a11y',
            annotation: {
                type: 'known accessibility violations',
                description: known.join(', '),
            },
        },
        async ({ page }, testInfo) => {
            await test.step(`Open the ${audited.name} page`, () => audited.open(page));

            const results = await test.step('Scan it with axe-core (WCAG 2.2 AA)', () =>
                new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze());

            await testInfo.attach('axe-results.json', {
                body: JSON.stringify(results.violations, null, 2),
                contentType: 'application/json',
            });

            const found = results.violations.map((violation) => violation.id);
            for (const violation of results.violations)
                testInfo.annotations.push({
                    type: `a11y · ${violation.impact ?? 'unknown'}`,
                    description: `${violation.id}: ${violation.help} (${violation.nodes.length} elements)`,
                });

            await test.step('Compare with the known violations', () => {
                const added = results.violations
                    .filter((violation) => !known.includes(violation.id))
                    .map(
                        (violation) =>
                            `${violation.id} (${violation.impact}): ${violation.help}, on ${violation.nodes
                                .slice(0, 3)
                                .map((node) => node.target.join(' '))
                                .join(' | ')}`,
                    );
                expect(added, 'New accessibility violations: the shop got worse').toEqual([]);

                const fixed = known.filter((id) => !found.includes(id));
                expect(
                    fixed,
                    'Fixed violations: remove them from src/data/accessibility-baseline.ts',
                ).toEqual([]);
            });
        },
    );
}
