import type { Page } from '@playwright/test';
import { type Product, parsePrice } from '../utils/products';
import { StripeCheckout } from './stripe-checkout';

/** The checkout page: the items in the cart, their total, and the button that opens Stripe. */
export class CartPage {
    constructor(private readonly page: Page) {}

    async readItems(): Promise<Product[]> {
        // The first row is the header; its cells are column headers, not cells.
        const rows = await this.page
            .getByRole('row')
            .filter({ has: this.page.getByRole('cell') })
            .all();
        return Promise.all(
            rows.map(async (row) => {
                const [name, price] = await row.getByRole('cell').allInnerTexts();
                return { name: name.trim(), price: parsePrice(price) };
            }),
        );
    }

    async readTotal(): Promise<number> {
        return parsePrice(await this.page.getByText(/^Total:/).innerText());
    }

    async payWithCard(): Promise<StripeCheckout> {
        return StripeCheckout.open(
            this.page,
            this.page.getByRole('button', { name: 'Pay with Card' }),
        );
    }
}
