import { test, expect } from '@playwright/test';
import { shopForTemperature } from '../../src/data/shopping-rules';
import { cheapestMatching, parsePrice } from '../../src/utils/products';

// Unit tests of the decisions the e2e test makes. No browser, so they run in milliseconds, and a
// wrong rule fails here with a clear message instead of somewhere in a five-page flow.

test.describe('shopForTemperature', { tag: '@unit' }, () => {
    // Boundary values: the last degree of each range and the first one outside it.
    const cases: [number, string | undefined][] = [
        [1, 'moisturizers'],
        [18, 'moisturizers'],
        [19, undefined],
        [34, undefined],
        [35, 'sunscreens'],
        [49, 'sunscreens'],
    ];
    for (const [celsius, shop] of cases) {
        test(`${celsius} °C calls for ${shop ?? 'no shop'}`, () => {
            expect(shopForTemperature(celsius)).toBe(shop);
        });
    }
});

test.describe('parsePrice', { tag: '@unit' }, () => {
    const cases: [string, number][] = [
        ['Price: Rs. 222', 222],
        ['Price: 140', 140],
        ['195', 195],
        ['Total: Rupees 343', 343],
        ['Pay INR ₹343.00', 343],
        ['Pay INR ₹1,234.00', 1234],
    ];
    for (const [text, price] of cases) {
        test(`reads ${price} from "${text}"`, () => {
            expect(parsePrice(text)).toBe(price);
        });
    }

    test('throws when there is no number', () => {
        expect(() => parsePrice('Price: free')).toThrow('No price in "Price: free"');
    });
});

test.describe('cheapestMatching', { tag: '@unit' }, () => {
    const products = [
        { name: 'Akiba Amazing SPF-50', price: 222 },
        { name: 'Vishy La Shield Sunscreen spf-30', price: 195 },
        { name: 'Paul Magnificient SPF-30', price: 121 },
        { name: 'Robert Herbals Sunblock SPF-40', price: 100 },
    ];

    test('picks the cheapest product that matches', () => {
        expect(cheapestMatching(products, 'SPF-30')).toEqual({
            name: 'Paul Magnificient SPF-30',
            price: 121,
        });
    });

    test('ignores case, as the shop writes "spf-30" too', () => {
        expect(cheapestMatching(products.slice(0, 2), 'SPF-30')?.price).toBe(195);
    });

    test('ignores cheaper products that do not match', () => {
        expect(cheapestMatching(products, 'SPF-50')?.price).toBe(222);
    });

    test('returns undefined when nothing matches', () => {
        expect(cheapestMatching(products, 'Aloe')).toBeUndefined();
    });
});
