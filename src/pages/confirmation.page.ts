import type { Page } from '@playwright/test';

export const PAYMENT_SUCCESS = 'PAYMENT SUCCESS';
export const PAYMENT_FAILED = 'PAYMENT FAILED';

/** The page the shop shows after the payment: one heading with the outcome. */
export class ConfirmationPage {
    constructor(private readonly page: Page) {}

    async readOutcome(): Promise<string> {
        return (await this.page.getByRole('heading', { level: 2 }).innerText()).trim();
    }
}
