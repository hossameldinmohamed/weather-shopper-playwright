import { test, expect } from '../../src/fixtures/test';
import { CARD_WITH_WRONG_CHECK_DIGIT } from '../../src/data/cards';
import { ProductListPage } from '../../src/pages/product-list.page';

// The negative path of the payment: a card number that cannot exist must never reach Stripe's
// servers, and the customer must stay on the cart with the order intact.

test(
    'a card number with a wrong check digit is refused',
    { tag: '@regression' },
    async ({ page, paymentDetails }) => {
        const shop = new ProductListPage(page);

        const cart = await test.step('Shop · put a sunscreen in the cart', async () => {
            await page.goto('/sunscreen');
            const [first] = await shop.readProducts();
            await shop.addToCart(first);
            return shop.openCart();
        });

        const stripe = await test.step('Cart · open the Stripe form', () => cart.payWithCard());

        await test.step('Stripe · type the invalid card number and click Pay', async () => {
            await stripe.fill({ ...paymentDetails, card: CARD_WITH_WRONG_CHECK_DIGIT });
            expect(
                await stripe.submit(5_000),
                'Stripe should not send an invalid card number to its servers',
            ).toBe(false);
            expect(
                await stripe.isCardNumberMarkedInvalid(),
                'Stripe should mark the card number as invalid',
            ).toBe(true);
        });

        await test.step('Cart · check that the order is still in the cart', async () => {
            await expect(page, 'The customer should stay on the cart').toHaveURL(/\/cart$/);
            expect(await cart.readItems(), 'The cart should still hold the product').toHaveLength(
                1,
            );
        });
    },
);
