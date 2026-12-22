/**
 * Stripe test cards: https://docs.stripe.com/testing#cards
 * They work only against Stripe's test mode, which is what the shop uses. No money moves.
 */

export interface Card {
    brand: string;
    number: string;
    /** American Express uses a four-digit security code, every other brand three. */
    cvcLength: 3 | 4;
}

export const VALID_CARDS: Card[] = [
    { brand: 'Visa', number: '4242424242424242', cvcLength: 3 },
    { brand: 'Visa (debit)', number: '4000056655665556', cvcLength: 3 },
    { brand: 'Mastercard', number: '5555555555554444', cvcLength: 3 },
    { brand: 'Mastercard (debit)', number: '5200828282828210', cvcLength: 3 },
    { brand: 'American Express', number: '378282246310005', cvcLength: 4 },
    { brand: 'Discover', number: '6011111111111117', cvcLength: 3 },
];

/** A Visa number with the last digit changed, so the Luhn check digit is wrong. */
export const CARD_WITH_WRONG_CHECK_DIGIT: Card = {
    brand: 'Visa',
    number: '4242424242424241',
    cvcLength: 3,
};
