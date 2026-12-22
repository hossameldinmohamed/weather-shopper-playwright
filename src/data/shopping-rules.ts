/**
 * The business rules of the task, taken from the "i" tooltips of the shop.
 * Keeping them as data means one test can run every shop: a new shop is a new entry here.
 */

export type Shop = 'moisturizers' | 'sunscreens';

export interface ShoppingRule {
    shop: Shop;
    /** The text of the button on the home page that opens this shop. */
    homeButton: string;
    /** Where the shop lives. */
    path: string;
    /** What the customer buys, in order: the cheapest product whose name contains each keyword. */
    picks: [string, string];
    /** A temperature that calls for this shop, used only when the weather is mocked. */
    mockTemperature: number;
}

export const SHOPPING_RULES: ShoppingRule[] = [
    {
        shop: 'moisturizers',
        homeButton: 'Buy moisturizers',
        path: '/moisturizer',
        picks: ['Aloe', 'Almond'],
        mockTemperature: 10,
    },
    {
        shop: 'sunscreens',
        homeButton: 'Buy sunscreens',
        path: '/sunscreen',
        picks: ['SPF-50', 'SPF-30'],
        mockTemperature: 40,
    },
];

/** Below 19 °C buy moisturizers, above 34 °C buy sunscreens, in between buy nothing. */
export function shopForTemperature(celsius: number): Shop | undefined {
    if (celsius < 19) return 'moisturizers';
    if (celsius > 34) return 'sunscreens';
    return undefined;
}
