import type { Locator, Page } from '@playwright/test';
import { type Product, parsePrice } from '../utils/products';
import { CartPage } from './cart.page';

/** The moisturizers or the sunscreens: six random products out of nine. */
export class ProductListPage {
    private readonly productCards: Locator;
    private readonly cartButton: Locator;

    constructor(private readonly page: Page) {
        // eslint-disable-next-line playwright/no-raw-locators -- a product card has no role; it is the div holding an Add button
        this.productCards = page
            .locator('div.text-center')
            .filter({ has: page.getByRole('button', { name: 'Add' }) });
        this.cartButton = page.getByRole('button', { name: /^Cart/ });
    }

    async readProducts(): Promise<Product[]> {
        // The Add and Cart buttons call the shop's scripts, which load last.
        await this.page.waitForLoadState();
        const cards = await this.productCards.all();
        return Promise.all(
            cards.map(async (card) => ({
                name: (await card.getByRole('paragraph').first().innerText()).trim(),
                price: parsePrice(await card.getByText(/^Price:/).innerText()),
            })),
        );
    }

    async addToCart(product: Product): Promise<void> {
        await this.productCards
            .filter({ has: this.page.getByText(product.name, { exact: true }) })
            .getByRole('button', { name: 'Add' })
            .click();
    }

    /** The counter in the navigation bar, e.g. "Empty" or "2 item(s)". */
    async readCartCounter(): Promise<string> {
        return (await this.cartButton.innerText()).replace(/^Cart\s*-\s*/, '').trim();
    }

    async openCart(): Promise<CartPage> {
        await this.cartButton.click();
        await this.page.waitForURL('**/cart');
        return new CartPage(this.page);
    }
}
