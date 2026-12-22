/** A product as the customer sees it: the name and the price in rupees. */
export interface Product {
    name: string;
    price: number;
}

/**
 * Reads a price from the text the shop shows. The shop is not consistent:
 * "Price: Rs. 222", "Price: 140", "Total: Rupees 343" and "195" all occur.
 */
export function parsePrice(text: string): number {
    const digits = text.replace(/,/g, '').match(/\d+(\.\d+)?/);
    if (!digits) throw new Error(`No price in "${text}"`);
    return Number(digits[0]);
}

/** The cheapest product whose name contains the keyword, ignoring case; undefined if none does. */
export function cheapestMatching(products: Product[], keyword: string): Product | undefined {
    const needle = keyword.toLowerCase();
    return products
        .filter((product) => product.name.toLowerCase().includes(needle))
        .reduce<Product | undefined>(
            (cheapest, product) =>
                !cheapest || product.price < cheapest.price ? product : cheapest,
            undefined,
        );
}

/** One line per product, for failure messages that show what the shop offered. */
export function listProducts(products: Product[]): string {
    return products.map((product) => `  - ${product.name}: ${product.price}`).join('\n');
}
