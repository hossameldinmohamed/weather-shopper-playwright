import { test, expect } from '../../src/fixtures/test';
import { SHOPPING_RULES, shopForTemperature } from '../../src/data/shopping-rules';
import { HomePage } from '../../src/pages/home.page';
import { ProductListPage } from '../../src/pages/product-list.page';

// Checks around the main flow: each one protects a rule the e2e test relies on, so when the e2e
// test fails, these say which part of the shop broke.

test(
    'the home page shows a temperature that calls for one of the shops',
    { tag: '@regression' },
    async ({ page }) => {
        const home = new HomePage(page);
        await home.open();
        const celsius = await home.readTemperature();
        expect(
            shopForTemperature(celsius),
            `${celsius} °C calls for no shop: the shop should show 1-18 °C or 35-49 °C`,
        ).toBeDefined();
    },
);

for (const rule of SHOPPING_RULES) {
    test(
        `the ${rule.shop} page lists six products with a name and a price`,
        { tag: '@regression' },
        async ({ page }) => {
            await test.step(`Home · open the ${rule.shop}`, async () => {
                const home = new HomePage(page);
                await home.open();
                await home.openShop(rule);
            });

            await test.step('Shop · read the products', async () => {
                const products = await new ProductListPage(page).readProducts();
                expect(products, 'The shop shows 6 of its 9 products').toHaveLength(6);
                for (const product of products) {
                    expect(product.name, 'Every product should have a name').not.toBe('');
                    expect(
                        product.price,
                        `${product.name} should have a positive price`,
                    ).toBeGreaterThan(0);
                }
                expect(
                    new Set(products.map((product) => product.name)).size,
                    'No product should be listed twice',
                ).toBe(products.length);
            });
        },
    );
}

test('the cart counter counts the products added', { tag: '@regression' }, async ({ page }) => {
    const shop = new ProductListPage(page);
    await page.goto('/moisturizer');
    const [first, second] = await shop.readProducts();

    await test.step('Shop · start with an empty cart', async () => {
        expect(await shop.readCartCounter()).toBe('Empty');
    });

    await test.step('Shop · add two different products', async () => {
        await shop.addToCart(first);
        expect(await shop.readCartCounter()).toBe('1 item(s)');
        await shop.addToCart(second);
        expect(await shop.readCartCounter()).toBe('2 item(s)');
    });

    await test.step('Cart · check that both products arrived', async () => {
        const cart = await shop.openCart();
        expect(await cart.readItems()).toEqual([first, second]);
    });
});

// A known bug of the shop: the cart is a map from name to price, so a second click on the same
// product counts it twice in the navigation bar but keeps it once in the cart.
// test.fail() keeps the bug visible: the test passes while the bug is there, and turns red the
// day it is fixed, so nobody forgets to update it.
test(
    'adding the same product twice puts it in the cart twice',
    {
        tag: ['@regression', '@known-bug'],
        annotation: {
            type: 'known bug',
            description: 'The counter says 2 items, the cart holds 1',
        },
    },
    async ({ page }) => {
        test.fail();
        const shop = new ProductListPage(page);
        await page.goto('/sunscreen');
        const [product] = await shop.readProducts();

        await shop.addToCart(product);
        await shop.addToCart(product);
        expect(await shop.readCartCounter()).toBe('2 item(s)');

        const cart = await shop.openCart();
        expect(
            await cart.readItems(),
            'The cart should hold both units of the product',
        ).toHaveLength(2);
    },
);
