import type { Locator, Page } from '@playwright/test';
import { type Shop, type ShoppingRule, shopForTemperature } from '../data/shopping-rules';
import { ProductListPage } from './product-list.page';

/** The landing page: shows a random temperature and links to both shops. */
export class HomePage {
    private readonly temperature: Locator;

    constructor(private readonly page: Page) {
        // eslint-disable-next-line playwright/no-raw-locators -- the reading has no role or label, only this id
        this.temperature = page.locator('#temperature');
    }

    async open(): Promise<void> {
        await this.page.goto('/');
        await this.temperature.waitFor();
    }

    /** The temperature shown, in °C. */
    async readTemperature(): Promise<number> {
        return parseInt(await this.temperature.innerText(), 10);
    }

    /**
     * The shop shows a random temperature on every load. Reloads until it calls for the given shop,
     * like a customer waiting for the weather. Returns the temperature, or undefined if it never did.
     */
    async waitForWeatherCallingFor(shop: Shop, maxLoads = 20): Promise<number | undefined> {
        for (let load = 1; load <= maxLoads; load++) {
            const celsius = await this.readTemperature();
            if (shopForTemperature(celsius) === shop) return celsius;
            await this.page.reload();
            await this.temperature.waitFor();
        }
        return undefined;
    }

    async openShop(rule: ShoppingRule): Promise<ProductListPage> {
        await this.page.getByRole('button', { name: rule.homeButton }).click();
        // Waits for the load event too: the cart button needs the shop's scripts.
        await this.page.waitForURL(`**${rule.path}`);
        return new ProductListPage(this.page);
    }
}
