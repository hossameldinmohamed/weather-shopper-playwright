import type { FrameLocator, Locator, Page } from '@playwright/test';
import type { Card } from '../data/cards';
import { parsePrice } from '../utils/products';
import { ConfirmationPage } from './confirmation.page';

export interface PaymentDetails {
    email: string;
    card: Card;
    /** Month and year, as typed: "1230" is December 2030. */
    expiry: string;
    cvc: string;
    zip: string;
}

/**
 * Stripe's legacy Checkout form. On a desktop it opens in an iframe over the cart,
 * on a phone in a popup window. Both forms share the field ids, nothing else:
 * the placeholders and labels differ, so the ids are the only stable locators.
 */
export class StripeCheckout {
    private constructor(
        private readonly page: Page,
        private readonly form: Page | FrameLocator,
    ) {}

    static async open(page: Page, payButton: Locator): Promise<StripeCheckout> {
        const popup = page.waitForEvent('popup', { timeout: 15_000 });
        const frame = page.frameLocator('iframe[name="stripe_checkout_app"]');
        // eslint-disable-next-line playwright/no-raw-locators -- see the class comment
        const iframeReady = frame
            .locator('#email')
            .waitFor({ timeout: 15_000 })
            .then(() => frame);
        // Only one of the two ever settles well; the other one's timeout must not crash the run.
        popup.catch(() => undefined);
        iframeReady.catch(() => undefined);

        await payButton.click();

        // Whichever appears first tells which form this device got.
        const form: Page | FrameLocator = await Promise.race([popup, iframeReady]);

        const checkout = new StripeCheckout(page, form);
        await checkout.field('email').waitFor();
        return checkout;
    }

    private field(id: string): Locator {
        // By id on purpose: see the class comment.
        return this.form.locator(`#${id}`);
    }

    private get payButton(): Locator {
        return this.form.getByRole('button', { name: /^Pay/ });
    }

    /** The amount on the Pay button, e.g. 343 for "Pay INR ₹343.00". */
    async readAmount(): Promise<number> {
        return parsePrice(await this.payButton.innerText());
    }

    async fill(details: PaymentDetails): Promise<void> {
        // Stripe focuses the email field once its opening animation ends. Typing before that
        // sends the later keys to the email field, so wait for it (the phone form never does).
        await this.field('email').evaluate(
            (email) =>
                new Promise<void>((resolve) => {
                    if (document.activeElement === email) return resolve();
                    email.addEventListener('focus', () => resolve(), { once: true });
                    setTimeout(resolve, 3_000);
                }),
        );
        await this.field('email').fill(details.email);
        // Stripe formats the number while it is typed and drops keys that come too fast.
        await this.field('card_number').pressSequentially(details.card.number, { delay: 50 });
        await this.field('cc-exp').pressSequentially(details.expiry, { delay: 50 });
        await this.field('cc-csc').fill(details.cvc);
        // The ZIP field appears only once Stripe has accepted the card number.
        const zip = this.field('billing-zip');
        if (await zip.isVisible()) await zip.fill(details.zip);
    }

    /** Whether Stripe has marked the card number as invalid (it adds the class "invalid"). */
    async isCardNumberMarkedInvalid(): Promise<boolean> {
        const classes = (await this.field('card_number').getAttribute('class')) ?? '';
        return classes.split(/\s+/).includes('invalid');
    }

    /**
     * Clicks Pay. Returns whether Stripe sent the card to its token endpoint within the timeout,
     * which is the only sign that the form was accepted.
     */
    async submit(timeout = 10_000): Promise<boolean> {
        const tokenRequest = this.page
            .context()
            .waitForEvent('request', { predicate: (r) => r.url().includes('/v1/tokens'), timeout })
            .then(() => true)
            .catch(() => false);
        await this.payButton.click();
        return tokenRequest;
    }

    async waitForConfirmation(): Promise<ConfirmationPage> {
        await this.page.waitForURL('**/confirmation', { timeout: 30_000 });
        return new ConfirmationPage(this.page);
    }
}
