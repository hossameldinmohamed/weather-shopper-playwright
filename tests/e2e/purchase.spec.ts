import { test, expect } from '../../src/fixtures/test';
import { SHOPPING_RULES } from '../../src/data/shopping-rules';
import { cheapestMatching, listProducts } from '../../src/utils/products';
import { HomePage } from '../../src/pages/home.page';
import { PAYMENT_FAILED, PAYMENT_SUCCESS } from '../../src/pages/confirmation.page';

// The task from the shop's tooltips: let the weather pick the shop, buy the two cheapest products
// the shop asks for, pay with a Stripe test card. One test, run once per shop (data-driven).
//
// Step titles start with the page they happen on ("Home ·", "Shop ·", "Cart ·", "Stripe ·",
// "Confirmation ·"): the dashboard draws each test's journey through the shop from them.

for (const rule of SHOPPING_RULES) {
    test(
        `buy the cheapest ${rule.shop} and pay with a card`,
        { tag: '@e2e' },
        async ({ page, weather, paymentDetails }) => {
            const home = new HomePage(page);

            await test.step(`Home · wait for weather that calls for ${rule.shop}`, async () => {
                await weather.pin(rule.mockTemperature);
                await home.open();
                const celsius = await home.waitForWeatherCallingFor(rule.shop);
                expect(
                    celsius,
                    `The weather never called for ${rule.shop} in 20 page loads`,
                ).toBeDefined();
            });

            const shop = await test.step(`Home · open the ${rule.shop}`, () => home.openShop(rule));

            const basket =
                await test.step(`Shop · add the cheapest ${rule.picks.join(' and ')}`, async () => {
                    const products = await shop.readProducts();
                    const picked = rule.picks.map((keyword) => {
                        const cheapest = cheapestMatching(products, keyword);
                        // The shop shows 6 of its 9 products at random, so now and then none matches.
                        expect(
                            cheapest,
                            `The shop offered no ${keyword} product this time:\n${listProducts(products)}`,
                        ).toBeDefined();
                        return cheapest!;
                    });
                    for (const product of picked) await shop.addToCart(product);
                    return picked;
                });

            const cart = await test.step('Shop · open the cart', () => shop.openCart());

            const total = await test.step('Cart · check the items and the total', async () => {
                expect(
                    await cart.readItems(),
                    'The cart should hold exactly the products added',
                ).toEqual(basket);
                const total = await cart.readTotal();
                expect(total, 'The total should be the sum of the prices').toBe(
                    basket.reduce((sum, product) => sum + product.price, 0),
                );
                return total;
            });

            const stripe = await test.step('Cart · open the Stripe form', () => cart.payWithCard());

            await test.step(`Stripe · pay ${total} with a ${paymentDetails.card.brand} test card`, async () => {
                expect(await stripe.readAmount(), 'Stripe should charge the cart total').toBe(
                    total,
                );
                await stripe.fill(paymentDetails);
                expect(
                    await stripe.submit(),
                    'Stripe did not send the card after Pay was clicked',
                ).toBe(true);
            });

            const confirmation = await test.step('Stripe · wait for the shop to confirm', () =>
                stripe.waitForConfirmation());

            await test.step('Confirmation · check that the payment succeeded', async () => {
                const outcome = await confirmation.readOutcome();
                expect(
                    outcome,
                    'The shop declined the payment. It declines 5% of payments at random, by design.',
                ).not.toBe(PAYMENT_FAILED);
                expect(outcome).toBe(PAYMENT_SUCCESS);
            });
        },
    );
}
